-- =============================================================================
-- Bethel Card — Étape 1 : création d'organisation et vérification d'e-mail
-- Référence : ADR 0002 (page entreprise pour toutes les offres), ADR 0010 (essai),
-- ADR 0012 (vérification de l'adresse par jeton).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Création d'une organisation : organisation + propriétaire + essai, en une transaction.
-- Appelée par l'action serveur (validée par Zod) ; toutes les règles sont aussi
-- vérifiées ici, pour qu'un appel direct ne contourne rien.
-- -----------------------------------------------------------------------------
create function public.create_organization(
  p_name text,
  p_slug text,
  p_kind public.org_kind,
  p_sector text,
  p_whatsapp text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_org uuid;
  v_owned integer;
  v_trial_used boolean;
  v_now timestamptz := now();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  -- Limite anti-abus : 5 organisations possédées par compte.
  select count(*) into v_owned
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.user_id = v_user and m.role = 'owner' and o.deleted_at is null;
  if v_owned >= 5 then
    raise exception 'too_many_organizations' using errcode = '23514';
  end if;

  insert into public.organizations (name, slug, kind, sector, whatsapp, created_by)
  values (trim(p_name), lower(trim(p_slug)), p_kind, nullif(trim(p_sector), ''), p_whatsapp, v_user)
  returning id into v_org;

  insert into public.organization_members (organization_id, user_id, role, status)
  values (v_org, v_user, 'owner', 'active');

  -- Un seul essai par numéro WhatsApp (ADR 0010).
  select exists (
    select 1
    from public.subscriptions s
    join public.organizations o on o.id = s.organization_id
    where s.billing_period = 'trial'
      and o.whatsapp = p_whatsapp
      and o.id <> v_org
  ) into v_trial_used;

  if not v_trial_used then
    insert into public.subscriptions (
      organization_id, plan_code, billing_period, status,
      current_period_start, current_period_end, trial_ends_at
    )
    values (v_org, 'business', 'trial', 'trialing', v_now, v_now + interval '14 days', v_now + interval '14 days');
  end if;

  update public.user_accounts set last_active_org_id = v_org where id = v_user;

  perform private.write_audit(
    'organization.created', v_org, 'organizations', v_org::text,
    jsonb_build_object('trial', not v_trial_used)
  );

  return v_org;
end;
$$;

revoke all on function public.create_organization(text, text, public.org_kind, text, text) from public, anon;
grant execute on function public.create_organization(text, text, public.org_kind, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Vérification de l'adresse e-mail (ADR 0012)
-- Jetons stockés hachés ; table accessible au serveur seulement (aucune politique).
-- -----------------------------------------------------------------------------
create table public.email_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email extensions.citext not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index email_verifications_user_idx on public.email_verifications (user_id, created_at desc);

alter table public.email_verifications enable row level security;
revoke all on public.email_verifications from anon, authenticated;

-- Consommation d'un jeton : vérifie l'expiration, l'usage unique et que l'adresse
-- n'a pas changé depuis l'envoi. Exécutée par le serveur (clé de service).
-- Dans le schéma public pour être appelable par l’API, mais exécutable par service_role seulement.
create function public.consume_email_verification(p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.email_verifications;
  v_current_email text;
begin
  select * into v_row
  from public.email_verifications
  where token_hash = p_token_hash
  for update;

  if not found or v_row.used_at is not null or v_row.expires_at <= now() then
    return null;
  end if;

  select u.email into v_current_email from auth.users u where u.id = v_row.user_id;
  if v_current_email is null or lower(v_current_email) <> lower(v_row.email::text) then
    return null;
  end if;

  update public.email_verifications set used_at = now() where id = v_row.id;
  update public.user_accounts set email_verified_at = now() where id = v_row.user_id;
  return v_row.user_id;
end;
$$;

revoke all on function public.consume_email_verification(text) from public, anon, authenticated;
grant execute on function public.consume_email_verification(text) to service_role;

-- Étape 6a : activation manuelle des offres (ADR 0019).
-- L'application ne reçoit aucun paiement. Bethel Digital encaisse en dehors,
-- puis un agent « operations » ou « super_admin », avec double
-- authentification, active ou prolonge l'offre dans la console. Chaque
-- activation laisse une ligne d'historique et une entrée d'audit ; une erreur
-- se corrige par une annulation journalisée, jamais par effacement.

create type public.collection_method as enum ('orange_money', 'moov_money', 'bank_transfer', 'cash', 'offered', 'other');

create table public.subscription_grants (
  id uuid primary key default gen_random_uuid(),
  -- Ordre des activations (plusieurs peuvent partager le même instant).
  seq bigint generated always as identity unique,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  kind text not null check (kind in ('new', 'extension', 'upgrade')),
  plan_code text not null references public.plans (code),
  billing_period public.billing_period not null check (billing_period in ('monthly', 'annual')),
  period_count integer not null check (period_count between 1 and 36),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  indicative_amount integer not null check (indicative_amount >= 0),
  amount_collected integer check (amount_collected between 0 and 100000000),
  method public.collection_method not null,
  reference text check (char_length(reference) between 1 and 80),
  note text not null check (char_length(note) between 3 and 500),
  -- État de l'abonnement prolongé ou remplacé, pour pouvoir annuler.
  previous jsonb,
  granted_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users (id),
  revoke_reason text check (char_length(revoke_reason) between 3 and 500),
  check (ends_at > starts_at),
  check ((revoked_at is null) = (revoke_reason is null))
);

create index subscription_grants_org_idx on public.subscription_grants (organization_id, seq desc);

alter table public.subscription_grants enable row level security;
create policy subscription_grants_select on public.subscription_grants
  for select to authenticated
  using ((select private.is_staff()));

revoke all on public.subscription_grants from anon, authenticated;
grant select on public.subscription_grants to authenticated;
grant select, insert, update on public.subscription_grants to service_role;
grant usage, select on sequence public.subscription_grants_seq_seq to service_role;

-- ---------------------------------------------------------------------------
-- Journal : actions de l'équipe Bethel Digital
-- ---------------------------------------------------------------------------
create function private.write_staff_audit(
  p_action text,
  p_organization_id uuid,
  p_target_table text,
  p_target_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_user_id, actor_kind, organization_id, action, target_table, target_id, metadata)
  values ((select auth.uid()), 'staff', p_organization_id, p_action, p_target_table, p_target_id, coalesce(p_metadata, '{}'::jsonb));
$$;

-- ---------------------------------------------------------------------------
-- États des abonnements, tenus à jour par la tâche horaire et avant chaque
-- activation. L'accès lui-même est calculé par les dates (effective_plan) :
-- cette mise à jour sert à l'historique, aux listes et à l'index « un seul
-- abonnement courant ».
-- ---------------------------------------------------------------------------
create function private.refresh_subscription_statuses(p_org uuid default null, p_at timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.subscriptions s
     set status = case
       when s.billing_period = 'trial' then 'expired'::public.subscription_status
       when s.current_period_end + interval '7 days' <= p_at then 'expired'::public.subscription_status
       else 'past_due'::public.subscription_status
     end
   where (p_org is null or s.organization_id = p_org)
     and s.status in ('trialing', 'active', 'past_due')
     and (
       (s.billing_period = 'trial' and s.trial_ends_at <= p_at)
       or (s.billing_period <> 'trial' and s.status = 'active' and s.current_period_end <= p_at)
       or (s.billing_period <> 'trial' and s.current_period_end + interval '7 days' <= p_at)
     );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Aperçu d'une activation : nature, dates et montant indicatif.
-- - même offre payée en cours (ou dans les 7 jours de grâce) : prolongation à
--   partir de l'échéance ;
-- - offre plus chère pendant une période payée : montée en gamme immédiate,
--   montant diminué de la valeur des jours restants (prorata, ADR 0010) ;
-- - offre moins chère pendant une période payée : refusée, la descente se
--   fait à l'échéance ;
-- - sinon (essai, version minimale, période terminée) : nouvelle période à
--   partir de maintenant.
-- ---------------------------------------------------------------------------
create function private.grant_preview(
  p_org uuid,
  p_plan text,
  p_period public.billing_period,
  p_count integer,
  p_at timestamptz default now()
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_plan public.plans;
  v_cur public.subscriptions;
  v_cur_plan public.plans;
  v_kind text := 'new';
  v_start timestamptz := p_at;
  v_end timestamptz;
  v_base bigint;
  v_credit bigint := 0;
  v_daily numeric;
begin
  if p_period is null or p_period not in ('monthly', 'annual') then
    raise exception 'invalid_period' using errcode = 'P0001';
  end if;
  if p_count is null or p_count < 1 or p_count > 36 then
    raise exception 'invalid_count' using errcode = 'P0001';
  end if;
  select * into v_plan from public.plans where code = p_plan and active and code <> 'minimal';
  if v_plan.code is null then
    raise exception 'invalid_plan' using errcode = 'P0001';
  end if;

  select * into v_cur
    from public.subscriptions s
   where s.organization_id = p_org
     and s.status in ('trialing', 'active', 'past_due')
     and s.billing_period <> 'trial'
     and s.current_period_end + interval '7 days' > p_at
   order by s.current_period_end desc
   limit 1;

  v_base := (case when p_period = 'monthly' then v_plan.monthly_price else v_plan.annual_price end)::bigint * p_count;

  if v_cur.id is not null then
    select * into v_cur_plan from public.plans where code = v_cur.plan_code;
    if v_cur.plan_code = p_plan then
      v_kind := 'extension';
      v_start := v_cur.current_period_end;
    elsif v_cur.current_period_end > p_at then
      if v_plan.monthly_price < v_cur_plan.monthly_price then
        raise exception 'downgrade_at_term' using errcode = 'P0001';
      end if;
      v_kind := 'upgrade';
      v_daily := case
        when v_cur.billing_period = 'annual' then v_cur_plan.annual_price / 365.0
        else v_cur_plan.monthly_price * 12 / 365.0
      end;
      v_credit := floor(v_daily * extract(epoch from (v_cur.current_period_end - p_at)) / 86400.0);
    end if;
  end if;

  v_end := v_start + p_count * (case when p_period = 'monthly' then interval '1 month' else interval '1 year' end);

  return jsonb_build_object(
    'kind', v_kind,
    'plan_code', v_plan.code,
    'plan_name', v_plan.name,
    'billing_period', p_period,
    'period_count', p_count,
    'starts_at', v_start,
    'ends_at', v_end,
    'base_amount', v_base,
    'credit', least(v_credit, v_base),
    'amount', greatest(v_base - v_credit, 0),
    'current_id', v_cur.id
  );
end;
$$;

-- Montant indicatif et dates, pour l'agent, avant de confirmer.
create function public.subscription_quote(p_org uuid, p_plan text, p_period public.billing_period, p_count integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_staff(array['super_admin', 'operations']::public.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizations where id = p_org and deleted_at is null) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  return private.grant_preview(p_org, p_plan, p_period, p_count);
end;
$$;

-- ---------------------------------------------------------------------------
-- Activation ou prolongation, dans une seule transaction.
-- p_expected_ends_at : l'échéance affichée à l'agent dans la confirmation.
-- Si la situation a changé entre-temps (double clic, autre agent), refus.
-- ---------------------------------------------------------------------------
create function public.grant_subscription(
  p_org uuid,
  p_plan text,
  p_period public.billing_period,
  p_count integer,
  p_method public.collection_method,
  p_amount_collected integer,
  p_reference text,
  p_note text,
  p_expected_ends_at timestamptz
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_preview jsonb;
  v_cur public.subscriptions;
  v_sub uuid;
  v_previous jsonb;
  v_grant uuid;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_reference text := nullif(btrim(coalesce(p_reference, '')), '');
begin
  if not private.is_staff(array['super_admin', 'operations']::public.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_note is null or char_length(v_note) < 3 or char_length(v_note) > 500 then
    raise exception 'invalid_note' using errcode = 'P0001';
  end if;
  if v_reference is not null and char_length(v_reference) > 80 then
    raise exception 'invalid_reference' using errcode = 'P0001';
  end if;
  if p_method is null then
    raise exception 'invalid_method' using errcode = 'P0001';
  end if;
  if p_amount_collected is not null and (p_amount_collected < 0 or p_amount_collected > 100000000) then
    raise exception 'invalid_amount' using errcode = 'P0001';
  end if;
  perform 1 from public.organizations where id = p_org and deleted_at is null for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  perform private.refresh_subscription_statuses(p_org);
  v_preview := private.grant_preview(p_org, p_plan, p_period, p_count);
  if p_expected_ends_at is null or (v_preview ->> 'ends_at')::timestamptz <> p_expected_ends_at then
    raise exception 'stale_preview' using errcode = 'P0001';
  end if;

  select * into v_cur
    from public.subscriptions
   where organization_id = p_org and status in ('trialing', 'active', 'past_due')
   order by current_period_end desc
   limit 1
   for update;
  if v_cur.id is not null then
    v_previous := jsonb_build_object(
      'id', v_cur.id, 'plan_code', v_cur.plan_code, 'billing_period', v_cur.billing_period,
      'status', v_cur.status, 'current_period_end', v_cur.current_period_end
    );
  end if;

  if v_preview ->> 'kind' = 'extension' then
    update public.subscriptions
       set current_period_end = (v_preview ->> 'ends_at')::timestamptz,
           billing_period = p_period,
           status = 'active',
           cancel_at_period_end = false,
           renewal_reminder_sent_at = null
     where id = v_cur.id;
    v_sub := v_cur.id;
  else
    if v_cur.id is not null then
      update public.subscriptions set status = 'canceled' where id = v_cur.id;
    end if;
    insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end)
    values (p_org, p_plan, p_period, 'active', (v_preview ->> 'starts_at')::timestamptz, (v_preview ->> 'ends_at')::timestamptz)
    returning id into v_sub;
  end if;

  insert into public.subscription_grants (
    organization_id, subscription_id, kind, plan_code, billing_period, period_count, starts_at, ends_at,
    indicative_amount, amount_collected, method, reference, note, previous, granted_by
  )
  values (
    p_org, v_sub, v_preview ->> 'kind', p_plan, p_period, p_count,
    (v_preview ->> 'starts_at')::timestamptz, (v_preview ->> 'ends_at')::timestamptz,
    (v_preview ->> 'amount')::integer, p_amount_collected, p_method, v_reference, v_note, v_previous, (select auth.uid())
  )
  returning id into v_grant;

  perform private.write_staff_audit(
    'subscription.granted', p_org, 'subscription_grants', v_grant::text,
    jsonb_build_object(
      'kind', v_preview ->> 'kind', 'plan', p_plan, 'period', p_period, 'count', p_count,
      'ends_at', v_preview ->> 'ends_at', 'method', p_method, 'amount_collected', p_amount_collected
    )
  );

  return jsonb_build_object('grant_id', v_grant, 'kind', v_preview ->> 'kind', 'ends_at', v_preview ->> 'ends_at');
end;
$$;

-- ---------------------------------------------------------------------------
-- Annulation de la dernière activation d'une entreprise (erreur de saisie,
-- mauvaise entreprise). L'abonnement revient à son état d'avant ; la ligne
-- d'activation reste, marquée annulée, avec le motif.
-- ---------------------------------------------------------------------------
create function public.revoke_subscription_grant(p_grant uuid, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_grant public.subscription_grants;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not private.is_staff(array['super_admin', 'operations']::public.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 500 then
    raise exception 'invalid_reason' using errcode = 'P0001';
  end if;
  select * into v_grant from public.subscription_grants where id = p_grant;
  if v_grant.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  perform 1 from public.organizations where id = v_grant.organization_id for update;
  select * into v_grant from public.subscription_grants where id = p_grant for update;
  if v_grant.revoked_at is not null then
    raise exception 'already_revoked' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.subscription_grants g
     where g.organization_id = v_grant.organization_id and g.revoked_at is null and g.seq > v_grant.seq
  ) then
    raise exception 'not_latest' using errcode = 'P0001';
  end if;

  if v_grant.kind = 'extension' then
    update public.subscriptions
       set current_period_end = (v_grant.previous ->> 'current_period_end')::timestamptz,
           billing_period = (v_grant.previous ->> 'billing_period')::public.billing_period,
           status = (v_grant.previous ->> 'status')::public.subscription_status
     where id = v_grant.subscription_id;
  else
    update public.subscriptions set status = 'canceled' where id = v_grant.subscription_id;
    if v_grant.previous is not null then
      update public.subscriptions
         set status = (v_grant.previous ->> 'status')::public.subscription_status
       where id = (v_grant.previous ->> 'id')::uuid;
    end if;
  end if;

  update public.subscription_grants
     set revoked_at = now(), revoked_by = (select auth.uid()), revoke_reason = v_reason
   where id = v_grant.id;

  perform private.refresh_subscription_statuses(v_grant.organization_id);
  perform private.write_staff_audit(
    'subscription.grant_revoked', v_grant.organization_id, 'subscription_grants', v_grant.id::text,
    jsonb_build_object('kind', v_grant.kind, 'plan', v_grant.plan_code, 'reason', v_reason)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Lecture pour la console (tous les rôles de l'équipe).
-- ---------------------------------------------------------------------------
create function private.access_until(p_org uuid, p_at timestamptz default now())
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select max(case when s.billing_period = 'trial' then s.trial_ends_at else s.current_period_end + interval '7 days' end)
    from public.subscriptions s
   where s.organization_id = p_org
     and s.status in ('trialing', 'active', 'past_due')
     and p_at >= s.current_period_start;
$$;

create function public.admin_list_organizations(p_search text default null, p_filter text default 'all')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_filter not in ('all', 'trial', 'paid', 'minimal', 'expiring') then
    raise exception 'invalid_filter' using errcode = 'P0001';
  end if;
  return coalesce((
    select jsonb_agg(x order by x ->> 'name')
    from (
      select jsonb_build_object(
        'id', o.id, 'name', o.name, 'slug', o.slug, 'status', o.status, 'city', o.city, 'sector', o.sector,
        'created_at', o.created_at,
        'plan', private.effective_plan(o.id),
        'billing_period', s.billing_period,
        'subscription_status', s.status,
        'ends_at', case when s.billing_period = 'trial' then s.trial_ends_at else s.current_period_end end,
        'access_until', private.access_until(o.id)
      ) as x
      from public.organizations o
      left join lateral (
        select * from public.subscriptions s
         where s.organization_id = o.id and s.status in ('trialing', 'active', 'past_due')
         order by s.current_period_end desc limit 1
      ) s on true
      where o.deleted_at is null
        and (v_search is null
             or o.name ilike '%' || replace(replace(v_search, '%', '\%'), '_', '\_') || '%'
             or o.slug::text ilike '%' || replace(replace(v_search, '%', '\%'), '_', '\_') || '%')
        and case p_filter
          when 'trial' then s.billing_period = 'trial' and private.effective_plan(o.id) <> 'minimal'
          when 'paid' then s.billing_period in ('monthly', 'annual') and private.effective_plan(o.id) <> 'minimal'
          when 'minimal' then private.effective_plan(o.id) = 'minimal'
          when 'expiring' then private.access_until(o.id) between now() and now() + interval '7 days'
          else true
        end
      limit 200
    ) as rows
  ), '[]'::jsonb);
end;
$$;

create function public.admin_organization(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_org from public.organizations where id = p_org and deleted_at is null;
  if v_org.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  return jsonb_build_object(
    'org', jsonb_build_object(
      'id', v_org.id, 'name', v_org.name, 'slug', v_org.slug, 'kind', v_org.kind, 'status', v_org.status,
      'sector', v_org.sector, 'city', v_org.city, 'whatsapp', v_org.whatsapp, 'phone', v_org.phone,
      'email', v_org.email, 'verification_status', v_org.verification_status, 'created_at', v_org.created_at
    ),
    'managers', coalesce((
      select jsonb_agg(jsonb_build_object('role', m.role, 'email', u.email) order by m.role, u.email)
        from public.organization_members m
        join auth.users u on u.id = m.user_id
       where m.organization_id = p_org and m.status = 'active' and m.role in ('owner', 'admin')
    ), '[]'::jsonb),
    'plan', private.effective_plan(p_org),
    'access_until', private.access_until(p_org),
    'subscriptions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'plan_code', s.plan_code, 'billing_period', s.billing_period, 'status', s.status,
        'starts_at', s.current_period_start,
        'ends_at', case when s.billing_period = 'trial' then s.trial_ends_at else s.current_period_end end
      ) order by s.current_period_start desc, s.created_at desc)
        from public.subscriptions s where s.organization_id = p_org
    ), '[]'::jsonb),
    'grants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'kind', g.kind, 'plan_code', g.plan_code, 'billing_period', g.billing_period,
        'period_count', g.period_count, 'starts_at', g.starts_at, 'ends_at', g.ends_at,
        'indicative_amount', g.indicative_amount, 'amount_collected', g.amount_collected,
        'method', g.method, 'reference', g.reference, 'note', g.note, 'created_at', g.created_at,
        'granted_by', gu.email, 'revoked_at', g.revoked_at, 'revoke_reason', g.revoke_reason
      ) order by g.seq desc)
        from public.subscription_grants g
        left join auth.users gu on gu.id = g.granted_by
       where g.organization_id = p_org
    ), '[]'::jsonb),
    'counts', jsonb_build_object(
      'profiles', (select count(*) from public.member_profiles p where p.organization_id = p_org and p.deleted_at is null),
      'supports', (select count(*) from public.supports s where s.organization_id = p_org and s.status = 'active'),
      'leads', (select count(*) from public.leads l where l.organization_id = p_org)
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Lecture pour le client : son offre, son échéance, l'historique des
-- activations (sans montant, moyen, référence, note ni agent).
-- ---------------------------------------------------------------------------
create function public.get_my_subscription(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cur public.subscriptions;
  v_plan text;
begin
  if not private.is_org_member(p_org) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  v_plan := private.effective_plan(p_org);
  select * into v_cur
    from public.subscriptions s
   where s.organization_id = p_org and s.status in ('trialing', 'active', 'past_due')
     and now() >= s.current_period_start
   order by s.current_period_end desc limit 1;
  return jsonb_build_object(
    'plan', v_plan,
    'plan_name', (select name from public.plans where code = v_plan),
    'billing_period', v_cur.billing_period,
    'ends_at', case when v_cur.billing_period = 'trial' then v_cur.trial_ends_at else v_cur.current_period_end end,
    'access_until', private.access_until(p_org),
    'in_grace', v_cur.id is not null and v_cur.billing_period <> 'trial' and v_cur.current_period_end <= now() and v_plan <> 'minimal',
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'plan_name', pl.name, 'billing_period', g.billing_period, 'period_count', g.period_count,
        'starts_at', g.starts_at, 'ends_at', g.ends_at, 'created_at', g.created_at
      ) order by g.seq desc)
        from public.subscription_grants g
        join public.plans pl on pl.code = g.plan_code
       where g.organization_id = p_org and g.revoked_at is null
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function private.write_staff_audit(text, uuid, text, text, jsonb) from public;
revoke all on function private.refresh_subscription_statuses(uuid, timestamptz) from public;
revoke all on function private.grant_preview(uuid, text, public.billing_period, integer, timestamptz) from public;
revoke all on function private.access_until(uuid, timestamptz) from public;
grant execute on function private.grant_preview(uuid, text, public.billing_period, integer, timestamptz) to service_role;
grant execute on function private.refresh_subscription_statuses(uuid, timestamptz) to service_role;

revoke all on function public.subscription_quote(uuid, text, public.billing_period, integer) from public, anon;
revoke all on function public.grant_subscription(uuid, text, public.billing_period, integer, public.collection_method, integer, text, text, timestamptz) from public, anon;
revoke all on function public.revoke_subscription_grant(uuid, text) from public, anon;
revoke all on function public.admin_list_organizations(text, text) from public, anon;
revoke all on function public.admin_organization(uuid) from public, anon;
revoke all on function public.get_my_subscription(uuid) from public, anon;
grant execute on function public.subscription_quote(uuid, text, public.billing_period, integer) to authenticated;
grant execute on function public.grant_subscription(uuid, text, public.billing_period, integer, public.collection_method, integer, text, text, timestamptz) to authenticated;
grant execute on function public.revoke_subscription_grant(uuid, text) to authenticated;
grant execute on function public.admin_list_organizations(text, text) to authenticated;
grant execute on function public.admin_organization(uuid) to authenticated;
grant execute on function public.get_my_subscription(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Tâche horaire : états des abonnements en plus.
-- ---------------------------------------------------------------------------
create or replace function private.run_hourly_jobs()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reminders integer := private.queue_lead_reminders();
  v_anonymized integer := private.anonymize_expired_leads();
  v_aggregated integer := private.refresh_analytics_daily(((now() at time zone 'Africa/Ouagadougou')::date) - 1);
  v_subscriptions integer := private.refresh_subscription_statuses();
  v_url text;
  v_secret text;
  v_called boolean := false;
begin
  perform private.purge_analytics();
  if to_regclass('vault.decrypted_secrets') is not null and to_regnamespace('net') is not null then
    execute $q$select max(decrypted_secret) filter (where name = 'bethel_app_url'),
                      max(decrypted_secret) filter (where name = 'bethel_cron_secret')
               from vault.decrypted_secrets where name in ('bethel_app_url', 'bethel_cron_secret')$q$
      into v_url, v_secret;
    if v_url like 'https://%' and length(v_secret) >= 32 then
      execute $q$select net.http_post(url := $1, headers := $2, body := '{}'::jsonb, timeout_milliseconds := 30000)$q$
        using rtrim(v_url, '/') || '/api/taches/notifications',
              jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json');
      v_called := true;
    end if;
  end if;
  return jsonb_build_object(
    'reminders', v_reminders, 'anonymized', v_anonymized, 'aggregated_rows', v_aggregated,
    'subscriptions_updated', v_subscriptions, 'delivery_called', v_called
  );
end;
$$;

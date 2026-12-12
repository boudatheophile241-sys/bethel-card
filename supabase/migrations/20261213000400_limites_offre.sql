-- =============================================================================
-- Bethel Card — Étape 2a : limites de l'offre lisibles par les membres,
-- garde-fou sur les horaires.
-- =============================================================================

-- Droits effectifs de l'organisation (offre en cours, dérogations comprises),
-- pour afficher « 3 / 6 services publiés ». Réservé aux membres : la règle
-- de calcul reste unique (private.entitlement), la base contrôle toujours les
-- quotas à l'écriture.
create function public.org_entitlements(p_org uuid)
returns table (key text, value jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_org_member(p_org) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
    select k.key, private.entitlement(p_org, k.key)
    from (select distinct e.key from public.plan_entitlements e) as k;
end;
$$;

revoke all on function public.org_entitlements(uuid) from public, anon;
grant execute on function public.org_entitlements(uuid) to authenticated;

-- Horaires : structure validée par l'application (schéma Zod partagé) ; la base
-- impose un objet de taille raisonnable, même pour une écriture directe par l'API.
alter table public.organizations
  add constraint organizations_opening_hours_check
  check (opening_hours is null or (jsonb_typeof(opening_hours) = 'object' and pg_column_size(opening_hours) <= 2048));

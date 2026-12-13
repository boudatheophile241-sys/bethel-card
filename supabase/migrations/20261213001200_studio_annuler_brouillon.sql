-- Étape 4b : revenir à la version en ligne (annuler les modifications du
-- brouillon) est permis à toutes les offres. Reprendre une version plus
-- ancienne reste réservé au droit « version_history ».
create or replace function public.restore_page_version(p_org uuid, p_version uuid, p_revision integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.page_versions%rowtype;
  v_live boolean;
  v_revision integer;
begin
  perform private.require_page_manager(p_org);

  select * into v from public.page_versions where id = p_version and organization_id = p_org;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  select exists (select 1 from public.pages where id = v.page_id and published_version_id = v.id) into v_live;
  if not v_live and coalesce((private.entitlement(p_org, 'version_history') #>> '{}')::boolean, false) is not true then
    raise exception 'not_in_plan:version_history' using errcode = 'P0001';
  end if;

  update public.page_drafts
  set schema_version = v.schema_version, theme = v.theme, blocks = v.blocks,
      revision = revision + 1, updated_by = (select auth.uid()), updated_at = now()
  where page_id = v.page_id and revision = p_revision
  returning revision into v_revision;
  if v_revision is null then
    raise exception 'revision_conflict' using errcode = 'P0001';
  end if;
  return v_revision;
end;
$$;

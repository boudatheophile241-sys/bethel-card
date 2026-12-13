-- =============================================================================
-- Bethel Card — Étape 4b : écriture du Studio (ADR 0004, 0016)
--
-- Le brouillon s'enregistre, se publie et se restaure par trois fonctions,
-- réservées au propriétaire et aux administrateurs de l'entreprise. Le
-- contenu du document est validé par le serveur (schéma Zod) avant l'appel ;
-- la page publique le relit de toute façon avec le même schéma, et applique
-- les droits de l'offre (blocs, thème, mention Bethel Card) au moment du rendu.
--
-- Verrou optimiste : chaque écriture donne la révision qu'elle a lue. Si le
-- brouillon a changé entre-temps (autre onglet, autre administrateur), l'écriture
-- est refusée (revision_conflict) au lieu d'écraser le travail de l'autre.
-- =============================================================================

create function private.require_page_manager(p_org uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_org_role(p_org, array['owner', 'admin']::public.org_role[]) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;

revoke all on function private.require_page_manager(uuid) from public;

-- Enregistre le brouillon ; crée la page au premier enregistrement.
-- Renvoie la nouvelle révision.
create function public.save_page_draft(p_org uuid, p_revision integer, p_schema_version integer, p_theme jsonb, p_blocks jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_page uuid;
  v_revision integer;
begin
  perform private.require_page_manager(p_org);

  select id into v_page from public.pages where organization_id = p_org and kind = 'organization';
  if v_page is null then
    insert into public.pages (organization_id) values (p_org) returning id into v_page;
  end if;

  if not exists (select 1 from public.page_drafts where page_id = v_page) then
    if p_revision <> 0 then
      raise exception 'revision_conflict' using errcode = 'P0001';
    end if;
    insert into public.page_drafts (page_id, organization_id, schema_version, theme, blocks, revision, updated_by)
    values (v_page, p_org, p_schema_version, p_theme, p_blocks, 1, (select auth.uid()));
    return 1;
  end if;

  update public.page_drafts
  set schema_version = p_schema_version, theme = p_theme, blocks = p_blocks,
      revision = revision + 1, updated_by = (select auth.uid()), updated_at = now()
  where page_id = v_page and revision = p_revision
  returning revision into v_revision;
  if v_revision is null then
    raise exception 'revision_conflict' using errcode = 'P0001';
  end if;
  return v_revision;
end;
$$;

-- Publie le brouillon tel qu'il était à la révision donnée (celle que le
-- serveur vient de valider). Renvoie le numéro de version.
create function public.publish_page(p_org uuid, p_revision integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.page_drafts%rowtype;
  v_number integer;
  v_version uuid;
begin
  perform private.require_page_manager(p_org);

  select dr.* into d
  from public.page_drafts dr
  join public.pages p on p.id = dr.page_id
  where p.organization_id = p_org and p.kind = 'organization'
  for update of dr;
  if not found or d.revision <> p_revision then
    raise exception 'revision_conflict' using errcode = 'P0001';
  end if;

  select coalesce(max(version_number), 0) + 1 into v_number from public.page_versions where page_id = d.page_id;
  insert into public.page_versions (page_id, organization_id, version_number, schema_version, theme, blocks, published_by)
  values (d.page_id, p_org, v_number, d.schema_version, d.theme, d.blocks, (select auth.uid()))
  returning id into v_version;

  update public.pages set published_version_id = v_version, published_at = now() where id = d.page_id;
  perform private.write_audit('page.published', p_org, 'page_versions', v_version::text, jsonb_build_object('version', v_number));
  return v_number;
end;
$$;

-- Copie une version publiée dans le brouillon (droit « version_history »).
-- La page en ligne ne change qu'à la publication suivante.
create function public.restore_page_version(p_org uuid, p_version uuid, p_revision integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.page_versions%rowtype;
  v_revision integer;
begin
  perform private.require_page_manager(p_org);
  if coalesce((private.entitlement(p_org, 'version_history') #>> '{}')::boolean, false) is not true then
    raise exception 'not_in_plan:version_history' using errcode = 'P0001';
  end if;

  select * into v from public.page_versions where id = p_version and organization_id = p_org;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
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

revoke all on function public.save_page_draft(uuid, integer, integer, jsonb, jsonb) from public, anon;
revoke all on function public.publish_page(uuid, integer) from public, anon;
revoke all on function public.restore_page_version(uuid, uuid, integer) from public, anon;
grant execute on function public.save_page_draft(uuid, integer, integer, jsonb, jsonb) to authenticated;
grant execute on function public.publish_page(uuid, integer) to authenticated;
grant execute on function public.restore_page_version(uuid, uuid, integer) to authenticated;

-- ----------------------------------------------------------- lecture publique
-- Droits du Studio utiles au rendu : blocs permis, niveau de thème, retrait de
-- la mention Bethel Card. Le rendu ramène le thème à ce que l'offre permet.
create or replace function public.get_public_page(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page jsonb := private.public_page_content(p_slug);
  v_org uuid;
begin
  if v_page is null or v_page ->> 'state' is distinct from 'full' then
    return v_page;
  end if;
  v_org := (v_page #>> '{org,id}')::uuid;
  return v_page || jsonb_build_object(
    'layout', private.published_layout(v_org),
    'studio_blocks', private.entitlement(v_org, 'studio_blocks') #>> '{}',
    'theme_level', private.entitlement(v_org, 'theme_level') #>> '{}',
    'remove_branding', coalesce((private.entitlement(v_org, 'remove_branding') #>> '{}')::boolean, false)
  );
end;
$$;

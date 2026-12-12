-- =============================================================================
-- Bethel Card — Étape 2a : stockage des images publiques
--
-- Bucket « public-media » : images publiées sur les pages d'entreprise.
--   - lecture publique par URL (les pages sont publiques) ;
--   - écriture seulement dans « org/{organization_id}/… », par le propriétaire
--     ou un administrateur de cette organisation ;
--   - WebP uniquement : toute image passe par le traitement serveur
--     (réencodage, taille maximale, métadonnées retirées, dont la position GPS) ;
--   - pas de SVG (risque de script).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('public-media', 'public-media', true, 5242880, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Organisation désignée par le chemin « org/{uuid}/… », ou null si le chemin
-- ne suit pas ce format (aucune erreur de conversion possible).
create function private.storage_path_org(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^org/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]+$'
    then split_part(p_name, '/', 2)::uuid
  end;
$$;

grant execute on function private.storage_path_org(text) to authenticated, service_role;

create policy public_media_select on storage.objects for select to authenticated
  using (
    bucket_id = 'public-media'
    and (select private.is_org_member(private.storage_path_org(name)))
  );

create policy public_media_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'public-media'
    and (select private.has_org_role(private.storage_path_org(name), array['owner', 'admin']::public.org_role[]))
  );

create policy public_media_update on storage.objects for update to authenticated
  using (
    bucket_id = 'public-media'
    and (select private.has_org_role(private.storage_path_org(name), array['owner', 'admin']::public.org_role[]))
  )
  with check (
    bucket_id = 'public-media'
    and (select private.has_org_role(private.storage_path_org(name), array['owner', 'admin']::public.org_role[]))
  );

create policy public_media_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'public-media'
    and (select private.has_org_role(private.storage_path_org(name), array['owner', 'admin']::public.org_role[]))
  );

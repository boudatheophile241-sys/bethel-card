-- Étape 4c : médias des blocs Galerie et Documents.
-- - Le stockage accepte les PDF (10 Mo) en plus des images WebP (5 Mo).
-- - L'espace de stockage de l'offre (storage_mb) est contrôlé à l'envoi.
-- - La page publique reçoit les médias cités par sa mise en page publiée.

update storage.buckets
set file_size_limit = 10485760, allowed_mime_types = array['image/webp', 'application/pdf']
where id = 'public-media';

alter table public.media drop constraint media_mime_type_check;
alter table public.media drop constraint media_size_bytes_check;
alter table public.media
  add constraint media_mime_type_check check (
    (mime_type = 'image/webp' and kind = 'image' and size_bytes between 1 and 5242880)
    or (mime_type = 'application/pdf' and kind = 'document' and size_bytes between 1 and 10485760
        and width is null and height is null)
  );

-- Espace de stockage de l'offre : somme des médias non supprimés.
create function private.check_media_storage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := private.quota_limit(new.organization_id, 'storage_mb');
  v_used bigint;
begin
  if v_limit is null then
    return new;
  end if;
  select coalesce(sum(size_bytes), 0) into v_used
  from public.media
  where organization_id = new.organization_id and deleted_at is null;
  if v_used + new.size_bytes > v_limit::bigint * 1048576 then
    raise exception 'quota_exceeded:storage_mb' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger media_storage_quota before insert on public.media
  for each row execute function private.check_media_storage();

revoke all on function private.check_media_storage() from public;

-- Médias cités par les blocs Galerie et Documents, limités à l'organisation
-- et aux médias non supprimés : { "<id>": { path, mime, size, width, height, alt } }.
create function private.layout_media(p_org uuid, p_blocks jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with refs as (
    select (x ->> 'mediaId') as id
    from jsonb_array_elements(case when jsonb_typeof(p_blocks) = 'array' then p_blocks else '[]'::jsonb end) as b,
      jsonb_array_elements(
        case
          when b ->> 'type' = 'gallery' and jsonb_typeof(b #> '{settings,images}') = 'array' then b #> '{settings,images}'
          when b ->> 'type' = 'documents' and jsonb_typeof(b #> '{settings,files}') = 'array' then b #> '{settings,files}'
          else '[]'::jsonb
        end
      ) as x
    where jsonb_typeof(x) = 'object'
      and x ->> 'mediaId' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  )
  select coalesce(jsonb_object_agg(m.id, jsonb_build_object(
    'path', m.path, 'mime', m.mime_type, 'size', m.size_bytes, 'width', m.width, 'height', m.height, 'alt', m.alt
  )), '{}'::jsonb)
  from public.media m
  where m.organization_id = p_org
    and m.deleted_at is null
    and m.id in (select id::uuid from refs);
$$;

revoke all on function private.layout_media(uuid, jsonb) from public;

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
  v_layout jsonb;
begin
  if v_page is null or v_page ->> 'state' is distinct from 'full' then
    return v_page;
  end if;
  v_org := (v_page #>> '{org,id}')::uuid;
  v_layout := private.published_layout(v_org);
  return v_page || jsonb_build_object(
    'layout', v_layout,
    'layout_media', private.layout_media(v_org, v_layout -> 'blocks'),
    'studio_blocks', private.entitlement(v_org, 'studio_blocks') #>> '{}',
    'theme_level', private.entitlement(v_org, 'theme_level') #>> '{}',
    'remove_branding', coalesce((private.entitlement(v_org, 'remove_branding') #>> '{}')::boolean, false)
  );
end;
$$;

-- =============================================================================
-- Bethel Card — Étape 4a : socle du Studio (ADR 0004, 0005, 0016)
--
-- La mise en page (ordre des blocs, réglages, thème) a un brouillon unique
-- (page_drafts) et des versions publiées immuables (page_versions). Le contenu
-- (services, réalisations, fiches…) reste dans ses tables, avec son propre
-- statut Publié / Brouillon.
--
-- Lecture : membres de l'entreprise et personnel. Écriture : par des fonctions
-- de la base uniquement (étape 4b), qui contrôlent les droits ; aucun droit
-- d'écriture directe pour les clients.
--
-- Tant qu'une entreprise n'a rien publié, sa page suit la mise en page par
-- défaut définie dans le code (identique à la page de l'étape 2).
-- =============================================================================

create type public.page_kind as enum ('organization', 'profile');

-- --------------------------------------------------------------------- tables
create table public.pages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  -- 'profile' : prévu si les fiches reçoivent un jour une page du Studio (Q 12).
  kind public.page_kind not null default 'organization',
  profile_id uuid,
  published_version_id uuid,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'profile') = (profile_id is not null)),
  unique (id, organization_id),
  foreign key (profile_id, organization_id) references public.member_profiles (id, organization_id)
);
create unique index pages_organization_unique on public.pages (organization_id) where kind = 'organization';

create table public.page_drafts (
  page_id uuid primary key,
  organization_id uuid not null,
  schema_version integer not null check (schema_version >= 1),
  theme jsonb not null check (jsonb_typeof(theme) = 'object'),
  blocks jsonb not null check (jsonb_typeof(blocks) = 'array' and octet_length(blocks::text) <= 200000),
  -- Verrou optimiste : deux onglets ouverts ne s'écrasent pas.
  revision integer not null default 0,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (page_id, organization_id) references public.pages (id, organization_id)
);

create table public.page_versions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null,
  organization_id uuid not null,
  version_number integer not null check (version_number >= 1),
  schema_version integer not null check (schema_version >= 1),
  theme jsonb not null check (jsonb_typeof(theme) = 'object'),
  blocks jsonb not null check (jsonb_typeof(blocks) = 'array' and octet_length(blocks::text) <= 200000),
  published_by uuid references auth.users (id) on delete set null,
  published_at timestamptz not null default now(),
  unique (page_id, version_number),
  unique (id, page_id),
  foreign key (page_id, organization_id) references public.pages (id, organization_id)
);
create index page_versions_page_idx on public.page_versions (page_id, version_number desc);

-- La version en ligne appartient à la même page.
alter table public.pages
  add foreign key (published_version_id, id) references public.page_versions (id, page_id);

-- Une version publiée ne change jamais (historique, restauration, modération).
create function private.page_versions_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'page_versions_immutable' using errcode = '42501';
end;
$$;

create trigger page_versions_no_update
  before update or delete on public.page_versions
  for each row execute function private.page_versions_immutable();
create trigger page_versions_no_truncate
  before truncate on public.page_versions
  for each statement execute function private.page_versions_immutable();

-- ------------------------------------------------------------------------ RLS
alter table public.pages enable row level security;
alter table public.page_drafts enable row level security;
alter table public.page_versions enable row level security;

create policy pages_select on public.pages for select to authenticated
  using ((select private.is_org_member(organization_id)) or (select private.is_staff()));
create policy page_drafts_select on public.page_drafts for select to authenticated
  using ((select private.is_org_member(organization_id)) or (select private.is_staff()));
create policy page_versions_select on public.page_versions for select to authenticated
  using ((select private.is_org_member(organization_id)) or (select private.is_staff()));

revoke all on public.pages, public.page_drafts, public.page_versions from anon, authenticated;
grant select on public.pages, public.page_drafts, public.page_versions to authenticated;
grant select, insert on public.pages, public.page_drafts, public.page_versions to service_role;
grant update on public.pages, public.page_drafts to service_role;

-- ----------------------------------------------------------- lecture publique
-- Blocs permis par l'offre (ADR 0005). Les blocs non permis restent dans le
-- document (après une rétrogradation) mais ne sont pas affichés.
create function private.block_allowed(p_org uuid, p_type text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case private.entitlement(p_org, 'studio_blocks') #>> '{}'
    when 'all' then true
    when 'essentials' then p_type in ('header', 'actions', 'about', 'services', 'projects', 'quote', 'practical_info', 'social')
    else false
  end;
$$;

-- Mise en page publiée, sans les blocs masqués ni ceux hors offre ; null si
-- rien n'a encore été publié (le code applique alors la mise en page par défaut).
create function private.published_layout(p_org uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'version', v.version_number,
    'schema_version', v.schema_version,
    'theme', v.theme,
    'blocks', coalesce((
      select jsonb_agg(e.block order by e.ord)
      from jsonb_array_elements(v.blocks) with ordinality as e(block, ord)
      where coalesce((e.block ->> 'hidden')::boolean, false) = false
        and private.block_allowed(p_org, e.block ->> 'type')
    ), '[]'::jsonb)
  )
  from public.pages p
  join public.page_versions v on v.id = p.published_version_id
  where p.organization_id = p_org and p.kind = 'organization';
$$;

revoke all on function private.block_allowed(uuid, text) from public;
revoke all on function private.published_layout(uuid) from public;

-- Le contenu de la page (étape 2b) passe dans le schéma privé ; la fonction
-- publique y ajoute la mise en page, seulement pour une page complète.
alter function public.get_public_page(text) rename to public_page_content;
alter function public.public_page_content(text) set schema private;
revoke all on function private.public_page_content(text) from public, anon, authenticated, service_role;

create function public.get_public_page(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page jsonb := private.public_page_content(p_slug);
begin
  if v_page is null or v_page ->> 'state' is distinct from 'full' then
    return v_page;
  end if;
  return v_page || jsonb_build_object(
    'layout', private.published_layout((v_page #>> '{org,id}')::uuid),
    -- Pour la mise en page par défaut (rien de publié) : blocs permis par l'offre.
    'studio_blocks', private.entitlement((v_page #>> '{org,id}')::uuid, 'studio_blocks') #>> '{}'
  );
end;
$$;

revoke all on function public.get_public_page(text) from public;
grant execute on function public.get_public_page(text) to anon, authenticated, service_role;

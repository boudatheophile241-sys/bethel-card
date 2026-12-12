-- =============================================================================
-- Bethel Card — Étape 2a : contenu de la page entreprise
-- Médias, départements, fiches collaborateurs, services, produits, réalisations.
-- Schéma : docs/phase-0/schema-donnees.md § 4 et § 6. Plan : docs/phase-1/etape-2-page-publique.md.
--
-- Règles :
--   - organization_id sur chaque table, RLS fondée sur l'appartenance ;
--   - références entre contenus par clé composite (id, organization_id) : une
--     fiche ne peut pas pointer vers le service ou l'image d'une autre entreprise ;
--   - suppression douce (deleted_at) : les contenus ne sont jamais effacés par l'API ;
--   - quotas contrôlés par la base au moment de publier (Q5, Q13) ;
--   - droits écrits explicitement, table par table (ADR 0011).
-- =============================================================================

create type public.publication_status as enum ('draft', 'published');
create type public.media_kind as enum ('image', 'document');
create type public.profile_status as enum ('active', 'disabled');

-- ------------------------------------------------------------ fonctions d'aide
-- Tous les éléments d'un tableau de numéros sont au format E.164.
create function private.all_e164(p_numbers text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(n ~ '^\+[1-9][0-9]{7,14}$'), true) from unnest(p_numbers) as n;
$$;

-- Chiffres clés : 0 à 4 paires { value, label } de texte court.
create function private.valid_key_figures(p_figures jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_figures) = 'array'
    and jsonb_array_length(p_figures) <= 4
    and coalesce((
      select bool_and(
        jsonb_typeof(f) = 'object'
        and (select count(*) from jsonb_object_keys(f)) = 2
        and jsonb_typeof(f -> 'value') = 'string'
        and jsonb_typeof(f -> 'label') = 'string'
        and char_length(f ->> 'value') between 1 and 20
        and char_length(f ->> 'label') between 1 and 40
      )
      from jsonb_array_elements(p_figures) as f
    ), true);
$$;

grant execute on function private.all_e164(text[]) to authenticated, service_role;
grant execute on function private.valid_key_figures(jsonb) to authenticated, service_role;

-- ------------------------------------------------- organisations : compléments
alter table public.organizations
  add column about text check (char_length(about) <= 1500),
  add column key_figures jsonb not null default '[]'::jsonb check (private.valid_key_figures(key_figures)),
  add column service_area text check (char_length(service_area) <= 120),
  add column directions_url text check (char_length(directions_url) <= 500 and directions_url ~ '^https://'),
  add column extra_phones text[] not null default '{}'
    check (cardinality(extra_phones) <= 2 and private.all_e164(extra_phones)),
  -- Page de démonstration (vente, client pilote) : bandeau visible et page non
  -- indexée. Réglé par Bethel Digital uniquement (aucun droit pour les clients).
  add column is_demo boolean not null default false;

grant update (about, key_figures, service_area, directions_url, extra_phones)
  on public.organizations to authenticated;

-- -------------------------------------------------------------------- médias
create table public.media (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  bucket text not null default 'public-media' check (bucket in ('public-media')),
  path text not null unique,
  kind public.media_kind not null default 'image',
  mime_type text not null check (mime_type in ('image/webp')),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  width integer check (width between 1 and 4000),
  height integer check (height between 1 and 4000),
  alt text check (char_length(alt) <= 200),
  uploaded_by uuid references auth.users (id) on delete set null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, organization_id),
  check (path like 'org/' || organization_id::text || '/%')
);

alter table public.organizations
  add constraint organizations_logo_fk foreign key (logo_media_id) references public.media (id) on delete set null,
  add constraint organizations_cover_fk foreign key (cover_media_id) references public.media (id) on delete set null;

-- Le logo et la couverture doivent appartenir à l'organisation.
create function private.check_org_media()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.logo_media_id is not null and not exists (
    select 1 from public.media where id = new.logo_media_id and organization_id = new.id
  ) then
    raise exception 'media_wrong_organization' using errcode = '23503';
  end if;
  if new.cover_media_id is not null and not exists (
    select 1 from public.media where id = new.cover_media_id and organization_id = new.id
  ) then
    raise exception 'media_wrong_organization' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger organizations_check_media
  before insert or update of logo_media_id, cover_media_id on public.organizations
  for each row execute function private.check_org_media();

-- -------------------------------------------------------------- départements
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name),
  unique (id, organization_id)
);

-- ------------------------------------------------------ fiches collaborateurs
create table public.member_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  slug extensions.citext not null
    check (slug::text ~ '^[a-z0-9](-?[a-z0-9])*$' and char_length(slug::text) between 2 and 60)
    check (slug::text not in ('devis', 'realisations', 'signaler', 'services', 'produits', 'equipe', 'qr', 'admin', 'api', 'contact')),
  user_id uuid references auth.users (id) on delete set null,
  department_id uuid,
  first_name text not null check (char_length(trim(first_name)) between 1 and 60),
  last_name text not null check (char_length(trim(last_name)) between 1 and 60),
  job_title text check (char_length(job_title) <= 80),
  photo_media_id uuid,
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp text check (whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  bio text check (char_length(bio) <= 500),
  publication_status public.publication_status not null default 'draft',
  published_at timestamptz,
  has_own_page boolean not null default true,
  receives_leads boolean not null default false,
  status public.profile_status not null default 'active',
  keep_visible boolean not null default false,
  position integer not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, slug),
  unique (id, organization_id),
  foreign key (department_id, organization_id)
    references public.departments (id, organization_id) on delete set null (department_id),
  foreign key (photo_media_id, organization_id)
    references public.media (id, organization_id) on delete set null (photo_media_id)
);

-- ------------------------------------------------------------------- services
create table public.services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 80),
  description text check (char_length(description) <= 300),
  icon text not null default 'wrench'
    check (icon in ('sun', 'droplet', 'drill', 'pump', 'bolt', 'bulb', 'wrench', 'package', 'truck', 'building', 'leaf', 'shield')),
  price_label text check (char_length(price_label) <= 60),
  media_id uuid,
  responsible_profile_id uuid,
  publication_status public.publication_status not null default 'draft',
  published_at timestamptz,
  keep_visible boolean not null default false,
  position integer not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (media_id, organization_id)
    references public.media (id, organization_id) on delete set null (media_id),
  foreign key (responsible_profile_id, organization_id)
    references public.member_profiles (id, organization_id) on delete set null (responsible_profile_id)
);

-- ------------------------------------------------------------------- produits
create table public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  description text check (char_length(description) <= 500),
  price integer check (price between 0 and 1000000000),
  price_label text check (char_length(price_label) <= 60),
  media_id uuid,
  publication_status public.publication_status not null default 'draft',
  published_at timestamptz,
  keep_visible boolean not null default false,
  position integer not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (media_id, organization_id)
    references public.media (id, organization_id) on delete set null (media_id)
);

-- --------------------------------------------------------------- réalisations
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 100),
  description text check (char_length(description) <= 800),
  category text check (char_length(category) <= 40),
  service_id uuid,
  location text check (char_length(location) <= 80),
  completed_on date check (completed_on between date '1990-01-01' and date '2100-01-01'),
  cover_media_id uuid,
  publication_status public.publication_status not null default 'draft',
  published_at timestamptz,
  keep_visible boolean not null default false,
  position integer not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (service_id, organization_id)
    references public.services (id, organization_id) on delete set null (service_id),
  foreign key (cover_media_id, organization_id)
    references public.media (id, organization_id) on delete set null (cover_media_id)
);

create table public.project_media (
  project_id uuid not null,
  media_id uuid not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  position integer not null default 0,
  primary key (project_id, media_id),
  foreign key (project_id, organization_id)
    references public.projects (id, organization_id) on delete cascade,
  foreign key (media_id, organization_id)
    references public.media (id, organization_id) on delete cascade
);

create index on public.media (organization_id);
create index on public.departments (organization_id, position);
create index on public.member_profiles (organization_id, position);
create index on public.services (organization_id, position);
create index on public.products (organization_id, position);
create index on public.projects (organization_id, position);
create index on public.project_media (organization_id);

-- ---------------------------------------------------------------- déclencheurs
create trigger departments_updated_at before update on public.departments
  for each row execute function private.set_updated_at();
create trigger member_profiles_updated_at before update on public.member_profiles
  for each row execute function private.set_updated_at();
create trigger services_updated_at before update on public.services
  for each row execute function private.set_updated_at();
create trigger products_updated_at before update on public.products
  for each row execute function private.set_updated_at();
create trigger projects_updated_at before update on public.projects
  for each row execute function private.set_updated_at();

-- Publication : date de publication posée au passage à « publié » ; contrôle
-- du quota de l'offre ; journal d'audit des publications et suppressions.
-- Un élément compte dans le quota s'il est publié, non supprimé et, pour une
-- fiche, actif. Au-delà du quota, on refuse de publier : les éléments déjà
-- publiés au-delà d'un quota réduit restent stockés et sont masqués à
-- l'affichage (règle commune de visibilité), jamais supprimés.
create function private.content_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_limit jsonb;
  v_count integer;
  v_was_counted boolean := false;
  v_is_counted boolean;
begin
  v_key := case tg_table_name
    when 'member_profiles' then 'max_profiles'
    when 'services' then 'max_services'
    when 'products' then 'max_products'
    when 'projects' then 'max_projects'
  end;

  v_is_counted := new.publication_status = 'published' and new.deleted_at is null
    and (tg_table_name <> 'member_profiles' or (to_jsonb(new) ->> 'status') = 'active');

  if tg_op = 'UPDATE' then
    v_was_counted := old.publication_status = 'published' and old.deleted_at is null
      and (tg_table_name <> 'member_profiles' or (to_jsonb(old) ->> 'status') = 'active');
    if new.organization_id <> old.organization_id then
      raise exception 'organization_immutable' using errcode = '42501';
    end if;
  end if;

  if new.publication_status = 'published'
     and (tg_op = 'INSERT' or old.publication_status <> 'published') then
    new.published_at := now();
  end if;

  if v_is_counted and not v_was_counted then
    v_limit := private.entitlement(new.organization_id, v_key);
    if v_limit is not null and jsonb_typeof(v_limit) = 'number' then
      execute format(
        'select count(*) from public.%I where organization_id = $1 and id <> $2
           and publication_status = ''published'' and deleted_at is null %s',
        tg_table_name,
        case when tg_table_name = 'member_profiles' then 'and status = ''active''' else '' end
      ) into v_count using new.organization_id, new.id;
      if v_count >= (v_limit #>> '{}')::integer then
        raise exception 'quota_exceeded:%', v_key using errcode = '23514';
      end if;
    end if;
  end if;

  if tg_op = 'UPDATE' then
    if new.publication_status is distinct from old.publication_status then
      perform private.write_audit(
        'content.' || case when new.publication_status = 'published' then 'published' else 'unpublished' end,
        new.organization_id, tg_table_name, new.id::text, '{}'::jsonb);
    end if;
    if new.deleted_at is not null and old.deleted_at is null then
      perform private.write_audit('content.deleted', new.organization_id, tg_table_name, new.id::text, '{}'::jsonb);
    end if;
  elsif new.publication_status = 'published' then
    perform private.write_audit('content.published', new.organization_id, tg_table_name, new.id::text, '{}'::jsonb);
  end if;

  return new;
end;
$$;

create trigger member_profiles_publication before insert or update on public.member_profiles
  for each row execute function private.content_publication();
create trigger services_publication before insert or update on public.services
  for each row execute function private.content_publication();
create trigger products_publication before insert or update on public.products
  for each row execute function private.content_publication();
create trigger projects_publication before insert or update on public.projects
  for each row execute function private.content_publication();

-- Photos d'une réalisation : au plus le droit max_project_photos de l'offre.
create function private.check_project_photos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit jsonb;
begin
  v_limit := private.entitlement(new.organization_id, 'max_project_photos');
  if v_limit is not null and jsonb_typeof(v_limit) = 'number'
     and (select count(*) from public.project_media where project_id = new.project_id)
         >= (v_limit #>> '{}')::integer then
    raise exception 'quota_exceeded:max_project_photos' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger project_media_quota before insert on public.project_media
  for each row execute function private.check_project_photos();

revoke all on function private.content_publication() from public;
revoke all on function private.check_project_photos() from public;
revoke all on function private.check_org_media() from public;

-- ------------------------------------------------------------------------ RLS
alter table public.media enable row level security;
alter table public.departments enable row level security;
alter table public.member_profiles enable row level security;
alter table public.services enable row level security;
alter table public.products enable row level security;
alter table public.projects enable row level security;
alter table public.project_media enable row level security;

-- Lecture : membres de l'organisation et staff (modération). Les visiteurs
-- passent par les fonctions de lecture publique (ADR 0013), jamais par ces tables.
-- Écriture : propriétaire et administrateurs.
do $$
declare
  t text;
begin
  foreach t in array array['media', 'departments', 'member_profiles', 'services', 'products', 'projects', 'project_media']
  loop
    execute format(
      'create policy %1$s_select on public.%1$I for select to authenticated
         using ((select private.is_org_member(organization_id)) or (select private.is_staff()))', t);
    execute format(
      'create policy %1$s_insert on public.%1$I for insert to authenticated
         with check ((select private.has_org_role(organization_id, array[''owner'', ''admin'']::public.org_role[])))', t);
    execute format(
      'create policy %1$s_update on public.%1$I for update to authenticated
         using ((select private.has_org_role(organization_id, array[''owner'', ''admin'']::public.org_role[])))
         with check ((select private.has_org_role(organization_id, array[''owner'', ''admin'']::public.org_role[])))', t);
  end loop;
end;
$$;

-- Suppressions réelles autorisées seulement pour les liens et les départements.
create policy departments_delete on public.departments for delete to authenticated
  using ((select private.has_org_role(organization_id, array['owner', 'admin']::public.org_role[])));
create policy project_media_delete on public.project_media for delete to authenticated
  using ((select private.has_org_role(organization_id, array['owner', 'admin']::public.org_role[])));

-- --------------------------------------------------------------------- droits
grant select, insert on
  public.media, public.departments, public.member_profiles, public.services,
  public.products, public.projects, public.project_media
to authenticated;

-- Mises à jour : jamais id, organization_id, dates techniques ni published_at.
grant update (alt, deleted_at) on public.media to authenticated;
grant update (name, position) on public.departments to authenticated;
grant update (slug, department_id, first_name, last_name, job_title, photo_media_id, phone, whatsapp, email,
              bio, publication_status, has_own_page, receives_leads, status, keep_visible, position, deleted_at)
  on public.member_profiles to authenticated;
grant update (title, description, icon, price_label, media_id, responsible_profile_id,
              publication_status, keep_visible, position, deleted_at)
  on public.services to authenticated;
grant update (name, description, price, price_label, media_id, publication_status, keep_visible, position, deleted_at)
  on public.products to authenticated;
grant update (title, description, category, service_id, location, completed_on, cover_media_id,
              publication_status, keep_visible, position, deleted_at)
  on public.projects to authenticated;
grant update (position) on public.project_media to authenticated;
grant delete on public.departments, public.project_media to authenticated;

grant select, insert, update, delete on
  public.media, public.departments, public.member_profiles, public.services,
  public.products, public.projects, public.project_media
to service_role;

revoke truncate on all tables in schema public from anon, authenticated, service_role;

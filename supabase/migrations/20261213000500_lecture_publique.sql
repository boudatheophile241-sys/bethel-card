-- =============================================================================
-- Bethel Card — Étape 2b : lecture publique des pages d'entreprise (ADR 0014)
--
-- Les visiteurs (anon) n'ont aucun droit sur les tables. Ils lisent la page
-- par deux fonctions qui appliquent, à un seul endroit et testé :
--   - organisation active, non supprimée ; suspendue → nom seul ;
--   - offre expirée → version minimale (nom, téléphone, WhatsApp, logo) :
--     le contenu premium est masqué, jamais supprimé ;
--   - éléments publiés, non supprimés, fiches actives ;
--   - quotas de l'offre : au-delà de la limite, les éléments « à garder
--     visibles » passent d'abord, puis l'ordre choisi ; les autres sont masqués ;
--   - champs publics seulement (jamais RCCM, IFU, réglages, auteurs, dates techniques).
-- =============================================================================

-- Limite numérique d'un droit (null = illimité ; LIMIT null n'impose rien).
create function private.quota_limit(p_org uuid, p_key text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when jsonb_typeof(v) = 'number' then (v #>> '{}')::integer end
  from (select private.entitlement(p_org, p_key) as v) as e;
$$;

create function private.media_path(p_media uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select path from public.media where id = p_media and deleted_at is null;
$$;

-- Réalisations visibles, dans l'ordre d'affichage.
create function private.visible_project_ids(p_org uuid)
returns table (id uuid, rank bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, row_number() over (order by p.keep_visible desc, p.position, p.created_at)
  from public.projects p
  where p.organization_id = p_org and p.publication_status = 'published' and p.deleted_at is null
  order by p.keep_visible desc, p.position, p.created_at
  limit private.quota_limit(p_org, 'max_projects');
$$;

revoke all on function private.quota_limit(uuid, text) from public;
revoke all on function private.media_path(uuid) from public;
revoke all on function private.visible_project_ids(uuid) from public;

-- --------------------------------------------------------------- page entière
create function public.get_public_page(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  o public.organizations%rowtype;
  v_page text;
  v_show_phones boolean;
  v_departments boolean;
  v_base jsonb;
begin
  if p_slug is null or char_length(p_slug) > 40 then
    return null;
  end if;

  select * into o
  from public.organizations
  where slug operator(extensions.=) lower(p_slug)::extensions.citext and deleted_at is null and status <> 'deleted';
  if not found then
    return null;
  end if;

  if o.status = 'suspended' then
    return jsonb_build_object(
      'state', 'suspended',
      'org', jsonb_build_object('id', o.id, 'slug', o.slug, 'name', o.name)
    );
  end if;

  v_base := jsonb_build_object(
    'id', o.id,
    'slug', o.slug,
    'name', o.name,
    'whatsapp', o.whatsapp,
    'phone', coalesce(o.phone, o.whatsapp),
    'logo', private.media_path(o.logo_media_id),
    'verified', o.verification_status = 'verified',
    'is_demo', o.is_demo,
    'indexable', coalesce((o.settings ->> 'indexable')::boolean, true) and not o.is_demo
  );

  v_page := private.entitlement(o.id, 'org_page') #>> '{}';
  if v_page is distinct from 'full' then
    return jsonb_build_object('state', 'minimal', 'org', v_base);
  end if;

  v_show_phones := coalesce((o.settings ->> 'show_member_phones')::boolean, true);
  v_departments := coalesce((private.entitlement(o.id, 'departments') #>> '{}')::boolean, false);

  return jsonb_build_object(
    'state', 'full',
    'org', v_base || jsonb_build_object(
      'sector', o.sector,
      'tagline', o.tagline,
      'description', o.description,
      'about', o.about,
      'key_figures', o.key_figures,
      'extra_phones', to_jsonb(o.extra_phones),
      'email', o.email,
      'website_url', o.website_url,
      'address', o.address,
      'city', o.city,
      'service_area', o.service_area,
      'directions_url', o.directions_url,
      'opening_hours', o.opening_hours,
      'cover', private.media_path(o.cover_media_id)
    ),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'title', s.title, 'description', s.description, 'icon', s.icon,
        'price_label', s.price_label, 'image', private.media_path(s.media_id)
      ) order by s.keep_visible desc, s.position, s.created_at)
      from (
        select * from public.services
        where organization_id = o.id and publication_status = 'published' and deleted_at is null
        order by keep_visible desc, position, created_at
        limit private.quota_limit(o.id, 'max_services')
      ) as s
    ), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'description', p.description, 'price', p.price,
        'price_label', p.price_label, 'image', private.media_path(p.media_id)
      ) order by p.keep_visible desc, p.position, p.created_at)
      from (
        select * from public.products
        where organization_id = o.id and publication_status = 'published' and deleted_at is null
        order by keep_visible desc, position, created_at
        limit private.quota_limit(o.id, 'max_products')
      ) as p
    ), '[]'::jsonb),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', p.title, 'category', p.category, 'location', p.location,
        'completed_on', p.completed_on, 'cover', private.media_path(p.cover_media_id),
        'photo_count', (select count(*) from public.project_media pm where pm.project_id = p.id)
      ) order by v.rank)
      from private.visible_project_ids(o.id) as v
      join public.projects p on p.id = v.id
    ), '[]'::jsonb),
    'team', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', m.slug,
        'first_name', m.first_name,
        'last_name', m.last_name,
        'job_title', m.job_title,
        'department', case when v_departments then d.name end,
        'department_position', case when v_departments then d.position end,
        'photo', private.media_path(m.photo_media_id),
        'phone', case when v_show_phones then m.phone end,
        'whatsapp', case when v_show_phones then m.whatsapp end,
        'email', m.email,
        'bio', m.bio,
        'has_own_page', m.has_own_page
      ) order by m.keep_visible desc, m.position, m.created_at)
      from (
        select * from public.member_profiles
        where organization_id = o.id and publication_status = 'published'
          and status = 'active' and deleted_at is null
        order by keep_visible desc, position, created_at
        limit private.quota_limit(o.id, 'max_profiles')
      ) as m
      left join public.departments d on d.id = m.department_id
    ), '[]'::jsonb)
  );
end;
$$;

-- --------------------------------------------------------- détail réalisation
create function public.get_public_project(p_slug text, p_project uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select id into v_org
  from public.organizations
  where slug operator(extensions.=) lower(p_slug)::extensions.citext and deleted_at is null and status = 'active'
    and private.entitlement(id, 'org_page') #>> '{}' = 'full';
  if v_org is null or not exists (select 1 from private.visible_project_ids(v_org) v where v.id = p_project) then
    return null;
  end if;

  return (
    select jsonb_build_object(
      'id', p.id, 'title', p.title, 'description', p.description, 'category', p.category,
      'location', p.location, 'completed_on', p.completed_on,
      'service', (select s.title from public.services s
                  where s.id = p.service_id and s.publication_status = 'published' and s.deleted_at is null),
      'photos', coalesce((
        select jsonb_agg(jsonb_build_object('path', md.path, 'width', md.width, 'height', md.height, 'alt', md.alt)
                         order by pm.position)
        from (
          select * from public.project_media where project_id = p.id order by position
          limit private.quota_limit(v_org, 'max_project_photos')
        ) as pm
        join public.media md on md.id = pm.media_id and md.deleted_at is null
      ), '[]'::jsonb)
    )
    from public.projects p
    where p.id = p_project
  );
end;
$$;

revoke all on function public.get_public_page(text) from public;
revoke all on function public.get_public_project(text, uuid) from public;
grant execute on function public.get_public_page(text) to anon, authenticated, service_role;
grant execute on function public.get_public_project(text, uuid) to anon, authenticated, service_role;

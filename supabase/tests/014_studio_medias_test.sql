-- Studio, médias (étape 4c) : PDF acceptés, tailles bornées, espace de
-- stockage de l'offre, médias de la page publique limités à l'entreprise.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(9);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local');
insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B');
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');
-- A : Business. B : Starter (200 Mo).
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days'),
  ('0b000000-0000-0000-0000-00000000000b', 'starter', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');

-- Médias : une image et un PDF de A, une image de B, une image supprimée de A.
insert into public.media (id, organization_id, path, kind, mime_type, size_bytes, width, height, deleted_at) values
  ('0a000000-0000-0000-0000-0000000000e1', '0a000000-0000-0000-0000-00000000000a', 'org/0a000000-0000-0000-0000-00000000000a/photo.webp', 'image', 'image/webp', 1000, 800, 600, null),
  ('0a000000-0000-0000-0000-0000000000e2', '0a000000-0000-0000-0000-00000000000a', 'org/0a000000-0000-0000-0000-00000000000a/brochure.pdf', 'document', 'application/pdf', 2000000, null, null, null),
  ('0a000000-0000-0000-0000-0000000000e3', '0a000000-0000-0000-0000-00000000000a', 'org/0a000000-0000-0000-0000-00000000000a/ancienne.webp', 'image', 'image/webp', 1000, 800, 600, now()),
  ('0b000000-0000-0000-0000-0000000000e1', '0b000000-0000-0000-0000-00000000000b', 'org/0b000000-0000-0000-0000-00000000000b/photo.webp', 'image', 'image/webp', 1000, 800, 600, null);
select pass('Image WebP et PDF acceptés');

select throws_ok(
  $$ insert into public.media (organization_id, path, kind, mime_type, size_bytes)
     values ('0a000000-0000-0000-0000-00000000000a', 'org/0a000000-0000-0000-0000-00000000000a/gros.pdf', 'document', 'application/pdf', 10485761) $$,
  '23514', null, 'PDF de plus de 10 Mo refusé');
select throws_ok(
  $$ insert into public.media (organization_id, path, kind, mime_type, size_bytes, width, height)
     values ('0a000000-0000-0000-0000-00000000000a', 'org/0a000000-0000-0000-0000-00000000000a/grosse.webp', 'image', 'image/webp', 5242881, 10, 10) $$,
  '23514', null, 'Image de plus de 5 Mo refusée');
select throws_ok(
  $$ insert into public.media (organization_id, path, kind, mime_type, size_bytes)
     values ('0a000000-0000-0000-0000-00000000000a', 'org/0a000000-0000-0000-0000-00000000000a/faux.pdf', 'image', 'application/pdf', 1000) $$,
  '23514', null, 'Un PDF doit être de type « document »');
select throws_ok(
  $$ insert into public.media (organization_id, path, kind, mime_type, size_bytes)
     values ('0a000000-0000-0000-0000-00000000000a', 'org/0a000000-0000-0000-0000-00000000000a/page.html', 'document', 'text/html', 1000) $$,
  '23514', null, 'Autres types refusés (HTML)');

-- Espace de stockage de Starter : 200 Mo. 19 PDF de 10 Mo + ce qui existe
-- tiennent ; le suivant dépasse.
insert into public.media (organization_id, path, kind, mime_type, size_bytes)
select '0b000000-0000-0000-0000-00000000000b', 'org/0b000000-0000-0000-0000-00000000000b/doc-' || n || '.pdf', 'document', 'application/pdf', 10485760
from generate_series(1, 19) as n;
select throws_ok(
  $$ insert into public.media (organization_id, path, kind, mime_type, size_bytes)
     values ('0b000000-0000-0000-0000-00000000000b', 'org/0b000000-0000-0000-0000-00000000000b/de-trop.pdf', 'document', 'application/pdf', 10485760) $$,
  'P0001', 'quota_exceeded:storage_mb', 'Starter : espace de stockage de l''offre (200 Mo) contrôlé');

-- Page publique de A : une galerie qui cite sa photo, sa photo supprimée et
-- la photo de B ; des documents qui citent son PDF.
create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select public.save_page_draft('0a000000-0000-0000-0000-00000000000a', 0, 1, '{}', '[
  {"id":"h","type":"header"},{"id":"a","type":"actions"},
  {"id":"g","type":"gallery","settings":{"images":[
    {"mediaId":"0a000000-0000-0000-0000-0000000000e1"},
    {"mediaId":"0a000000-0000-0000-0000-0000000000e3"},
    {"mediaId":"0b000000-0000-0000-0000-0000000000e1"},
    {"mediaId":"pas-un-uuid"}]}},
  {"id":"d","type":"documents","settings":{"files":[{"mediaId":"0a000000-0000-0000-0000-0000000000e2","label":"Brochure"}]}}
]');
select public.publish_page('0a000000-0000-0000-0000-00000000000a', 1);

reset role;
set local role anon;
select is(
  (select array_agg(k order by k) from jsonb_object_keys(public.get_public_page('entreprise-a') -> 'layout_media') as k),
  array['0a000000-0000-0000-0000-0000000000e1', '0a000000-0000-0000-0000-0000000000e2'],
  'Page publique : seuls les médias de l''entreprise, non supprimés, cités par la page');
select is(
  public.get_public_page('entreprise-a') #>> '{layout_media,0a000000-0000-0000-0000-0000000000e2,mime}',
  'application/pdf', 'Document : type et taille renvoyés pour le lien de téléchargement');
select is(
  public.get_public_page('entreprise-b') -> 'layout_media', '{}'::jsonb,
  'Rien de publié : aucun média de mise en page');

select * from finish();
rollback;

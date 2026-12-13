-- Lecture publique (étape 2b, ADR 0014) : visibilité, quotas, version
-- minimale, suspension, champs publics seulement.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

insert into public.organizations (id, slug, name, whatsapp, rccm, settings) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A', '+22670000099', 'BF-OUA-SECRET', '{"show_member_phones": false}'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B', '+22670000000', null, '{}'),
  ('0c000000-0000-0000-0000-00000000000c', 'entreprise-c', 'Entreprise C', '+22670000001', null, '{}');

-- A : Business ; B : sans abonnement (version minimale) ; C : suspendue.
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days'),
  ('0c000000-0000-0000-0000-00000000000c', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');
update public.organizations set status = 'suspended' where id = '0c000000-0000-0000-0000-00000000000c';

-- Contenu de A : 7 services publiés (illimité en Business), 1 brouillon, 1 supprimé.
insert into public.services (organization_id, title, publication_status, position, keep_visible)
  select '0a000000-0000-0000-0000-00000000000a', 'Service ' || g, 'published', g, g = 7 from generate_series(1, 7) g;
insert into public.services (organization_id, title, publication_status) values
  ('0a000000-0000-0000-0000-00000000000a', 'Brouillon', 'draft');
insert into public.services (organization_id, title, publication_status, deleted_at) values
  ('0a000000-0000-0000-0000-00000000000a', 'Supprimé', 'published', now());
insert into public.services (organization_id, title, publication_status) values
  ('0b000000-0000-0000-0000-00000000000b', 'Service de B', 'draft');

insert into public.member_profiles (organization_id, slug, first_name, last_name, phone, publication_status) values
  ('0a000000-0000-0000-0000-00000000000a', 'awa', 'Awa', 'K', '+22670101010', 'published');
insert into public.projects (id, organization_id, title, publication_status) values
  ('0a000000-0000-0000-0000-0000000000b1', '0a000000-0000-0000-0000-00000000000a', 'Chantier publié', 'published'),
  ('0a000000-0000-0000-0000-0000000000b2', '0a000000-0000-0000-0000-00000000000a', 'Chantier brouillon', 'draft');
insert into public.media (id, organization_id, path, mime_type, size_bytes, width, height) values
  ('0a000000-0000-0000-0000-0000000000e1', '0a000000-0000-0000-0000-00000000000a',
   'org/0a000000-0000-0000-0000-00000000000a/p.webp', 'image/webp', 100, 800, 600);
insert into public.project_media (project_id, media_id, organization_id) values
  ('0a000000-0000-0000-0000-0000000000b1', '0a000000-0000-0000-0000-0000000000e1', '0a000000-0000-0000-0000-00000000000a');

select plan(16);

set local role anon;

select is(public.get_public_page('entreprise-a') ->> 'state', 'full', 'Abonnement actif : page complète');
select is(jsonb_array_length(public.get_public_page('entreprise-a') -> 'services'), 7, 'Les services publiés sont visibles, sans brouillon ni supprimé');
select is(public.get_public_page('entreprise-a') -> 'services' -> 0 ->> 'title', 'Service 7', 'Un élément « à garder visible » passe en premier');
select ok(public.get_public_page('ENTREPRISE-A') is not null, 'L''adresse ne dépend pas des majuscules');
select ok(not (public.get_public_page('entreprise-a')::text ~ 'BF-OUA-SECRET|rccm|settings|created_by'), 'Aucun champ privé dans la réponse');
select is(public.get_public_page('entreprise-a') -> 'team' -> 0 ->> 'phone', null, 'Téléphone des fiches masqué si l''entreprise le demande');
select is(jsonb_array_length(public.get_public_page('entreprise-a') -> 'projects'), 1, 'Seules les réalisations publiées apparaissent');
select is(jsonb_array_length(public.get_public_project('entreprise-a', '0a000000-0000-0000-0000-0000000000b1') -> 'photos'), 1, 'Détail d''une réalisation publiée, avec ses photos');
select is(public.get_public_project('entreprise-a', '0a000000-0000-0000-0000-0000000000b2'), null, 'Une réalisation en brouillon reste invisible');

select is(public.get_public_page('entreprise-b') ->> 'state', 'minimal', 'Sans abonnement : version minimale');
select is(public.get_public_page('entreprise-b') ? 'services', false, 'Version minimale : contenu premium masqué');
select is(public.get_public_page('entreprise-b') -> 'org' ->> 'whatsapp', '+22670000000', 'Version minimale : WhatsApp conservé');

select is(public.get_public_page('entreprise-c') ->> 'state', 'suspended', 'Organisation suspendue : état suspendu');
select is(public.get_public_page('entreprise-c') -> 'org' ? 'whatsapp', false, 'Organisation suspendue : aucune coordonnée');
select is(public.get_public_page('inconnue'), null, 'Adresse inconnue : rien');

reset role;
-- Passage à Starter (6 services) : le 7e reste stocké mais n'est plus affiché.
update public.subscriptions set plan_code = 'starter' where organization_id = '0a000000-0000-0000-0000-00000000000a';
set local role anon;
select is(jsonb_array_length(public.get_public_page('entreprise-a') -> 'services'), 6, 'Offre réduite : les éléments au-delà de la limite sont masqués, pas supprimés');

reset role;
select * from finish();
rollback;

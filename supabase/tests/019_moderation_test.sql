-- Confiance et modération (étape 6b, ADR 0021) : signalements invisibles de
-- l'entreprise, rôles, détection automatique, chaque niveau masque ce qu'il
-- doit et l'annulation rétablit tout, badge vérifié.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(56);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local'),
  ('d0000000-0000-0000-0000-000000000001', 'operations@test.local'),
  ('d0000000-0000-0000-0000-000000000002', 'support@test.local'),
  ('d0000000-0000-0000-0000-000000000003', 'moderateur@test.local'),
  ('d0000000-0000-0000-0000-000000000004', 'super@test.local');
insert into public.staff_members (user_id, role) values
  ('d0000000-0000-0000-0000-000000000001', 'operations'),
  ('d0000000-0000-0000-0000-000000000002', 'support'),
  ('d0000000-0000-0000-0000-000000000003', 'moderator'),
  ('d0000000-0000-0000-0000-000000000004', 'super_admin');
insert into public.organizations (id, slug, name, whatsapp) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A', '+22670000099'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B', '+22670000098');
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');
insert into public.services (id, organization_id, title, publication_status) values
  ('0a000000-0000-0000-0000-0000000000c1', '0a000000-0000-0000-0000-00000000000a', 'Forage', 'published'),
  ('0a000000-0000-0000-0000-0000000000c2', '0a000000-0000-0000-0000-00000000000a', 'Pompage', 'published'),
  ('0b000000-0000-0000-0000-0000000000c1', '0b000000-0000-0000-0000-00000000000b', 'Service de B', 'draft');
insert into public.member_profiles (id, organization_id, slug, first_name, last_name, publication_status) values
  ('0a000000-0000-0000-0000-0000000000d1', '0a000000-0000-0000-0000-00000000000a', 'awa', 'Awa', 'K', 'published');
insert into public.projects (id, organization_id, title, publication_status) values
  ('0a000000-0000-0000-0000-0000000000b1', '0a000000-0000-0000-0000-00000000000a', 'Chantier', 'published');
insert into public.media (id, organization_id, path, mime_type, size_bytes, width, height) values
  ('0a000000-0000-0000-0000-0000000000e1', '0a000000-0000-0000-0000-00000000000a',
   'org/0a000000-0000-0000-0000-00000000000a/logo.webp', 'image/webp', 100, 200, 200);
update public.organizations set logo_media_id = '0a000000-0000-0000-0000-0000000000e1' where id = '0a000000-0000-0000-0000-00000000000a';
insert into public.pages (id, organization_id, kind) values
  ('0a000000-0000-0000-0000-0000000000f1', '0a000000-0000-0000-0000-00000000000a', 'organization');
insert into public.page_versions (id, page_id, organization_id, version_number, schema_version, theme, blocks) values
  ('0a000000-0000-0000-0000-0000000000f2', '0a000000-0000-0000-0000-0000000000f1', '0a000000-0000-0000-0000-00000000000a', 1, 1, '{}',
   '[{"id": "en-tete", "type": "header"}, {"id": "apropos", "type": "about", "settings": {"text": "Voir https://bit.ly/abc"}}]');
update public.pages set published_version_id = '0a000000-0000-0000-0000-0000000000f2' where id = '0a000000-0000-0000-0000-0000000000f1';

create function pg_temp.as_user(p_id uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;
create function pg_temp.page() returns jsonb language sql as $$ select public.get_public_page('entreprise-a') $$;

-- --------------------------------------------------------------- détection
select is((select array_agg(source || ':' || reason || ':' || match) from public.content_flags where organization_id = '0a000000-0000-0000-0000-00000000000a'), array['page:shortener:bit.ly'],
  'Publication : le lien raccourci est signalé à l''équipe');
select is((select array_agg(match) from private.scan_text('Écrivez sur https://wa.me/22670000000, contact.com, www.exemple.bf et maps.app.goo.gl/x')), null,
  'Aucune alerte pour des liens ordinaires (« contact.com » n''est pas « t.co »)');
select is((select array_agg(reason order by reason) from private.scan_text('Prêt sans garantie, www.tinyurl.com/x et javascript:alert(1)')),
  array['forbidden_scheme', 'scam_phrase', 'shortener'], 'Schéma interdit, formule d''arnaque (accents ignorés) et raccourcisseur');
update public.services set description = 'Argent facile', publication_status = 'draft' where id = '0a000000-0000-0000-0000-0000000000c2';
select is((select count(*) from public.content_flags where organization_id = '0a000000-0000-0000-0000-00000000000a' and source = 'service')::int, 0, 'Un brouillon n''est pas analysé');
update public.services set publication_status = 'published' where id = '0a000000-0000-0000-0000-0000000000c2';
update public.services set position = 3 where id = '0a000000-0000-0000-0000-0000000000c2';
select is((select count(*) from public.content_flags where organization_id = '0a000000-0000-0000-0000-00000000000a' and source = 'service')::int, 1, 'Une seule alerte, même après plusieurs enregistrements');
select is(jsonb_array_length(pg_temp.page() -> 'services'), 2, 'La détection ne bloque rien : le contenu reste en ligne');

-- ------------------------------------------------------------ signalements
select lives_ok($$ select public.submit_report('entreprise-a', 'scam', 'Cette page demande de l''argent.', ' ') $$, 'Le serveur enregistre un signalement');
select is((select reporter_contact from public.reports where organization_id = '0a000000-0000-0000-0000-00000000000a'), null, 'Contact vide : non conservé');
select throws_ok($$ select public.submit_report('inconnue', 'scam', 'Message assez long', null) $$, 'P0001', 'not_found', 'Entreprise inconnue : refus');
set local role anon;
select throws_ok($$ select public.submit_report('entreprise-a', 'scam', 'Message assez long', null) $$, '42501', null, 'Un visiteur ne peut pas écrire sans passer par le serveur');
reset role;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select count(*) from public.reports where organization_id = '0a000000-0000-0000-0000-00000000000a')::int, 0, 'L''entreprise signalée ne voit pas les signalements');
select is((select count(*) from public.content_flags where organization_id = '0a000000-0000-0000-0000-00000000000a')::int, 0, 'Ni les alertes automatiques');
select is((select count(*) from public.moderation_terms)::int, 0, 'Ni les listes de détection');
select ok(not (public.get_my_trust('0a000000-0000-0000-0000-00000000000a')::text ~ 'report|flag|argent'), 'Sa fiche de confiance n''en dit rien');
select throws_ok($$ select public.admin_moderation_queue() $$, '42501', null, 'Un client n''ouvre pas la file de modération');
select throws_ok($$ select public.moderate_organization('0b000000-0000-0000-0000-00000000000b', 'suspend', 'Je n''ai pas le droit') $$, '42501', null, 'Un client ne modère pas');

-- ------------------------------------------------------------------- rôles
select pg_temp.as_user('d0000000-0000-0000-0000-000000000002');
select throws_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'warn', 'Essai support') $$, '42501', null, 'Le rôle support ne modère pas');
select throws_ok($$ select public.admin_verifications() $$, '42501', null, 'Ni ne lit les demandes de badge');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'warn', 'Essai opérations') $$, '42501', null, 'Le rôle opérations ne modère pas');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000003', 'aal1');
select throws_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'warn', 'Sans second facteur') $$, '42501', null, 'Un modérateur sans double authentification ne modère pas');

-- ----------------------------------------------------------------- mesures
select pg_temp.as_user('d0000000-0000-0000-0000-000000000003');
select is((select count(*) from jsonb_array_elements(public.admin_moderation_queue() -> 'reports') r where r ->> 'org_slug' = 'entreprise-a')::int, 1, 'Le modérateur voit le signalement');
select throws_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'warn', ' ') $$, 'P0001', 'invalid_reason', 'Motif obligatoire');
select lives_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'warn', 'Merci de corriger ce texte', null, null, (select id from public.reports where organization_id = '0a000000-0000-0000-0000-00000000000a')) $$, 'Avertissement');
select is((select status::text from public.reports where organization_id = '0a000000-0000-0000-0000-00000000000a'), 'actioned', 'Le signalement est traité');
select is(pg_temp.page() ->> 'state', 'full', 'Un avertissement ne masque rien');

select throws_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'hide_content', 'Contenu d''une autre', 'service', '0b000000-0000-0000-0000-0000000000c1') $$,
  'P0001', 'invalid_target', 'On ne masque pas le contenu d''une autre entreprise');
select lives_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'hide_content', 'Service trompeur', 'service', '0a000000-0000-0000-0000-0000000000c1') $$, 'Masquage d''un service');
select is(pg_temp.page() #>> '{services,0,title}', 'Pompage', 'Le service masqué disparaît, l''autre reste');
select throws_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'hide_content', 'Deuxième fois', 'service', '0a000000-0000-0000-0000-0000000000c1') $$,
  'P0001', 'already_applied', 'Un contenu n''est masqué qu''une fois');
select lives_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'hide_content', 'Contenu masqué', k::public.moderation_target, i) from (values
  ('profile', '0a000000-0000-0000-0000-0000000000d1'), ('project', '0a000000-0000-0000-0000-0000000000b1'),
  ('media', '0a000000-0000-0000-0000-0000000000e1'), ('block', 'apropos')) as x (k, i) $$, 'Masquage d''une fiche, d''une réalisation, du logo et d''un bloc');
select is((select jsonb_build_array(p -> 'team', p -> 'projects', p #> '{org,logo}', jsonb_array_length(p #> '{layout,blocks}')) from pg_temp.page() p),
  '[[], [], null, 1]'::jsonb, 'Chacun disparaît de la page publique');
select is(public.get_public_project('entreprise-a', '0a000000-0000-0000-0000-0000000000b1'), null, 'La réalisation masquée n''a plus de page');
select is((select title from public.services where id = '0a000000-0000-0000-0000-0000000000c1' and deleted_at is null), 'Forage', 'Le contenu masqué reste intact en base');
select lives_ok($$ select public.revert_moderation(id, 'Contenu corrigé') from public.moderation_actions where organization_id = '0a000000-0000-0000-0000-00000000000a' and level = 'hide_content' $$, 'Annulation de tous les masquages');
select is((select jsonb_build_array(jsonb_array_length(p -> 'services'), jsonb_array_length(p -> 'team'), jsonb_array_length(p -> 'projects'),
    p #> '{org,logo}' <> 'null', jsonb_array_length(p #> '{layout,blocks}')) from pg_temp.page() p),
  '[2, 1, 1, true, 2]'::jsonb, 'Tout est rétabli');

select lives_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'suspend', 'Signalements répétés') $$, 'Suspension');
select is(pg_temp.page(), '{"state": "suspended", "org": {"id": "0a000000-0000-0000-0000-00000000000a", "slug": "entreprise-a", "name": "Entreprise A"}}'::jsonb, 'Page suspendue : nom seul');
select throws_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'delete', 'Pas le droit') $$, '42501', null, 'La suppression est réservée au super-administrateur');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000004');
select lives_ok($$ select public.moderate_organization('0a000000-0000-0000-0000-00000000000a', 'delete', 'Usurpation avérée') $$, 'Suppression par le super-administrateur');
select is(pg_temp.page(), null, 'Page supprimée : introuvable');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001', 'aal1');
select is(public.get_my_trust('0a000000-0000-0000-0000-00000000000a') #>> '{actions,0,reason}', 'Usurpation avérée', 'Le client garde l''accès à son espace et lit le motif');
select ok(not (public.get_my_trust('0a000000-0000-0000-0000-00000000000a')::text ~ 'super@test|actor|moderateur@test'), 'Sans le nom de l''agent');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000004');
select lives_ok($$ select public.revert_moderation(id, 'Erreur de notre part') from public.moderation_actions where organization_id = '0a000000-0000-0000-0000-00000000000a' and level = 'delete' $$, 'Annulation de la suppression');
select is(pg_temp.page() ->> 'state', 'suspended', 'La suspension, elle, reste en vigueur');
select lives_ok($$ select public.revert_moderation(id, 'Situation réglée') from public.moderation_actions where organization_id = '0a000000-0000-0000-0000-00000000000a' and level = 'suspend' $$, 'Annulation de la suspension');
select is(pg_temp.page() ->> 'state', 'full', 'La page complète est de retour');

-- ------------------------------------------------------------------- badge
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$ select public.request_verification('0a000000-0000-0000-0000-00000000000a', 'BF-OUA-2026-1', null, 'org/0a000000-0000-0000-0000-00000000000a/x.pdf') $$,
  '42501', null, 'Pas de demande pour une autre entreprise');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$ select public.request_verification('0a000000-0000-0000-0000-00000000000a', 'BF-OUA-2026-1', null, 'org/0b000000-0000-0000-0000-00000000000b/x.pdf') $$,
  '23514', null, 'Le document doit être celui de l''entreprise');
select lives_ok($$ select public.request_verification('0a000000-0000-0000-0000-00000000000a', 'BF-OUA-2026-1', null, 'org/0a000000-0000-0000-0000-00000000000a/x.pdf') $$, 'Demande de badge');
select throws_ok($$ update public.organizations set verification_status = 'verified' where id = '0a000000-0000-0000-0000-00000000000a' $$, '42501', null, 'Un client ne s''accorde pas le badge');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000003');
select lives_ok($$ select public.review_verification(id, true) from public.verification_requests where organization_id = '0a000000-0000-0000-0000-00000000000a' $$, 'Le modérateur accepte');
select is(pg_temp.page() #> '{org,verified}', 'true'::jsonb, 'Le badge s''affiche');
select ok(not (pg_temp.page()::text ~ 'BF-OUA'), 'Le numéro RCCM n''est jamais public');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001', 'aal1');
update public.organizations set name = 'Autre Nom' where id = '0a000000-0000-0000-0000-00000000000a';
reset role;
select is((select match from public.content_flags where organization_id = '0a000000-0000-0000-0000-00000000000a' and reason = 'verified_name_changed'), 'Entreprise A → Autre Nom', 'Changer de nom avec le badge alerte l''équipe');

select is((select count(*) from public.audit_log where organization_id = '0a000000-0000-0000-0000-00000000000a' and actor_kind = 'staff' and action like 'moderation.%')::int, 15, 'Chaque mesure et chaque annulation sont au journal');
select is((select count(distinct recipient) from public.notification_outbox where subject is not null and organization_id::text ~ '^0[ab]000000-')::int, 1, 'Seule l''entreprise concernée est prévenue par e-mail');

select * from finish();
rollback;

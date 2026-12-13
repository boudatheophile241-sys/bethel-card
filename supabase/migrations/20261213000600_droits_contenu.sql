-- =============================================================================
-- Bethel Card — Droits des tables de contenu, indépendants des droits par défaut
--
-- 20261213000100 ajoutait les droits voulus sans retirer ceux que Postgres donne
-- par défaut aux nouvelles tables. Le projet hébergé ne donne pas d'écriture par
-- défaut ; une installation Supabase neuve (CLI, futur projet de production)
-- donne tout à anon et authenticated. Résultat sur une installation neuve : un
-- client connecté pouvait supprimer réellement un service ou modifier une
-- colonne protégée (published_at). Détecté par la CI (tests 007 et 008).
--
-- On retire tout, puis on redonne exactement les droits prévus.
-- =============================================================================

revoke all on
  public.media, public.departments, public.member_profiles, public.services,
  public.products, public.projects, public.project_media
from anon, authenticated;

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

-- Les prochaines tables ne reçoivent plus rien par défaut : chaque migration
-- déclare ses droits.
alter default privileges for role postgres in schema public revoke all on tables from authenticated;

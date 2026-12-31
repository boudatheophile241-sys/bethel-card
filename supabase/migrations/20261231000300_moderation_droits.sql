-- Droits explicites du serveur sur les tables de l'étape 6b (ADR 0011) : les
-- projets hébergés n'accordent rien par défaut.
grant select, insert, update, delete
  on public.reports, public.moderation_terms, public.content_flags, public.moderation_actions, public.verification_requests
  to service_role;

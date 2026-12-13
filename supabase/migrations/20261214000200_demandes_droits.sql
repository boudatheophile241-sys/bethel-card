-- Étape 5a : droits explicites du serveur sur les tables des demandes (les
-- projets hébergés n'en accordent plus par défaut, voir 20261212000400).
-- rate_limits reste illisible pour les utilisateurs, comme email_verifications.
grant select, insert, update, delete on public.leads, public.lead_notes, public.lead_events, public.rate_limits to service_role;

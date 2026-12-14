-- Étape 5b : tâche planifiée horaire (décision du fondateur du 2026-12-14 :
-- pg_cron de Supabase, toutes les heures).
--   1. relance des demandes sans réponse depuis 24 h (Business et plus) ;
--   2. effacement des demandes en fin de conservation ;
--   3. appel de l'application pour envoyer les e-mails en attente.
-- L'appel (3) n'a lieu que si les deux secrets existent dans Vault :
--   bethel_app_url     : adresse du site, ex. https://bethelcard.com
--   bethel_cron_secret : même valeur que CRON_SECRET côté Vercel.

create function private.run_hourly_jobs()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reminders integer := private.queue_lead_reminders();
  v_anonymized integer := private.anonymize_expired_leads();
  v_url text;
  v_secret text;
  v_called boolean := false;
begin
  if to_regclass('vault.decrypted_secrets') is not null and to_regnamespace('net') is not null then
    execute $q$select max(decrypted_secret) filter (where name = 'bethel_app_url'),
                      max(decrypted_secret) filter (where name = 'bethel_cron_secret')
               from vault.decrypted_secrets where name in ('bethel_app_url', 'bethel_cron_secret')$q$
      into v_url, v_secret;
    if v_url like 'https://%' and length(v_secret) >= 32 then
      execute $q$select net.http_post(url := $1, headers := $2, body := '{}'::jsonb, timeout_milliseconds := 30000)$q$
        using rtrim(v_url, '/') || '/api/taches/notifications',
              jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json');
      v_called := true;
    end if;
  end if;
  return jsonb_build_object('reminders', v_reminders, 'anonymized', v_anonymized, 'delivery_called', v_called);
end;
$$;

revoke all on function private.run_hourly_jobs() from public;

-- pg_cron et pg_net n'existent que sur Supabase (pas dans la base de test
-- locale) : installation et planification seulement s'ils sont disponibles.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('bethel-taches-horaires', '5 * * * *', 'select private.run_hourly_jobs()');
  end if;
end;
$$;

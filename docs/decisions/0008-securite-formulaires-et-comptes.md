# ADR 0008 — Captcha, limitation de débit, double authentification

- Date : 2026-12-12
- Statut : Acceptée
- Questions de phase 0 : Q 17, Q 21

## Contexte
Les formulaires publics (demande de devis, signalement, inscription) doivent être protégés par un captcha et une limitation de débit, sans traceur tiers. La maquette Paramètres proposait une double authentification par code WhatsApp, qui dépend de l'API WhatsApp Business (ADR 0001).

## Décision
- **Captcha :** Cloudflare Turnstile (mode invisible, sans cookie publicitaire), mentionné dans la politique de confidentialité.
- **Limitation de débit :** table Postgres `rate_limits`, clé = hachage de l'IP et de la route (jamais l'IP en clair), purge horaire. Pas de service externe au lancement.
- **Double authentification :** TOTP (application d'authentification, fourni par Supabase Auth), **facultatif pour les clients**, **obligatoire pour le staff** et pour toute la console. Alerte de nouvelle connexion par e-mail.

## Conséquences
- Turnstile est un service tiers appelé par le navigateur sur les pages qui contiennent un formulaire : à déclarer, et à charger seulement sur ces pages.
- La limitation de débit en base ajoute des écritures à chaque requête protégée : à surveiller. On pourra passer à un service géré si le trafic l'exige.
- La double authentification par WhatsApp pourra être ajoutée quand le canal WhatsApp existera.

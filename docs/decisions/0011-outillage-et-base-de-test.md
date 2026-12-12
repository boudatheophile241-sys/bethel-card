# ADR 0011 — Outillage et base de données de test

- Date : 2026-12-12
- Statut : Acceptée
- Étape : Phase 1, étape 1 (socle)

## Contexte
Le poste de développement n'a pas Docker. Supabase en local (`supabase start`) en dépend. Le fondateur a choisi un **projet Supabase « dev » hébergé** plutôt que d'installer Docker.

## Décision
- **Gestionnaire de paquets :** npm (déjà présent). La CLI Supabase est une dépendance de développement (`npx supabase`), pour que tout le monde ait la même version.
- **Tests de base de données :** pgTAP, dans `supabase/tests/`. Chaque fichier s'exécute dans une transaction annulée à la fin : aucune donnée de test ne reste.
- **Trois façons de lancer ces tests :**
  1. `npm run test:db` : vérification rapide sur le poste, sans Docker, avec PGlite (Postgres embarqué) et une imitation minimale de Supabase (rôles, `auth.uid()`, `auth.jwt()`). Elle ne fait **pas** foi.
  2. `npm run test:db:remote` : les mêmes tests sur le projet « dev » hébergé, relié par `supabase link`.
  3. L'intégration continue (GitHub Actions) : un vrai Supabase local dans Docker, à chaque envoi. **C'est la référence.**
- **Tests applicatifs :** Vitest pour les règles pures (adresses, schémas Zod). Playwright arrivera à l'étape 2, avec les pages publiques.
- **Données de référence** (pays, offres, droits, adresses réservées) : dans une **migration**, pas dans `seed.sql`, qui ne s'exécute qu'en local.
- **Fonctions appelées par le serveur avec la clé secrète :** dans le schéma `public` (seul schéma exposé par l'API), avec le droit d'exécution réservé à `service_role`.

## Conséquences
- L'imitation de Supabase dans PGlite peut s'écarter du vrai Supabase (droits par défaut, schéma `auth`). Un test vert en local mais rouge en CI signale cet écart : la CI l'emporte.
- Le projet « dev » hébergé est partagé : ne jamais y mettre de vraies données clients. La production aura son propre projet.
- Un test vérifie automatiquement que **toute** table du schéma `public` a la RLS activée : une table oubliée fait échouer la CI.

## Complément du 2026-12-12 (premier envoi sur le projet « dev »)
- **Droits explicites.** Les projets hébergés récents n'accordent plus SELECT / INSERT / UPDATE / DELETE par défaut aux rôles de l'API ; le Supabase local de la CI, si. Les premières migrations comptaient sur ces droits : sur le projet « dev », un utilisateur connecté ne pouvait même pas lire son organisation. Correction : migration `20261212000400_droits_explicites.sql`. Règle : **chaque nouvelle table déclare ses droits**, et le test `001_rls_couverture` le vérifie. L'imitation locale (PGlite) n'accorde plus aucun droit par défaut, comme l'hébergé.
- **Tests sur le projet hébergé sans Docker.** `supabase test db --remote` exige Docker. `npm run test:db:remote` passe donc par `supabase db query` : la transaction de chaque test n'est jamais validée et Postgres l'annule à la fermeture de la connexion. Aucune donnée de test ne reste, ce qui a été vérifié après le premier passage.
- **Analyse de sécurité Supabase** (`db advisors`) : un seul avertissement, accepté. `create_organization` (SECURITY DEFINER) est exécutable par un utilisateur connecté, parce que c'est le seul moyen prévu de créer une organisation, et la fonction vérifie elle-même l'identité et la limite de 5 organisations.

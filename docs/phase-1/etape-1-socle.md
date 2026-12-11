# Phase 1 — Étape 1 : le socle

> Annonce de l'étape, conforme à la méthode de CLAUDE.md (§ 7). Rien n'est codé tant que les dépendances marquées « à fournir » ne sont pas réglées.

## Objectif

Poser les fondations sur lesquelles toutes les étapes suivantes s'appuient :
- le projet Next.js ;
- les environnements ;
- l'authentification ;
- les organisations, les membres et les rôles ;
- la sécurité au niveau des lignes (RLS).

**Critère de sortie (CLAUDE.md) :** les tests d'isolation entre entreprises passent au vert.

Ce que l'étape **ne contient pas** :
- la page publique (étape 2) ;
- les supports (étape 3) ;
- le Studio (étape 4) ;
- les demandes (étape 5) ;
- la console (étape 6).

Les tables de ces étapes seront créées avec elles, chacune avec ses propres tests d'isolation.

## Contenu

| # | Livrable | Détail |
|---|---|---|
| 1 | Projet Next.js | App Router, TypeScript strict, Tailwind CSS, ESLint, Prettier ; polices Poppins et Inter auto-hébergées ; couleurs de l'identité visuelle en tokens Tailwind |
| 2 | Supabase local | `supabase/` (configuration, migrations, données de test), lancé avec la CLI Supabase par `npx` |
| 3 | Migrations du socle | voir ci-dessous |
| 4 | Authentification | inscription, connexion, déconnexion, confirmation de l'e-mail, mot de passe oublié (Supabase Auth, cookies côté serveur avec `@supabase/ssr`) |
| 5 | Création d'organisation | action serveur validée par Zod : organisation + membre `owner` + abonnement d'essai (14 jours Business), en une seule transaction ; contrôle du slug et des slugs réservés |
| 6 | Garde-fous serveur | aides `requireUser()`, `requireOrgRole()`, `requireStaff()` ; client Supabase « service » isolé dans un module `server-only` |
| 7 | Journal d'audit | écriture des actions sensibles du socle (création d'organisation, changement de rôle) |
| 8 | Tests | voir ci-dessous |
| 9 | Intégration continue | GitHub Actions : vérification des types, lint, tests unitaires, tests de base de données sur un Supabase local |

### Tables créées à cette étape

`countries`, `reserved_slugs`, `user_accounts`, `organizations`, `organization_members`, `staff_members`, `plans`, `plan_entitlements`, `entitlement_overrides`, `subscriptions`, `audit_log`.

Fonctions du schéma `private` :
- `is_org_member` ;
- `has_org_role` ;
- `is_staff` ;
- `entitlement` (offre, statut d'abonnement, délai de grâce, dérogations).

Les autres fonctions viendront avec leurs tables.

## Fichiers prévus

```
package.json, tsconfig.json, next.config.ts, tailwind / postcss, eslint, .env.example
src/app/(public)/page.tsx                 page d'accueil provisoire, clairement marquée comme telle
src/app/(auth)/connexion, inscription, verifier-email, mot-de-passe-oublie, reinitialiser-mot-de-passe
src/app/auth/callback/route.ts
src/app/bienvenue/page.tsx                création de l'organisation (étape 1 de l'inscription guidée seulement)
src/app/espace/layout.tsx, page.tsx       espace client minimal (garde d'accès, organisation courante)
src/lib/supabase/{server,browser,service}.ts
src/lib/auth/guards.ts
src/lib/validation/*.ts                   schémas Zod partagés
src/lib/entitlements.ts
src/middleware.ts                         rafraîchissement de session
supabase/config.toml
supabase/migrations/0001_socle.sql …
supabase/seed.sql                         offres et droits, pays, slugs réservés, comptes de test locaux
supabase/tests/*.sql                      tests pgTAP (RLS et règles métier)
tests/unit/*.test.ts                      Vitest (validation, slugs, droits)
.github/workflows/ci.yml
docs/decisions/0011-… (outillage et tests)
```

## Décisions prises à cette étape

Elles seront consignées en ADR.

| Sujet | Choix | Raison |
|---|---|---|
| Gestionnaire de paquets | **npm** | déjà installé ; pnpm n'apporte rien de décisif ici |
| Tests de base de données | **pgTAP** via `supabase test db` | outil standard Supabase ; teste la RLS directement dans Postgres, en se faisant passer pour chaque rôle |
| Tests unitaires | **Vitest** | rapide, compatible TypeScript |
| Tests de bout en bout | Playwright, **à partir de l'étape 2** | pas utile tant qu'il n'y a pas de parcours public |
| Base locale | Supabase local (Docker) | migrations testées avant tout envoi en ligne ; aucune donnée réelle en local |
| Clés | `.env.local` (jamais commité), `.env.example` commité ; clé de service uniquement côté serveur | |
| Version de Node | 24 (celle du poste), fixée dans `package.json` et dans l'intégration continue | |

## Dépendances

| Dépendance | État | Qui |
|---|---|---|
| Node 24, npm | installés | — |
| CLI Vercel | installée | — |
| CLI Supabase | utilisée par `npx supabase`, rien à installer | — |
| **Docker Desktop** (nécessaire au Supabase local et aux tests RLS) | **absent** | **à fournir : installation par toi** (voir ci-dessous) |
| **Projet Supabase « dev »** (en ligne) | à créer | **toi** : compte Supabase, région Europe (Francfort ou Paris, la plus proche du Burkina avec un bon réseau) |
| Projet Supabase « prod » | plus tard (avant le pilote) | toi |
| Projet Vercel relié à GitHub | plus tard (étape 2, première page publique) | toi |
| Fournisseur d'e-mail (Resend) | en local, les e-mails sont capturés par Supabase (Inbucket) ; compte Resend avant la mise en ligne | toi, plus tard |
| Domaine `bethelcard.com` | à vérifier : est-il déjà acheté ? | toi |

### Docker Desktop : pourquoi et comment

Le Supabase local fait tourner Postgres, Auth et Storage dans des conteneurs Docker. Sans lui, les tests RLS doivent tourner contre le projet « dev » en ligne : c'est plus lent, et ce projet se pollue de données de test.

Installation, à faire par toi parce qu'elle demande des droits administrateur et un redémarrage :
1. Télécharger Docker Desktop pour Windows depuis le site officiel de Docker.
2. L'installer avec l'option WSL 2, puis redémarrer.
3. Le lancer une fois et attendre qu'il indique « Engine running ».

Docker Desktop demande environ 4 Go de mémoire vive pendant les tests. Si ton ordinateur ne le supporte pas, il y a une autre possibilité : les tests tournent contre le projet « dev » en ligne et dans GitHub Actions.

## Tests prévus (critère de sortie)

Tests pgTAP, chacun exécuté en se faisant passer pour `anon`, pour un membre de A, pour un membre de B et pour un staff :
1. **Couverture :** chaque table du schéma `public` a la RLS activée (test générique, qui échouera automatiquement si une table future l'oublie).
2. **Isolation :** un membre de A ne lit, ne modifie, n'insère ni ne supprime aucune ligne de B, sur chaque table du socle.
3. **Anonyme :** `anon` ne lit aucune table métier.
4. **Rôles :** un `admin` ne peut ni changer le statut, ni la vérification, ni l'abonnement de son organisation ; seul l'`owner` gère les membres ; on ne peut pas retirer le dernier `owner`.
5. **Staff :** aucune auto-promotion possible ; un staff lit les organisations mais ne les modifie que par action serveur.
6. **Audit :** `audit_log` refuse UPDATE et DELETE, y compris pour le service.
7. **Droits :** `entitlement()` renvoie les bons droits pour l'essai, une offre active, le délai de grâce de 7 jours, l'expiration (version minimale) et une dérogation.

Tests Vitest :
- validation des slugs (format, réservés) ;
- schémas Zod ;
- calcul des dates d'essai et de grâce.

## Résultat attendu

- `npm run dev` lance l'application en local.
- On peut créer un compte, confirmer son e-mail (capturé en local), créer son organisation et arriver dans un espace client minimal.
- `npm test` et `npx supabase test db` passent au vert, en local et dans GitHub Actions.

**Ce qui n'est pas fonctionnel à la fin de l'étape :**
- la page d'accueil et l'espace client sont des coquilles, signalées comme telles ;
- aucune page publique d'entreprise ;
- aucun envoi d'e-mail réel.

## Risques

| Risque | Parade |
|---|---|
| Docker trop lourd pour le poste | tests contre le projet « dev » en ligne et dans l'intégration continue |
| Une politique RLS oubliée sur une table future | test générique de couverture, bloquant dans l'intégration continue |
| Fuite de la clé de service vers le navigateur | module `server-only`, variable sans préfixe `NEXT_PUBLIC_`, vérification dans l'intégration continue |
| Dépôt public : secrets commités par erreur | `.gitignore` strict, `.env.example` sans valeur, analyse des secrets activée sur GitHub |
| Slugs d'entreprise en conflit avec les routes | liste réservée en base + test |
| Évolutions rapides de Next.js et de Supabase | versions figées dans `package-lock.json`, mises à jour volontaires |

## Branche

Le travail se fait sur la branche `etape-1-socle`. Une pull request vers `main` sera ouverte quand le critère de sortie sera atteint.

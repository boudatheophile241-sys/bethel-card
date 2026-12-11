# Plan des pages et des routes — Bethel Card (phase 0)

> Next.js App Router. Les noms de dossiers sont indicatifs. Les points marqués **[Q n]** renvoient au registre des décisions `questions.md` (décision détaillée dans `docs/decisions/`).
> Légende : **MVP** = phase 1 ; **P2** = phase 2 (prévue, pas construite : ni route, ni lien, ni menu tant qu’elle n’est pas construite) ; *maquette* = écran de référence correspondant.

## 1. Organisation générale

| Espace | Préfixe | Accès | Rendu |
|---|---|---|---|
| Site public (vitrine) | `/`, `/tarifs`… | tout le monde | statique, mis en cache |
| Authentification | `/connexion`, `/inscription`… | non connecté | dynamique |
| Pages d'entreprise | `/{entreprise}`, `/{entreprise}/{membre}` | tout le monde | rendu serveur, cache par tag `org:{id}`, revalidé à la publication |
| Supports | `/c/{code}`, `/activer/{code}` | tout le monde | gestionnaire de route (redirection) + page d'activation |
| Espace client | `/espace/…` | membre d'une organisation | dynamique, jamais mis en cache public |
| Console d'administration | `/admin/…` | équipe Bethel Digital | dynamique |
| Points d'accès techniques | `/api/…` | selon la route | gestionnaires de route |

Choix retenu : pages publiques et espace client sur `bethelcard.com` (espace client sous `/espace`), console sur `admin.bethelcard.com` (cookies séparés). Les routes de console sont écrites ici sous `/admin` : le préfixe `/admin` disparaît simplement sur le sous-domaine. Double authentification (TOTP) obligatoire pour toute la console. **[Q 24]**

Conséquence : les adresses d'entreprise `/{entreprise}` partagent la racine avec les routes de l'application. Les segments de premier niveau sont donc **réservés** (§ 7), et les routes statiques de Next.js passent avant le segment dynamique `[org]`.

## 2. Site public

| Route | Page | Statut | Maquette |
|---|---|---|---|
| `/` | Accueil : promesse, circuit scan → demande → rapport, offres, secteurs | MVP | Landing |
| `/fonctionnalites` | Détail du produit (page entreprise, supports, demandes, statistiques) | MVP | Landing |
| `/entreprises` | Exemples de pages clientes, uniquement avec leur accord explicite (`showcase_opt_in`, désactivé par défaut) | MVP **[Q 26]** | Showcase |
| `/tarifs` | Offres, comparatif, FAQ, bascule mensuel / annuel | MVP | Tarifs |
| `/supports` | Présentation des supports (carte, kakemono, chevalet, badge…) sans commande en ligne | MVP | — |
| `/boutique` | Catalogue et commande de supports | P2 | Boutique |
| `/contact` | Contact Bethel Digital, demande de « formule fait pour vous » | MVP | — |
| `/mentions-legales`, `/confidentialite`, `/cgu`, `/cgv` | Pages légales (dont mention de la déclaration CIL) | MVP | — |
| `/aide` | Questions fréquentes | MVP (simple) | — |

## 3. Authentification et inscription

| Route | Page | Statut | Maquette |
|---|---|---|---|
| `/connexion` | E-mail + mot de passe (lien magique en option) | MVP | Connexion |
| `/inscription` | Création du compte | MVP | Inscription |
| `/verifier-email` | « Consultez votre boîte » + renvoi du lien | MVP | Messages (e-mail) |
| `/auth/callback` | Retour Supabase (confirmation, lien magique) — gestionnaire de route | MVP | — |
| `/mot-de-passe-oublie`, `/reinitialiser-mot-de-passe` | Récupération | MVP | — |
| `/bienvenue` | Inscription guidée : 1) entreprise, secteur, WhatsApp ; 2) logo et couleurs ; 3) modèle ; 4) page en ligne + QR | MVP | Onboarding |
| `/invitation/{token}` | Accepter une invitation dans une organisation | P2 | — |

Règle : la page est en ligne dès la fin de l'inscription guidée. La confirmation de l'adresse e-mail sert à **sécuriser le compte** et à **recevoir les demandes** : tant qu'elle n'est pas faite, le formulaire de devis est remplacé par les boutons WhatsApp et Appel, et un bandeau le rappelle dans l'espace client. Le texte de l'e-mail de bienvenue est à corriger dans ce sens (« Confirmez votre adresse pour sécuriser votre compte et recevoir les demandes de vos clients »). **[Q 25]**

## 4. Pages publiques d'entreprise

| Route | Contenu | Statut | Maquette |
|---|---|---|---|
| `/{entreprise}` | Page complète (blocs publiés), ou version minimale, ou page suspendue | MVP | Entreprise, EntrepriseDesktop, États |
| `/{entreprise}/{membre}` | Fiche collaborateur (gabarit fixe) | MVP | Entreprise (fiche) |
| `/{entreprise}/devis` | Formulaire de demande de devis (fonctionne sans JavaScript) ; `?service={id}` présélectionne le service | MVP | Entreprise (devis) |
| `/{entreprise}/devis/merci` | Confirmation + « Continuer sur WhatsApp » | MVP | Entreprise |
| `/{entreprise}/realisations` | Toutes les réalisations visibles, filtre par catégorie | MVP | Showcase |
| `/{entreprise}/realisations/{id}` | Détail d’une réalisation | MVP | — |
| `/{entreprise}/contact.vcf` | vCard de l'entreprise — gestionnaire de route | MVP | — |
| `/{entreprise}/{membre}/contact.vcf` | vCard du collaborateur | MVP | — |
| `/{entreprise}/signaler` | Formulaire de signalement (captcha) | MVP | Entreprise (« Signaler cette page ») |

Segments réservés sous `/{entreprise}/` (interdits comme slug de fiche) : `devis`, `realisations`, `signaler`, `contact.vcf`, `services`, `equipe`, `qr`, `admin`, `api`.

États de rendu de `/{entreprise}` :

| Cas | Réponse |
|---|---|
| Organisation active, abonnement valide | page complète, 200 |
| Abonnement expiré | version minimale, 200 |
| Organisation suspendue (modération) | page « temporairement indisponible », **200 + `noindex`**, message neutre **[Q 27]** |
| Organisation supprimée ou slug inconnu | 404 « Cette page n'existe pas » |
| Ancien slug après changement d'adresse | redirection **307** vers le nouveau slug pendant 90 jours, puis 404 ; un changement d'adresse par 30 jours au maximum **[Q 25]** |

En-têtes : `noindex` si l'entreprise a refusé l'indexation (Paramètres « Apparaître sur Google »). Aucun script tiers. Un seul script léger pour les mesures (`sendBeacon`).

## 5. Supports : `/c/{code}` et activation

### `/c/{code}` — gestionnaire de route (`app/c/[code]/route.ts`)

1. Normaliser le code (majuscules, sans tiret), valider le format. Code invalide → 404.
2. `resolve_support(code)` (clé de service, lecture minimale).
3. Répondre **toujours en 307** (ou 302), **jamais en 301**, avec `Cache-Control: no-store`, pour que les navigateurs et les applications de lecture QR ne mémorisent pas la destination.

| État du support | Destination |
|---|---|
| Inconnu | 404 |
| `unassigned` (non attribué) | `/activer/{code}` |
| `disabled` | `/c/{code}/inactif` : « Ce support n'est plus actif » + lien vers la page de l'entreprise (si elle est active) |
| `active` → page entreprise | `/{entreprise}?via={code}` |
| `active` → fiche | `/{entreprise}/{membre}?via={code}` (fiche désactivée → page entreprise) |
| `active` → réalisations | `/{entreprise}/realisations?via={code}` |
| `active` → devis | `/{entreprise}/devis?via={code}` |
| Organisation suspendue | page suspendue |
| Abonnement expiré | même destination, rendue en version minimale |

4. **Aucune statistique n'est enregistrée dans la redirection** (les robots et les aperçus de liens la déclenchent aussi). La page de destination enregistre la consultation à l'affichage, avec le support d'origine lu dans `via`. Le paramètre est ensuite retiré de la barre d'adresse (`history.replaceState`) pour qu'un lien partagé ne soit pas compté comme un scan.
5. Distinguer QR et NFC : la puce NFC est programmée avec `/c/{code}?n=1`, le QR avec `/c/{code}`. La redirection transmet le canal. **[Q 15]**

| Route | Page | Statut | Maquette |
|---|---|---|---|
| `/c/{code}` | Redirection | MVP | — |
| `/c/{code}/inactif` | Support désactivé | MVP | États |
| `/activer/{code}` | Activation : 1) présentation ; 2) connexion ou création de compte ; 3) choix de la destination et nom du support ; 4) confirmation « approchez la carte d'un autre téléphone » | MVP | Activation |

## 6. Espace client (`/espace`)

Toutes les routes : session obligatoire, appartenance vérifiée côté serveur dans le gabarit **et** dans chaque action serveur. Organisation courante : `user_accounts.last_active_org_id`, avec un sélecteur si l'utilisateur appartient à plusieurs organisations. **[Q 24]**

| Route | Page | Statut | Maquette |
|---|---|---|---|
| `/espace` | Tableau de bord : consultations, demandes, meilleur support, actions à faire | MVP | Dashboard, DashboardMobile |
| `/espace/studio` | Éditeur de page (blocs, thème, aperçu, publier) | MVP | Studio |
| `/espace/studio/apercu` | Aperçu plein écran du brouillon (non indexé, non mis en cache) | MVP | Studio |
| `/espace/studio/versions` | Versions publiées, restauration | MVP (B E) | — |
| `/espace/services` | Liste et fiches des services (Publié / Brouillon), responsable par service | MVP | — (dans Studio) |
| `/espace/produits` | Liste et fiches des produits (Publié / Brouillon) | MVP (B E) | — |
| `/espace/realisations` | Bethel Showcase : réalisations, photos, catégories | MVP | Showcase |
| `/espace/realisations/{id}` | Édition d'une réalisation | MVP | — |
| `/espace/equipe` | Collaborateurs (liste, organigramme), départements | MVP | Équipe |
| `/espace/equipe/{id}` | Fiche collaborateur | MVP | Équipe |
| `/espace/demandes` | Bethel Leads : liste, filtres par statut, export CSV | MVP | Leads |
| `/espace/demandes/{id}` | Détail : coordonnées, message, statut, responsable, notes, historique | MVP | Leads |
| `/espace/statistiques` | Consultations, interactions, demandes, conversions ; par support, bouton, collaborateur selon l'offre | MVP | Analytics |
| `/espace/supports` | Supports et QR codes : état, destination, activation, désactivation | MVP | Supports |
| `/espace/supports/{id}` | Détail : QR (SVG, PNG, PDF), couleur, destination, transfert, historique | MVP | Supports |
| `/espace/supports/activer` | Saisie manuelle d'un code (si on ne peut pas scanner) | MVP | Activation |
| `/espace/abonnement` | Offre actuelle, utilisation des quotas, échéance, historique, ne pas renouveler | MVP | Abonnement |
| `/espace/abonnement/payer` | Choix de l'offre et de la période, instructions de paiement, déclaration (référence, numéro, capture) | MVP | Paiement |
| `/espace/abonnement/factures/{id}` | Facture (PDF signé) | MVP | Abonnement |
| `/espace/parametres` | Profil personnel | MVP | Paramètres |
| `/espace/parametres/entreprise` | Informations, adresse de la page, RCCM, IFU, demande de badge vérifié | MVP | Paramètres |
| `/espace/parametres/securite` | Mot de passe, sessions, alerte de nouvelle connexion par e-mail, double authentification facultative (TOTP) **[Q 21]** | MVP | Paramètres |
| `/espace/parametres/notifications` | E-mail et notifications dans l'application : nouvelles demandes, relances, échéances (WhatsApp automatique : plus tard, non affiché) | MVP | Paramètres |
| `/espace/notifications` | Centre de notifications dans l'application | MVP | — |
| `/espace/parametres/confidentialite` | Mesure d'audience, indexation, numéros des collaborateurs, conservation des demandes, mode support | MVP | Paramètres |
| `/espace/parametres/donnees` | Export des données, suppression du compte | MVP | Paramètres |
| `/espace/parametres/administrateurs` | Comptes administrateurs de l'organisation | MVP (simple) | — |
| `/espace/boutique` | Commander des supports | P2 | Boutique |
| `/espace/commandes`, `/espace/commandes/{id}` | Suivi, validation de la maquette | P2 | Commandes |

Menu de la maquette (ClientNav) : Tableau de bord, Studio, Showcase, Leads, Statistiques, Supports, Équipe, Boutique, Commandes, Abonnement, Paramètres. Boutique et Commandes sont masquées en MVP.

## 7. Console d'administration (`/admin`)

Accès : `staff_members.active` + rôle. Chaque action est journalisée (`audit_log`). Bandeau permanent : « Toutes les actions sont journalisées ».

| Route | Page | Rôles | Statut | Maquette |
|---|---|---|---|---|
| `/admin` | Vue générale : inscriptions, paiements à valider, signalements ouverts, revenus | tous | MVP | AdminDashboard |
| `/admin/entreprises` | Liste, recherche, statut, offre, échéance | tous | MVP | AdminDashboard |
| `/admin/entreprises/{id}` | Fiche : offre, dérogations, supports, modération, historique (sans le contenu des demandes) | tous | MVP | — |
| `/admin/utilisateurs` | Comptes, organisations rattachées, blocage | `super_admin`, `support` | MVP | AdminNav |
| `/admin/paiements` | Paiements déclarés : valider ou refuser avec motif | `operations`, `super_admin` | MVP | AdminOps |
| `/admin/abonnements` | Abonnements, échéances, prolongation manuelle | `operations`, `super_admin` | MVP | AdminNav |
| `/admin/supports` | Lots de codes, génération, export pour impression ou programmation NFC, attribution | `operations`, `super_admin` | MVP | AdminNav |
| `/admin/supports/lots/{id}` | Détail d'un lot, fichier d'impression (QR SVG) | `operations` | MVP | — |
| `/admin/moderation` | Signalements, liens suspects, actions graduées (avertir → masquer → suspendre → supprimer), annulation | `moderator`, `super_admin` | MVP | AdminOps |
| `/admin/verifications` | Demandes de badge vérifié (RCCM) | `moderator`, `super_admin` | MVP | — |
| `/admin/support` | Demandes d'aide, sessions de mode support ouvertes | `support`, `super_admin` | MVP | AdminNav (« Support client ») |
| `/admin/statistiques` | Statistiques de la plateforme (agrégats seulement) | tous | MVP | AdminNav |
| `/admin/demandes` | Volume de demandes (agrégats uniquement, aucun contenu) | tous | MVP | AdminNav (« Prospects » renommé) |
| `/admin/offres` | Offres et droits (lecture ; modification `super_admin`) | `super_admin` | MVP | — |
| `/admin/journal` | Journal d'audit, filtres | `super_admin` | MVP | AdminOps |
| `/admin/equipe` | Équipe Bethel Digital et rôles | `super_admin` | MVP | — |
| `/admin/commandes` | Commandes de supports, maquettes, production, livraison | `operations` | P2 | AdminOps |
| `/admin/contenu` | Contenus du site public (FAQ, exemples) | `super_admin` | P2 | AdminNav |

L'entrée **« Prospects »** de la maquette AdminNav est remplacée par **« Volume de demandes »** (`/admin/demandes`) : nombres de demandes par jour, par organisation, par offre et par statut, **sans aucun contenu ni coordonnée**. **[Q 18]**

## 8. Points d'accès techniques

| Route | Méthode | Rôle | Protection |
|---|---|---|---|
| `/api/events` | POST | réception des mesures (`sendBeacon`) | filtre robots, jeton de page à usage unique, limitation de débit, pas de cookie |
| `/api/qr/{code}` | GET | QR en SVG (`?format=png|pdf` pour l'export) | membre de l'organisation ou staff |
| `/api/cron/relances` | GET | demandes sans réponse depuis 24 h → relance par e-mail et dans l'application (Business et plus) | secret Vercel Cron |
| `/api/cron/echeances` | GET | rappels J-7 et J-1, passage en grâce puis en version minimale | secret Vercel Cron |
| `/api/cron/agregats` | GET | `analytics_events` → `analytics_daily` | secret Vercel Cron |
| `/api/cron/purge` | GET | anonymisation des demandes expirées, purge des exports, suppressions de compte | secret Vercel Cron |
| `/api/cron/notifications` | GET | envoi de la file `notification_outbox` | secret Vercel Cron |
| `/api/cron/rapports` | GET | rapport mensuel WhatsApp | secret Vercel Cron (P2) |
| `/api/webhooks/paiement/{fournisseur}` | POST | agrégateur de paiement | signature | P2 |
| `/api/webhooks/whatsapp` | POST | statuts de livraison des messages WhatsApp | signature (quand l'API WhatsApp Business sera branchée) |

Les écritures de l'interface passent par des **actions serveur** (validation Zod + contrôle de permission), pas par des routes `/api` exposées.

## 9. Slugs réservés (premier niveau)

`c`, `activer`, `espace`, `admin`, `api`, `auth`, `connexion`, `inscription`, `bienvenue`, `invitation`, `verifier-email`, `mot-de-passe-oublie`, `reinitialiser-mot-de-passe`, `tarifs`, `fonctionnalites`, `entreprises`, `supports`, `boutique`, `contact`, `aide`, `mentions-legales`, `confidentialite`, `cgu`, `cgv`, `blog`, `presse`, `carrieres`, `bethel`, `bethel-digital`, `bethelcard`, `bethel-card`, `support`, `help`, `www`, `app`, `static`, `assets`, `images`, `_next`, `favicon.ico`, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, ainsi que les noms de marques et d'institutions sensibles à surveiller en modération (usurpation).

## 10. Correspondance maquettes → routes

| Maquette | Route |
|---|---|
| Landing | `/` |
| Tarifs | `/tarifs` |
| Showcase | `/entreprises`, `/{entreprise}/realisations`, `/espace/realisations` |
| Connexion, Inscription | `/connexion`, `/inscription` |
| Onboarding | `/bienvenue` |
| Entreprise, EntrepriseDesktop | `/{entreprise}`, `/{entreprise}/{membre}`, `/{entreprise}/devis` |
| États | `/{entreprise}` (minimale, suspendue), `/c/{code}/inactif`, 404 |
| Activation | `/activer/{code}` |
| Dashboard, DashboardMobile | `/espace` |
| Studio | `/espace/studio` |
| Leads | `/espace/demandes` |
| Analytics | `/espace/statistiques` |
| Supports | `/espace/supports` |
| Équipe | `/espace/equipe` |
| Abonnement, Paiement | `/espace/abonnement`, `/espace/abonnement/payer` |
| Paramètres | `/espace/parametres/*` |
| Boutique, Commandes | `/boutique`, `/espace/boutique`, `/espace/commandes` (P2) |
| Messages | modèles WhatsApp et e-mail (pas de route) |
| AdminDashboard, AdminOps | `/admin`, `/admin/paiements`, `/admin/moderation`, `/admin/journal`, `/admin/commandes` |

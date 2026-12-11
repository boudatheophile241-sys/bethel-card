# Schéma de données — Bethel Card (phase 0)

> Document de cadrage. Aucune migration n'est écrite à ce stade. Les noms de tables et de colonnes sont en anglais (convention SQL), les valeurs affichées restent en français dans l'interface.
> Les points marqués **[Q n]** renvoient au registre des décisions `questions.md` (décision détaillée dans `docs/decisions/`).

## 1. Principes

| Principe | Application |
|---|---|
| Multi-tenant | Base partagée. Chaque table métier porte `organization_id` (NOT NULL sauf exception documentée). |
| RLS partout | RLS activée sur **toutes** les tables du schéma `public`, y compris les tables de référence (lecture seule). |
| Appartenance | Les droits viennent de `organization_members`. Fonctions d'aide `SECURITY DEFINER` dans un schéma `private` non exposé par l'API. |
| Clé de service | Uniquement côté serveur, pour des opérations listées : soumission de demande publique, enregistrement d'événements, redirection `/c/{code}`, tâches planifiées, actions admin journalisées. |
| Contenu masqué, jamais supprimé | L'expiration ou la rétrogradation **ne supprime rien** : le masquage est calculé à la lecture à partir des droits (§ 9). |
| Suppression | Suppression logique (`deleted_at`) pour les contenus métier, purge physique par tâche planifiée (suppression de compte, durée de conservation des demandes). |
| Horodatage | `created_at`, `updated_at` (déclencheur) sur toutes les tables modifiables, en `timestamptz` UTC. Fuseau d'affichage : Africa/Ouagadougou. |
| Identifiants | `uuid` (v4 ou v7) partout, sauf `analytics_events` (`bigint` identité) et `supports.code` (code court lisible). |
| Montants | Entiers en unité mineure de la devise (`amount` + `currency`), jamais de `float`. Le XOF n'a pas de centimes : `10000` = 10 000 FCFA. |
| Pays et devise | `country_code` et `currency` présents dès maintenant (BF / XOF par défaut), Maroc non activé. |

### Fonctions d'aide prévues (schéma `private`)

| Fonction | Rôle |
|---|---|
| `private.is_org_member(org uuid)` | L'utilisateur courant est membre actif de l'organisation. |
| `private.has_org_role(org uuid, roles org_role[])` | Membre actif avec un des rôles donnés. |
| `private.is_staff(roles staff_role[] default null)` | L'utilisateur courant est membre actif de l'équipe Bethel Digital (avec un rôle donné si précisé). |
| `private.has_support_access(org uuid)` | Une session de « mode support » est ouverte et non expirée pour cet agent et cette organisation. |
| `private.entitlement(org uuid, key text)` | Valeur effective d'un droit (offre + statut d'abonnement + dérogations). Utilisée par le rendu public et les contrôles d'écriture. |

Les politiques ci-dessous utilisent ces abréviations :
- **membre** = `private.is_org_member(organization_id)`
- **gestionnaire** = `private.has_org_role(organization_id, '{owner,admin}')`
- **propriétaire** = `private.has_org_role(organization_id, '{owner}')`
- **staff** = `private.is_staff()`
- **serveur** = clé de service uniquement (aucune politique pour `anon` / `authenticated`)

## 2. Vue d'ensemble des relations

```
auth.users 1─1 user_accounts
auth.users 1─n organization_members n─1 organizations
auth.users 1─1 staff_members (équipe Bethel Digital)

organizations 1─n departments
organizations 1─n member_profiles (fiches) ──0..1 auth.users (phase 2)
organizations 1─n pages 1─1 page_drafts
                       1─n page_versions (publiées, immuables)
organizations 1─n services ──0..1 member_profiles (responsable)
organizations 1─n projects (réalisations) 1─n project_media n─1 media
organizations 1─n media
organizations 0..1─n supports 1─n support_events
support_batches 1─n supports
organizations 1─n leads 1─n lead_notes, 1─n lead_events
leads n─0..1 services, n─0..1 member_profiles, n─0..1 supports
organizations 1─n analytics_events  →  analytics_daily
plans 1─n plan_entitlements
organizations 1─n subscriptions n─1 plans
organizations 1─n entitlement_overrides
organizations 1─n payments ──0..1 subscriptions / support_orders
payments 1─0..1 invoices
organizations 1─n support_orders 1─n support_order_items   (phase 2)
reports, moderation_actions, content_flags → organizations
support_access_sessions → organizations + staff_members
audit_log (ajout seul)
notification_outbox, data_exports, verification_requests → organizations
```

## 3. Identité, organisations et rôles

### `user_accounts`
Complément de `auth.users` (créé par déclencheur à l'inscription).

| Colonne | Type | Note |
|---|---|---|
| `id` | uuid PK | = `auth.users.id` |
| `first_name`, `last_name` | text | |
| `phone` | text | format E.164 (+226…) |
| `avatar_media_id` | uuid null | |
| `locale` | text | `fr` uniquement au lancement |
| (double authentification) | — | gérée par Supabase Auth (TOTP) : facultative pour les clients, **obligatoire pour le staff** **[Q 21]** |
| `email_confirmed_at` | — | lu depuis `auth.users` : conditionne la réception des demandes **[Q 25]** |
| `last_active_org_id` | uuid null | organisation affichée par défaut dans l'espace client |

RLS : l'utilisateur lit et modifie **sa** ligne. Staff : lecture. Pas d'insertion directe (déclencheur).

### `organizations`

| Colonne | Type | Note |
|---|---|---|
| `id` | uuid PK | |
| `slug` | citext UNIQUE | `bethelcard.com/{slug}` ; contrôlé contre `reserved_slugs` ; `^[a-z0-9](-?[a-z0-9])*$`, 3–40 caractères |
| `name` | text | |
| `kind` | enum `org_kind` | `company`, `individual` (indépendant = organisation d'une personne) |
| `sector` | text | forage, solaire, BTP, hôtellerie, santé, commerce, cabinet… |
| `country_code` | char(2) | FK `countries`, `BF` |
| `currency` | char(3) | `XOF` |
| `tagline`, `description` | text | reprises par l'en-tête de la page |
| `logo_media_id`, `cover_media_id` | uuid null | |
| `whatsapp`, `phone`, `email`, `website_url` | text | contrôles de format (Zod + CHECK) |
| `address`, `city` | text | |
| `opening_hours` | jsonb | structure validée (jours, plages) |
| `status` | enum `org_status` | `active`, `suspended`, `deleted` |
| `verification_status` | enum | `none`, `pending`, `verified`, `rejected` |
| `rccm`, `ifu` | text null | |
| `verified_at`, `verified_by` | | |
| `settings` | jsonb | préférences non interrogées : `show_member_phones`, `indexable`, `anonymous_analytics`, notifications |
| `showcase_opt_in` | bool | accord pour figurer dans la vitrine publique `/entreprises`, faux par défaut **[Q 26]** |
| `lead_retention_months` | int | 6, 12 ou 24 (défaut 12) |
| `slug_changed_at` | timestamptz null | anti-abus sur le changement d'adresse **[Q 25]** |
| `deleted_at` | timestamptz null | |

RLS :
- SELECT : **membre** ; **staff**.
- UPDATE : **gestionnaire**, sauf colonnes protégées (`status`, `verification_status`, `verified_*`) → modifiées uniquement par action serveur staff. Mise en œuvre : privilèges de colonne (`REVOKE UPDATE (status, …)`) + politique.
- INSERT : par action serveur (création d'organisation + membre `owner` + abonnement d'essai dans une seule transaction).
- DELETE : aucune (suppression logique par action serveur).
- Lecture publique : **pas** de politique `anon`. La page publique passe par une fonction `public.get_public_page(slug)` (§ 11).

### `reserved_slugs`
`slug` citext PK, `reason`. Contient : `c`, `admin`, `espace`, `api`, `connexion`, `inscription`, `tarifs`, `boutique`, `activer`, `aide`, `cgu`, `confidentialite`, `mentions-legales`, `bethel`, `bethel-digital`, `bethelcard`, `support`, `www`, `app`, etc. (liste complète dans `routes.md`).
RLS : lecture `authenticated` (vérification de disponibilité) ; écriture **serveur** (staff).

### `organization_members`

| Colonne | Type | Note |
|---|---|---|
| `id` | uuid PK | |
| `organization_id` | uuid FK | |
| `user_id` | uuid FK `auth.users` | |
| `role` | enum `org_role` | `owner`, `admin` en MVP ; `editor`, `member` réservés à la phase 2 |
| `status` | enum | `active`, `disabled` |
| `profile_id` | uuid null | lien vers sa fiche (phase 2) |
| UNIQUE | (`organization_id`, `user_id`) | |

Règle : exactement un `owner` actif par organisation (index unique partiel + contrôle serveur au transfert de propriété).
RLS : SELECT **membre** ; INSERT/UPDATE/DELETE **propriétaire** via action serveur (empêcher de se retirer soi-même si on est le seul `owner`). **staff** : lecture.

### `organization_invitations` *(phase 2, table créée vide en MVP ou plus tard)*
`organization_id`, `email`, `role`, `token_hash`, `expires_at`, `accepted_at`, `invited_by`.
RLS : **gestionnaire** ; acceptation par action serveur.

### `staff_members`
Équipe Bethel Digital.

| Colonne | Type | Note |
|---|---|---|
| `user_id` | uuid PK | |
| `role` | enum `staff_role` | `super_admin`, `operations` (paiements, supports), `moderator`, `support` |
| `active` | bool | |

RLS : SELECT **staff** ; écriture `super_admin` via action serveur. Aucune auto-promotion possible (pas de politique INSERT/UPDATE pour `authenticated`).

### `countries`
`code` PK, `name`, `currency`, `phone_prefix`, `active`. Lignes : BF (actif), MA (inactif).
RLS : lecture pour tous ; écriture **serveur**.

## 4. Équipe : départements et fiches

### `departments`
`id`, `organization_id`, `name` (Direction, Commercial, Technique, Service client…), `position`.
RLS : SELECT **membre** ; écriture **gestionnaire**.

### `member_profiles` (fiches collaborateurs)
En MVP, une fiche est gérée par l'administrateur de l'organisation et n'a pas de compte. Le modèle est prêt pour la phase 2 (`user_id`).

| Colonne | Type | Note |
|---|---|---|
| `id` | uuid PK | |
| `organization_id` | uuid FK | |
| `slug` | citext | UNIQUE (`organization_id`, `slug`) ; `bethelcard.com/{org}/{slug}` ; exclut les segments réservés de page (`devis`, `realisations`, `vcard`…) |
| `user_id` | uuid null | phase 2 : collaborateur qui gère sa fiche |
| `department_id` | uuid null | |
| `first_name`, `last_name`, `job_title` | text | |
| `photo_media_id` | uuid null | |
| `phone`, `whatsapp`, `email` | text null | affichage du téléphone soumis à `settings.show_member_phones` |
| `bio` | text null | texte brut, longueur bornée |
| `publication_status` | enum `publication_status` | `draft`, `published` : seule une fiche publiée apparaît sur la page **[Q 13]** |
| `has_own_page` | bool | dispose de `/{org}/{slug}` |
| `receives_leads` | bool | peut être responsable de demandes (Business et plus) |
| `status` | enum | `active`, `disabled` (départ de l'entreprise) |
| `keep_visible` | bool | choisi par le client pour rester visible quand le quota est dépassé **[Q 5]** |
| `position` | int | ordre dans l'équipe |
| `deleted_at` | | |

RLS : SELECT **membre** ; écriture **gestionnaire** (phase 2 : + le collaborateur lui-même sur sa fiche, colonnes limitées). Quota (`max_profiles` : 1 / 5 / illimité) vérifié côté serveur à la publication et à la réactivation.

### Règle commune de visibilité (fiches, services, réalisations, produits)
Un élément est rendu publiquement si et seulement si : `publication_status = published`, non supprimé, non masqué par la modération, et dans le quota de l'offre. Au-delà du quota, on garde les éléments marqués `keep_visible`, puis **les plus récents** (`published_at` décroissant). Les autres sont masqués, jamais supprimés. Chaque table porte donc `publication_status`, `published_at` et `keep_visible`.
Modifier un élément déjà publié prend effet immédiatement. Pour le retravailler sans qu'il soit visible, on le repasse en brouillon.

## 5. Pages et Studio

### `pages`
Une page par organisation en MVP (la page entreprise). Le modèle autorise une page par fiche plus tard.

| Colonne | Type | Note |
|---|---|---|
| `id` | uuid PK | |
| `organization_id` | uuid FK | |
| `kind` | enum | `organization` (MVP), `profile` (si les fiches reçoivent un jour une page Studio) **[Q 12]** |
| `profile_id` | uuid null | |
| `published_version_id` | uuid null | FK `page_versions` |
| `published_at` | timestamptz null | |
| UNIQUE | (`organization_id`) WHERE `kind = 'organization'` | |

### `page_drafts`
Brouillon unique, modifiable, enregistrement automatique.

| Colonne | Type | Note |
|---|---|---|
| `page_id` | uuid PK | |
| `organization_id` | uuid | |
| `schema_version` | int | version du schéma de blocs (`studio-v1.md`) |
| `theme` | jsonb | tokens de thème (validés Zod) |
| `blocks` | jsonb | liste ordonnée des blocs (type, id, visibilité, réglages, contenu léger) |
| `revision` | int | verrou optimiste (deux onglets ouverts) |
| `updated_by`, `updated_at` | | |

### `page_versions`
Instantanés publiés, **immuables**.

| Colonne | Type | Note |
|---|---|---|
| `id` | uuid PK | |
| `page_id`, `organization_id` | uuid | |
| `version_number` | int | UNIQUE (`page_id`, `version_number`) |
| `schema_version` | int | |
| `theme`, `blocks` | jsonb | copie du brouillon validée au moment de la publication |
| `published_by`, `published_at` | | |

Publication = action serveur : validation Zod complète → contrôle des liens (`https`, `tel`, `mailto`, `wa.me`) → détection de liens suspects (§ 13) → insertion dans `page_versions` → mise à jour de `pages.published_version_id` → `revalidateTag('org:{id}')`.
Les blocs ne stockent **pas** le contenu tabulaire : le bloc Services référence les services (ordre et sélection), le contenu vit dans `services`. Il y a donc deux niveaux de publication **[Q 13]** :
- la **mise en page et le style** (ordre, blocs, thème) passent par « Publier » ;
- chaque **service, réalisation, produit ou fiche** a son propre statut Publié / Brouillon (règle commune, § 4).

RLS (3 tables) : SELECT **membre** ; écriture **gestionnaire** (versions : INSERT uniquement, ni UPDATE ni DELETE). **staff** : lecture (modération).

## 6. Contenus : services, réalisations, médias

### `services`

| Colonne | Type | Note |
|---|---|---|
| `id`, `organization_id` | | |
| `title`, `description` | text | |
| `icon` | text | nom d'icône dans un jeu fermé |
| `price_label` | text null | « À partir de 150 000 FCFA » ou « Sur devis » |
| `media_id` | uuid null | |
| `responsible_profile_id` | uuid null | destinataire des demandes de devis pour ce service (routage : Business et plus) |
| `publication_status`, `published_at`, `keep_visible` | | règle commune de visibilité (§ 4) |
| `position` | int | |
| `deleted_at` | | |

### `projects` (réalisations, « Bethel Showcase »)

| Colonne | Type | Note |
|---|---|---|
| `id`, `organization_id` | | |
| `title`, `description` | text | |
| `category` | text | filtre public (forage, solaire, BTP…) |
| `service_id` | uuid null | |
| `location` | text null | |
| `completed_on` | date null | |
| `cover_media_id` | uuid null | |
| `publication_status`, `published_at`, `keep_visible` | | règle commune de visibilité (§ 4) ; quota Starter : 6 réalisations |
| `position` | int | ordre d'affichage |
| `deleted_at` | | |

### `project_media`
`project_id`, `media_id`, `position`, `organization_id`.

### `media`

| Colonne | Type | Note |
|---|---|---|
| `id`, `organization_id` | | |
| `bucket`, `path` | text | Storage : `org/{organization_id}/…` |
| `kind` | enum | `image`, `document` (PDF) |
| `mime_type`, `size_bytes`, `width`, `height` | | contrôlés à l'envoi (liste blanche MIME, taille max) |
| `alt` | text | |
| `uploaded_by` | uuid | |
| `deleted_at` | | |

Storage : bucket public `public-media` (images publiées, servies optimisées), bucket privé `private-docs` (justificatifs RCCM, preuves de paiement), politiques Storage alignées sur `organization_id` présent dans le chemin. Pas de SVG fourni par l'utilisateur (risque de script).

RLS (4 tables) : SELECT **membre** ; écriture **gestionnaire** ; quotas (`max_projects`, stockage) contrôlés côté serveur. **staff** : lecture (modération).

### `products` (bloc Produits du Studio v1) **[Q 9]**
`organization_id`, `name`, `description`, `price` (int null, en FCFA), `price_label` (« Sur devis »), `media_id`, `publication_status`, `published_at`, `keep_visible`, `position`, `deleted_at`. Mêmes politiques. Pas de panier ni de paiement : le bouton d'un produit ouvre la demande de devis ou WhatsApp.

## 7. Supports (QR et NFC)

### `support_batches`
Lots de codes générés par Bethel Digital avant impression ou programmation NFC.
`id`, `label`, `support_type`, `quantity`, `created_by`, `created_at`, `notes`.
RLS : **staff** uniquement.

### `supports`

| Colonne | Type | Note |
|---|---|---|
| `id` | uuid PK | |
| `code` | text UNIQUE | 6 caractères sans caractères ambigus (pas de 0/O, 1/I/L), affiché `C3H8-W1` ; `bethelcard.com/c/{code}` |
| `batch_id` | uuid null | |
| `organization_id` | uuid **null** | null = non attribué |
| `type` | enum `support_type` | `card`, `sign` (kakemono, panneau), `stand` (chevalet), `badge`, `table`, `vehicle`, `sticker`, `digital` (QR seul, sans objet physique) **[Q 7]** |
| `has_nfc` | bool | |
| `label` | text | « Kakemono accueil », « Véhicule 01 » (= l'emplacement) |
| `status` | enum `support_status` | `unassigned`, `active`, `disabled` |
| `target_kind` | enum | `organization_page`, `profile_page`, `projects` (section réalisations), `quote_form` |
| `target_profile_id` | uuid null | si `profile_page` |
| `qr_style` | jsonb | couleur, logo central (contraste vérifié) |
| `activated_at` | timestamptz null | |
| `order_item_id` | uuid null | phase 2 |
| `keep_visible` | bool | choix du client quand le quota est dépassé |

Quota **[Q 7]** : chaque code compte, qu'il soit physique ou purement numérique (Starter 2, Business 5, Enterprise illimité). Au-delà du quota (rétrogradation), un support continue de rediriger vers la page entreprise, mais il n'est plus modifiable.
L'état « transféré » de CLAUDE.md n'est pas un statut durable : c'est un **événement** conservé dans l'historique **[Q 8]**. Il couvre le transfert à un autre collaborateur de la même organisation (Enterprise) et le changement d'organisation (Bethel Digital uniquement). La libération d'un support (retour à `unassigned`) est réservée à Bethel Digital.

RLS :
- SELECT : **membre** de l'organisation attributaire ; **staff**.
- UPDATE : **gestionnaire** pour `label`, `target_*`, `qr_style`, `status` (`active` ↔ `disabled`), via action serveur qui écrit l'événement d'historique.
- Attribution (`unassigned` → organisation) : action serveur d'activation (l'utilisateur prouve qu'il possède le code en le scannant), ou action staff.
- INSERT / DELETE : **staff** via action serveur (génération de lots). Un support n'est jamais supprimé.
- Résolution de `/c/{code}` : **serveur** (lecture minimale, pas de politique `anon`).

### `support_events` (historique, ajout seul)
`id`, `support_id`, `organization_id` (null si non attribué), `event` (`created`, `assigned`, `activated`, `retargeted`, `renamed`, `disabled`, `enabled`, `transferred_org`, `released`), `from_value` jsonb, `to_value` jsonb, `actor_user_id`, `actor_kind` (`user`, `staff`, `system`), `created_at`.
RLS : SELECT **membre** (organisation courante, uniquement ses propres événements) ; **staff** ; INSERT **serveur**. Ni UPDATE ni DELETE.

## 8. Demandes (leads)

### `leads`

| Colonne | Type | Note |
|---|---|---|
| `id`, `organization_id` | | |
| `service_id` | uuid null | service choisi dans le formulaire |
| `assigned_profile_id` | uuid null | responsable (déduit du service, modifiable) |
| `source_support_id` | uuid null | support d'origine (si arrivée par `/c/{code}`) |
| `source_kind` | enum | `support`, `page_direct`, `shared_link`, `profile_page` |
| `profile_id` | uuid null | fiche consultée au moment de la demande |
| `name` | text | |
| `whatsapp` | text | E.164 |
| `email` | text null | |
| `locality` | text null | |
| `message` | text | texte brut, longueur bornée |
| `status` | enum `lead_status` | `new`, `to_contact`, `in_progress`, `converted`, `lost`, `archived` (couleurs : CLAUDE.md § 5) |
| `consent_at` | timestamptz | case de consentement à la transmission |
| `first_response_at` | timestamptz null | passage hors de `new` ou clic « Répondre » |
| `reminder_sent_at` | timestamptz null | relance 24 h envoyée (Business et plus ; e-mail et notification dans l'application en MVP) |
| `converted_at` | timestamptz null | |
| `purge_after` | timestamptz | `created_at + lead_retention_months` ; les coordonnées sont effacées après (ligne anonymisée conservée pour les statistiques) |
| `anonymized_at` | timestamptz null | |

### `lead_notes`
`id`, `lead_id`, `organization_id`, `author_user_id`, `body`, `created_at`.

### `lead_events` (ajout seul)
`lead_id`, `organization_id`, `event` (`received`, `notified`, `status_changed`, `assigned`, `reminder_sent`, `exported`), `data` jsonb, `actor_user_id`, `created_at`.

Selon l'offre **[Q 3]** :
- **Starter** : formulaire simple, notification par e-mail et dans l'application, lien WhatsApp. Pas de statuts, pas de notes, pas de routage. La ligne garde `status = new` et l'interface affiche une liste simple.
- **Business et plus** : statuts, notes, historique, routage au responsable du service, relance 24 h.
- Aucune demande n'est acceptée tant que l'adresse e-mail du propriétaire n'est pas confirmée : le formulaire est remplacé par les boutons WhatsApp et Appel **[Q 25]**.

RLS (3 tables) :
- SELECT / UPDATE : **membre** (MVP : owner et admin ; phase 2 : un collaborateur ne voit que les demandes qui lui sont attribuées). Les mises à jour de statut et les notes sont refusées côté serveur si le droit `lead_inbox` n'est pas `full`.
- INSERT `leads` : **serveur** uniquement (action publique avec captcha, limitation de débit, contrôle du droit `lead_form`).
- **Staff : aucun accès**, sauf `private.has_support_access(organization_id)` (mode support ouvert et journalisé). C'est la seule exception.
- DELETE : aucune (anonymisation par tâche planifiée, suppression du compte).

## 9. Offres, droits et abonnements

### `plans`
`code` PK (`starter`, `business`, `enterprise`), `name`, `monthly_price` (3000, 10000, 20000), `annual_price` (28 800, 96 000, 192 000 = −20 %), `currency`, `country_code`, `active`, `position`.

### `plan_entitlements`
`plan_code`, `key`, `value` jsonb. Une ligne par droit (liste des clés dans `droits-par-offre.md`). Exemples : `max_profiles`, `max_supports`, `max_projects`, `studio_blocks`, `theme_level`, `lead_form`, `lead_whatsapp_relay`, `lead_routing`, `analytics_level`, `remove_branding`.

### `entitlement_overrides`
Dérogations par organisation (offre Enterprise sur devis, geste commercial).
`organization_id`, `key`, `value`, `reason`, `expires_at`, `granted_by`.

### `subscriptions`

| Colonne | Type | Note |
|---|---|---|
| `id`, `organization_id` | | |
| `plan_code` | text FK | |
| `billing_period` | enum | `monthly`, `annual`, `trial` |
| `status` | enum | `trialing` (14 jours sur Business), `active`, `past_due` (délai de grâce de **7 jours**, page complète maintenue) **[Q 4]**, `expired`, `canceled` |
| `current_period_start`, `current_period_end` | timestamptz | |
| `trial_ends_at` | timestamptz null | |
| `cancel_at_period_end` | bool | « Ne pas renouveler » |
| `renewal_reminder_sent_at` | timestamptz null | rappel à J-7 |

Un seul abonnement « courant » par organisation (index unique partiel sur les statuts non terminaux). Historique conservé.

### Calcul du droit effectif
`private.entitlement(org, key)` :
1. abonnement courant `active` ou `trialing` (ou `past_due` pendant la grâce) → droits de l'offre ;
2. sinon → **droits « version minimale »** (constante, voir `droits-par-offre.md`) ;
3. dérogations non expirées appliquées par-dessus ;
4. organisation `suspended` → rien n'est servi publiquement.

Le masquage est appliqué **à la lecture** (rendu public et espace client), jamais par suppression ni par modification des contenus. Quand un quota baisse, les éléments au-delà de la limite sont masqués. Par défaut, les plus récents restent visibles. Le client peut choisir lesquels garder (`keep_visible`) **[Q 5]**.

RLS : `plans`, `plan_entitlements` : lecture pour tous. `subscriptions`, `entitlement_overrides` : SELECT **membre** ; écriture **serveur** (validation de paiement, tâches planifiées, staff). Le client ne peut jamais modifier son offre directement.

## 10. Paiements et factures

### `payments`

| Colonne | Type | Note |
|---|---|---|
| `id`, `organization_id` | | |
| `purpose` | enum | `subscription`, `support_order` |
| `subscription_plan_code`, `billing_period` | | offre demandée |
| `order_id` | uuid null | phase 2 |
| `provider` | enum | `manual_orange_money`, `manual_moov_money`, `manual_bank_transfer` ; plus tard `aggregator_*` |
| `amount`, `currency` | int, char(3) | montant **attendu**, calculé côté serveur à partir de `plans` |
| `payer_phone` | text null | numéro déclaré par le client |
| `provider_reference` | text null | identifiant de transaction déclaré par le client |
| `proof_media_id` | uuid null | capture du reçu (bucket privé) |
| `status` | enum | `declared`, `validated`, `rejected`, `refunded` |
| `validated_by`, `validated_at` | | |
| `rejection_reason` | text null | |

Règle : aucune activation sans `status = validated` par un agent `operations` ou `super_admin`. La validation, dans une seule transaction : crée ou prolonge l'abonnement, émet la facture, écrit l'audit, met en file la notification. L'interface ne présente jamais une déclaration comme un paiement reçu (statut « En validation »).
Couche « fournisseur de paiement » : interface `PaymentProvider` côté serveur (`createIntent`, `verify`, `handleWebhook`) dont l'implémentation MVP est `ManualProvider`.

### `invoices`
`id`, `organization_id`, `payment_id` UNIQUE, `number` (séquence annuelle `BC-2026-000123`), `amount`, `currency`, `issued_at`, `pdf_path` (bucket privé), `customer_snapshot` jsonb (raison sociale, RCCM, IFU au moment de l'émission).

RLS : SELECT **membre** (propriétaire et admin) ; INSERT `payments` par action serveur (déclaration client) ; mise à jour **serveur** staff ; `invoices` : **serveur** uniquement en écriture.

## 11. Statistiques

### `analytics_events` (ajout seul, partitionnée par mois)

| Colonne | Type | Note |
|---|---|---|
| `id` | bigint identité | |
| `organization_id` | uuid | |
| `page_kind` | enum | `organization`, `profile` |
| `profile_id` | uuid null | |
| `support_id` | uuid null | si l'arrivée vient de `/c/{code}` |
| `channel` | enum | `qr`, `nfc`, `link`, `direct` **[Q 15]** |
| `event_type` | enum | consultations : `page_view` ; interactions : `click_whatsapp`, `click_call`, `click_email`, `click_website`, `vcard_download`, `share`, `quote_form_open` ; demandes : `lead_submitted` ; conversions : `lead_converted` (émis par l'espace client) |
| `target` | text null | bouton ou service concerné |
| `device_class` | enum | `mobile`, `tablet`, `desktop` |
| `referrer_host` | text null | domaine seulement |
| `occurred_at` | timestamptz | |

Absents volontairement : adresse IP, identifiant visiteur, cookie, empreinte, agent utilisateur complet. Le filtrage des robots et des aperçus de liens (WhatsApp, Facebook, Telegram, X, LinkedIn, Slack, Google…) se fait **avant** l'insertion, côté serveur, à partir de l'agent utilisateur, de la méthode `HEAD`, des en-têtes de préchargement et de l'absence d'exécution du balisage léger (événement envoyé par `sendBeacon` après affichage).
Déduplication sans suivi : une même consultation n'est comptée qu'une fois par chargement (jeton à usage unique dans la page), sans identifiant persistant.

### `analytics_daily`
`organization_id`, `day` (date, fuseau Ouagadougou), `profile_id`, `support_id`, `channel`, `event_type`, `target`, `count`. UNIQUE sur l'ensemble des dimensions. Alimentée par une tâche planifiée (horaire et nocturne), recalculable depuis les événements.

RLS : `analytics_events` : aucune lecture client (INSERT **serveur**) ; `analytics_daily` : SELECT **membre** (niveau de détail limité par le droit `analytics_level` dans la requête serveur) ; **staff** : agrégats globaux.
Conservation : événements bruts 13 mois, agrégats tant que le compte existe. Pendant une expiration, les mesures continuent et redeviennent consultables au renouvellement **[Q 16]**.
Canal : la puce NFC est programmée avec `/c/{code}?n=1`, le QR avec `/c/{code}` **[Q 15]**.

## 12. Commandes de supports *(phase 2, modèle prévu)*

### `support_orders`
`id`, `organization_id`, `number` (`BC-2612-07`), `status` (`draft`, `awaiting_payment`, `paid`, `proof_pending`, `in_production`, `shipped`, `delivered`, `canceled`), `delivery_city`, `delivery_address`, `total`, `currency`, `created_by`.

### `support_order_items`
`order_id`, `organization_id`, `product_code` (Smart Card, Smart Badge, kakemono…), `quantity`, `unit_price`, `personalization` jsonb (nom, fonction, destination), `proof_media_id` (maquette à valider), `proof_approved_at`.

### `catalog_products`
Catalogue Bethel Digital (lecture publique, écriture staff).

RLS : SELECT/INSERT **membre** ; mises à jour de statut **staff**.

## 13. Confiance, modération et support

### `verification_requests`
Demande de badge « entreprise vérifiée ».
`organization_id`, `rccm`, `ifu`, `document_media_id` (bucket privé), `status` (`pending`, `approved`, `rejected`), `reviewed_by`, `reviewed_at`, `reason`.
RLS : **gestionnaire** (INSERT, SELECT des siennes) ; **staff** `moderator`/`super_admin` (UPDATE via action serveur).

### `reports` (signalements publics)
`id`, `organization_id`, `target_kind` (`page`, `profile`, `project`, `media`), `target_id`, `category` (arnaque, contenu choquant, usurpation, autre), `message`, `reporter_contact` (facultatif), `status` (`open`, `ignored`, `actioned`), `handled_by`, `handled_at`.
RLS : INSERT **serveur** (formulaire public avec captcha) ; SELECT/UPDATE **staff**. L'organisation signalée n'y a pas accès (elle reçoit la notification de l'action éventuelle).

### `content_flags` (détection automatique)
`organization_id`, `source` (`page_version`, `project`, `service`, `profile`), `source_id`, `url`, `reason` (domaine sur liste noire, raccourcisseur d'URL, schéma interdit, mots-clés d'arnaque), `status` (`open`, `cleared`, `actioned`).
RLS : **staff** ; INSERT **serveur**.

### `moderation_actions`

| Colonne | Type | Note |
|---|---|---|
| `id`, `organization_id` | | |
| `report_id` / `flag_id` | uuid null | origine |
| `level` | enum | `warn`, `hide_content`, `suspend`, `delete` (gradation) |
| `target_kind`, `target_id` | | contenu masqué (si `hide_content`) |
| `reason` | text NOT NULL | motif obligatoire |
| `notified_at` | timestamptz | notification e-mail et WhatsApp |
| `actor_user_id` | uuid | |
| `reverted_at`, `reverted_by`, `revert_reason` | | annulation possible |

Le masquage de modération s'ajoute au masquage par les droits dans `get_public_page`.
RLS : SELECT **staff** ; **membre** : lecture des actions qui concernent son organisation (motif et statut, sans l'identité de l'agent) ; écriture **serveur** staff.

### `support_access_sessions` (« mode support »)
`id`, `organization_id`, `staff_user_id`, `reason`, `granted_by_user_id` (le **client** ouvre l'accès depuis ses paramètres) **[Q 18]**, `scope` (`leads_read`), `started_at`, `expires_at` (2 h), `ended_at`.
RLS : SELECT **staff** et **membre** ; création par action serveur ; chaque lecture de demande pendant la session est écrite dans `audit_log`.

## 14. Transverse

### `audit_log` (ajout seul)
`id` bigint, `occurred_at`, `actor_user_id`, `actor_kind` (`user`, `staff`, `system`), `organization_id` null, `action` (`payment.validated`, `support.retargeted`, `moderation.suspend`, `lead.viewed_in_support_mode`, `member.role_changed`, `page.published`…), `target_table`, `target_id`, `metadata` jsonb (sans données personnelles de prospects), `request_id`.
RLS : INSERT **serveur** ; SELECT **staff** (`super_admin`) et **propriétaire** (filtré sur son organisation, actions de son organisation). Aucun UPDATE ni DELETE, y compris pour le service (révocation des privilèges + déclencheur qui refuse).

### Couche « canal de notification » **[Q 3]**
Côté serveur, une interface unique `NotificationChannel` (`send(message) → résultat`), avec une implémentation par canal :
- **MVP :** `email` (Resend ou équivalent) et `in_app` (table `notifications`) ;
- **plus tard :** `whatsapp_api` (API WhatsApp Business), branchée sans toucher au code métier.

Le code métier crée un **événement de notification** (`lead.received`, `lead.reminder_24h`, `subscription.expiring`, `moderation.action`…). Un aiguilleur choisit les canaux selon l'offre, les préférences de l'organisation et les canaux disponibles. En MVP, WhatsApp n'intervient que sous forme de **liens `wa.me`** préremplis, insérés dans les e-mails et dans l'interface (« Répondre au client sur WhatsApp »).

### `notification_outbox`
File d'envoi, quel que soit le canal.
`id`, `organization_id`, `event`, `channel` (`email`, `in_app`, `whatsapp_api`), `template`, `recipient`, `payload` jsonb, `status` (`queued`, `sent`, `failed`, `skipped`), `attempts`, `provider_message_id`, `scheduled_for`, `sent_at`, `lead_id` null.
RLS : **serveur** uniquement. Le contenu des demandes est dans `payload` : purge en même temps que la demande.

### `notifications` (dans l'application)
`id`, `organization_id`, `user_id` null (null = tous les gestionnaires), `event`, `title`, `body`, `link` (route interne), `read_at`, `created_at`.
RLS : SELECT et UPDATE (`read_at` seulement) par le destinataire **membre** ; INSERT **serveur**. Purge après 90 jours.

### `data_exports`
`organization_id`, `requested_by`, `status`, `file_path` (bucket privé, lien signé court), `expires_at`.
RLS : **propriétaire**.

### `account_deletions`
`organization_id`, `requested_by`, `requested_at`, `scheduled_for` (délai de rétractation de 14 jours) **[Q 19]**, `completed_at`. Les factures sont conservées (obligation comptable), le reste est effacé. Un compte expiré depuis 24 mois est averti, puis supprimé.
RLS : **propriétaire** ; exécution **serveur**.

### `rate_limits`
`bucket_key` (hash de l'IP + route, jamais l'IP en clair), `window_start`, `count`. Purge horaire. Le captcha est Cloudflare Turnstile **[Q 17]**.

## 15. Fonctions publiques (lecture côté serveur)

| Fonction | Rôle | Sécurité |
|---|---|---|
| `get_public_page(org_slug)` | Renvoie la version publiée **filtrée** : droits effectifs, version minimale, masquages de modération, fiches actives, services et réalisations visibles dans le quota. | `SECURITY DEFINER`, appelée par le rendu serveur et mise en cache par tag. Ne renvoie jamais les champs internes (responsables de demandes, notes, e-mails non publics). |
| `get_public_profile(org_slug, profile_slug)` | Idem pour une fiche. | idem |
| `resolve_support(code)` | Renvoie l'état du support et sa destination. | `SECURITY DEFINER`, appelée par le gestionnaire de route `/c/{code}`. |

## 16. Tests prévus dès l'étape 1 (critère de sortie)

- Deux organisations A et B : aucun SELECT, UPDATE ou INSERT de A ne touche B, sur **chaque** table.
- Un `anon` ne lit aucune table métier.
- Un staff `support` ne lit aucune demande sans session de mode support ; avec session, la lecture est journalisée.
- Un `admin` d'organisation ne peut pas modifier `status`, `verification_status`, l'abonnement ou les paiements validés.
- `audit_log` et `support_events` refusent UPDATE et DELETE.
- Expiration : `get_public_page` renvoie la version minimale, et les contenus sont intacts en base.

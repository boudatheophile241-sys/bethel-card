# Phase 1 — Étape 2 : la page entreprise publique

> Annonce de l'étape, conforme à la méthode de CLAUDE.md (§ 7). Rien n'est codé avant la validation du fondateur, en particulier des trois décisions de la section « À valider ».

## Objectif

Qu'un visiteur qui ouvre `bethelcard.com/{entreprise}` voie la **page complète de l'entreprise**, avec :
- ses services ;
- son équipe, par département ;
- ses réalisations ;
- les boutons WhatsApp et Appel ;
- l'enregistrement du contact (vCard) ;
- l'accès à la demande de devis.

Pour que la page ait un contenu réel, le client doit pouvoir le saisir. L'étape comprend donc aussi des **écrans de saisie simples** dans `/espace` : informations de l'entreprise, logo et photos, services, équipe, réalisations.

**Critère de sortie (CLAUDE.md) :**
- la vCard est testée sur un vrai iPhone et un vrai Android ;
- la page est rapide en 3G simulée.

Ce que l'étape **ne contient pas** :

| Élément | Étape |
|---|---|
| Codes, QR et NFC, adresse `/c/{code}` | 3 |
| Studio : choix et ordre des blocs, thèmes, brouillon de mise en page, publication | 4 |
| Galerie, vidéo, documents, réseaux sociaux, rendez-vous | 4 (blocs du Studio) |
| Demandes enregistrées, boîte de réception, statuts, notes, relance, statistiques | 5 |
| Signalement d'une page, modération | 6 |

Avant le Studio, la page suit une **mise en page fixe** : celle du modèle de départ du Studio (en-tête, barre d'actions, présentation, services, réalisations, équipe, devis, infos pratiques). À l'étape 4, la version publiée depuis le Studio la remplacera, sans changer les données.

## Découpage et points de contrôle

L'étape est longue. Je la découpe en trois parties, et je te montre le résultat à la fin de chacune avant de passer à la suivante.

| Partie | Contenu | Point de contrôle |
|---|---|---|
| **2a. Contenu** | tables, RLS et tests ; envoi d'images ; écrans de saisie dans `/espace` ; statut Publié / Brouillon ; quotas par offre | tu saisis le contenu d'une entreprise test depuis ton téléphone |
| **2b. Page publique** | `/{entreprise}`, fiche collaborateur, liste et détail des réalisations, vCard, états (complète, minimale, suspendue, introuvable), mise en cache | la page s'affiche correctement pour chaque état |
| **2c. Mise en ligne de test** | déploiement Vercel, mesure en 3G simulée, essais de la vCard sur téléphones | critère de sortie atteint |
| **2d. Finitions** (ajoutée le 2026-12-13) | page entreprise en version ordinateur (maquette « Page entreprise ordinateur ») ; bandeau de couverture sans photo ; accueil de Bethel Card (maquette « Accueil »), où seules les fonctions déjà en service sont présentées comme disponibles, les autres sous « En préparation » | la page et l'accueil s'affichent bien sur téléphone et sur ordinateur |

## Contenu détaillé

### 2a. Contenu

| # | Livrable | Détail |
|---|---|---|
| 1 | Tables | `departments`, `member_profiles`, `services`, `products` (si décision 3 validée), `projects`, `project_media`, `media` (schéma de la phase 0, § 4 et § 6) ; `pages` est créée à l'étape 4 avec le Studio |
| 2 | RLS et droits | lecture et écriture par les membres gestionnaires (propriétaire, administrateur) ; droits écrits table par table (leçon de l'étape 1, ADR 0011) |
| 3 | Images | bucket Storage `public-media`, chemins `org/{organization_id}/…`, politiques Storage fondées sur l'appartenance ; JPEG, PNG ou WebP uniquement, **pas de SVG** ; taille maximale à l'envoi |
| 4 | Traitement des images | chaque image est **réencodée côté serveur** (WebP, 2 000 px maximum) et ses **métadonnées sont retirées**, notamment la position GPS que les téléphones enregistrent dans les photos |
| 5 | Écrans `/espace` | Informations (accroche, description, téléphone, e-mail, site, adresse, ville, horaires, lien d'itinéraire), Logo et couverture, Services, Équipe (départements et fiches), Réalisations (jusqu'à 12 photos) |
| 6 | Publication par élément | statut Publié / Brouillon sur chaque service, fiche et réalisation ; un élément publié est visible tout de suite (décision Q13) |
| 7 | Quotas | contrôlés côté serveur avec `private.entitlement` : fiches 1 / 5 / illimité, services et réalisations 6 en Starter ; au-delà, les éléments sont **masqués, jamais supprimés**, et le client choisit ceux qui restent visibles (`keep_visible`, décision Q5) |
| 8 | Liens | seuls `https`, `tel`, `mailto` et `wa.me` sont acceptés, à la saisie et à l'affichage |
| 9 | Journal d'audit | publication, dépublication, suppression d'un élément |

### 2b. Page publique

| # | Route | Détail |
|---|---|---|
| 1 | `/{entreprise}` | page complète, mise en page fixe (voir plus haut) |
| 2 | `/{entreprise}/{membre}` | fiche collaborateur, gabarit fixe ; une fiche en brouillon renvoie vers la page de l'entreprise |
| 3 | `/{entreprise}/realisations` et `/{entreprise}/realisations/{id}` | liste avec filtre par catégorie, détail avec photos |
| 4 | `/{entreprise}/contact.vcf` et `/{entreprise}/{membre}/contact.vcf` | vCard 3.0 (la plus compatible) : nom, fonction, téléphone, WhatsApp, e-mail, adresse de la page, logo ou photo réduits |
| 5 | États de la page | complète (200) ; **version minimale** si l'abonnement est expiré (200, contenu masqué, jamais supprimé) ; **suspendue** (200 + `noindex`, message neutre) ; introuvable (404) |
| 6 | Devis | voir la décision n° 1 ci-dessous |
| 7 | Badge « entreprise vérifiée » | affiché seulement si l'organisation est vérifiée (la vérification RCCM elle-même arrive avec la console, étape 6) |
| 8 | Mise en cache | page rendue côté serveur et mise en cache, **revalidée à chaque enregistrement** du contenu de l'entreprise (une étiquette de cache par organisation) |
| 9 | Légèreté | aucun script tiers, aucune carte ni vidéo intégrée au chargement, images au bon format et à la bonne taille ; le statut « Ouvert maintenant » est calculé dans le navigateur par un très petit script, pour ne pas casser la mise en cache |
| 10 | Référencement | titre, description et image d'aperçu propres à chaque entreprise ; `noindex` si l'entreprise refuse l'indexation |

### 2c. Mise en ligne de test

| # | Livrable | Détail |
|---|---|---|
| 1 | Projet Vercel | relié au dépôt GitHub ; adresse provisoire `*.vercel.app`, puisque le domaine n'est pas encore acheté |
| 2 | Variables d'environnement | saisies par toi dans Vercel (les clés ne passent jamais par moi) |
| 3 | Mesure 3G | Lighthouse en profil mobile ralenti ; budget : page utile en moins de 3 s, moins de 100 Ko de JavaScript sur la page publique |
| 4 | Essais vCard | toi, sur un iPhone et un Android : ouvrir la page, « Enregistrer le contact », vérifier les champs et la photo |
| 5 | Tests de bout en bout | Playwright : affichage de chaque état de page, vCard téléchargeable, aucun script tiers chargé |

## À valider : trois décisions

### Décision 1 — Que fait « Demander un devis » à l'étape 2 ?

**Appliquée le 2026-12-13 (recommandation retenue, ADR 0014).**

La feuille de route met « devis » à l'étape 2, et « formulaire avec captcha, relais WhatsApp et e-mail, statuts, notes » à l'étape 5.

**Ma recommandation :** à l'étape 2, le bouton ouvre **WhatsApp avec un message prérempli** qui cite le service choisi (« Bonjour, je souhaite un devis pour : Forage de puits. »). Le formulaire enregistré, avec captcha, limitation de débit et boîte de réception, arrive complet à l'étape 5.

Pourquoi : un formulaire qui enregistre des demandes sans écran pour les lire ni notification fiable serait une interface sans usage réel. CLAUDE.md demande qu'une fonctionnalité soit reliée à ses données et à sa logique avant d'être déclarée terminée. Le visiteur a tout de même un moyen de demander un devis dès l'étape 2.

Autre possibilité : construire le formulaire dès l'étape 2 et avancer une partie de l'étape 5. L'étape 2 serait alors nettement plus longue.

### Décision 2 — Comment la page publique lit les données

**Appliquée le 2026-12-13 (option A, ADR 0014).**

Les visiteurs n'ont aucun droit sur les tables (rôle `anon`, étape 1). Trois possibilités :

| Option | Avantage | Inconvénient |
|---|---|---|
| **A. Fonctions de lecture publiques en SQL** (recommandée) | la règle de visibilité (publié, non supprimé, dans le quota, organisation active, version minimale) est écrite **une seule fois, dans la base**, et testée avec pgTAP ; la fonction ne renvoie que les champs publics | une fonction à faire évoluer avec chaque nouveau bloc |
| B. Politiques RLS pour `anon` sur chaque table | standard Supabase | la règle du quota et de la version minimale devient difficile à exprimer en RLS, et le risque d'exposer une colonne privée augmente |
| C. Clé secrète côté serveur | simple | contraire à CLAUDE.md : la clé de service ne sert qu'à des opérations précises ; une erreur de filtre exposerait tout |

Cette décision sera consignée dans l'**ADR 0014**.

### Décision 3 — Le bloc Produits

**Validée par le fondateur le 2026-12-12 : produits dès l’étape 2 (ADR 0013).** Disponible à partir de Business (droit `max_products` : 0 en Starter).

**Recommandation révisée (2026-12-12), après le contenu du premier client pilote :** l'offre d'AGM Énergie (solaire, forage, pompage) repose surtout sur des **kits avec un prix affiché** (« à partir de 950 000 FCFA »). C'est le cas de beaucoup d'entreprises des secteurs prioritaires. Je recommande donc d'inclure les **produits** dès l'étape 2 : la table `products` (schéma de la phase 0, § 6), leur saisie dans `/espace` et une section Produits sur la page. Le bouton d'un produit ouvre WhatsApp avec le nom du kit, comme les services. Pas de panier ni de paiement. Coût : environ une journée de plus sur l'étape, car la table suit exactement le modèle des services.

## Le nom de domaine

`bethelcard.com` n'est pas encore acheté. Conséquences :

- **Pour l'étape 2, ce n'est pas bloquant.** Le développement se fait en local, puis sur l'adresse provisoire Vercel. L'adresse du site est un réglage (`NEXT_PUBLIC_SITE_URL`) : il suffira de la changer.
- **Pour l'étape 3, il faut le domaine.** Un QR code imprimé ou une carte NFC programmée contient l'adresse pour toujours. Aucun support ne doit être imprimé avec une adresse provisoire.
- **Recommandation :** acheter le domaine **avant la fin de l'étape 2**. Je ne peux pas vérifier ni affirmer qu'il est disponible : c'est à toi de le regarder chez un registraire. Prévoir aussi les variantes utiles, si elles sont libres, pour éviter l'usurpation.
- La console sur `admin.bethelcard.com` (décision Q24) dépend aussi de ce domaine.

## Fichiers prévus

```
supabase/migrations/2026121300xxxx_contenu.sql      tables, RLS, droits, quotas
supabase/migrations/2026121300xxxx_lecture_publique.sql  fonctions de lecture publique (si option A)
supabase/migrations/2026121300xxxx_stockage.sql      bucket public-media et politiques
supabase/tests/007_contenu_isolation_test.sql
supabase/tests/008_contenu_roles_quotas_test.sql
supabase/tests/009_lecture_publique_test.sql          visibilité, quotas, version minimale, suspension
supabase/tests/010_stockage_test.sql
src/lib/validation/content.ts                         schémas Zod (services, fiches, réalisations, horaires, liens)
src/lib/media/process.ts                              réencodage et retrait des métadonnées
src/lib/public-page/                                  lecture des données publiques, vCard, statut d'ouverture
src/app/espace/(contenu)/…                            écrans de saisie
src/app/[entreprise]/…                                page publique, fiche, réalisations, vCard
tests/e2e/…                                           Playwright (2c)
docs/decisions/0014-lecture-publique.md
```

## Décisions prises à cette étape (sous réserve de validation)

| Sujet | Choix | Raison |
|---|---|---|
| Mise en page avant le Studio | modèle de départ fixe | la page est utile tout de suite ; le Studio la remplacera sans migration de données |
| Images | réencodées en WebP côté serveur, métadonnées retirées | légèreté en 3G ; pas de fuite de la position GPS des photos |
| Format vCard | 3.0 | la mieux reconnue par iPhone et Android |
| Statut d'ouverture | calculé dans le navigateur | garder la page en cache ; fuseau `Africa/Ouagadougou` |
| Mise en cache | étiquette par organisation, revalidée à l'enregistrement | les changements apparaissent tout de suite sans recalculer la page à chaque visite |
| Tests de bout en bout | Playwright, comme prévu dans l'ADR 0011 | vérifier les états de page et l'absence de script tiers |

## Dépendances

| Dépendance | État | Qui |
|---|---|---|
| Projet Supabase « dev » | prêt | — |
| **Compte Vercel** relié à GitHub | à créer (partie 2c) | toi |
| **Un iPhone et un Android** pour l'essai de la vCard | à prévoir (partie 2c) | toi |
| **Contenu réaliste** : premier client pilote AGM Énergie (logo, 4 affiches de kits, 7 domaines, téléphones) reçu le 2026-12-12 ; fiche locale `contenu-pilote/agm-energie/fiche-contenu.md`, hors Git. Manquent : numéro WhatsApp, e-mail, horaires, photos de chantiers, équipe, accord écrit | en cours | toi, avec le client |
| Domaine `bethelcard.com` | non acheté ; nécessaire avant l'étape 3 | toi |
| Playwright | installé par npm (partie 2c) | moi |

## Tests prévus

**Base de données (pgTAP, sur PGlite, sur la CI et sur le projet dev) :**
- RLS activée et droits explicites sur chaque nouvelle table (test de couverture existant) ;
- isolation : A ne lit, ne crée, ne modifie aucun service, fiche, réalisation ou image de B ;
- rôles : un membre simple ne publie pas ; les quotas sont refusés côté base au-delà de l'offre ;
- lecture publique : seul le contenu publié, non supprimé et dans le quota est renvoyé ; `keep_visible` est respecté ; une organisation expirée ne renvoie que la version minimale ; une organisation suspendue ne renvoie rien de son contenu ; aucune colonne privée n'est exposée ;
- stockage : un membre de A n'écrit pas dans le dossier de B.

**Unitaires (Vitest) :** liens autorisés, horaires et statut d'ouverture (fuseau compris), génération et échappement de la vCard, message WhatsApp prérempli, règle de quota.

**Bout en bout (Playwright, partie 2c) :** chaque état de page, vCard téléchargeable avec le bon type de contenu, aucune requête vers un domaine tiers sur la page publique.

**Manuels :** vCard sur iPhone et Android ; Lighthouse en 3G simulée.

## Résultat attendu

- Un client crée sa page depuis son téléphone : informations, logo, services, équipe, réalisations.
- Un visiteur voit une page rapide et sobre, contacte l'entreprise sur WhatsApp ou par téléphone, enregistre le contact en un geste, et demande un devis.
- Une entreprise dont l'abonnement a expiré garde une page minimale qui fonctionne. Rien n'est supprimé.

## Risques

| Risque | Parade |
|---|---|
| vCard mal lue par certains téléphones (accents, photo trop lourde) | vCard 3.0, encodage UTF-8 vérifié, photo réduite ; essais sur de vrais téléphones |
| Pages lourdes à cause des photos des clients | réencodage à l'envoi, tailles adaptées à l'écran, chargement différé |
| Données privées exposées par la page publique | lecture par fonctions qui ne renvoient que des champs publics, testées colonne par colonne |
| Contenu illicite publié (page en ligne immédiatement) | liens limités, modération a posteriori prévue à l'étape 6 ; d'ici là, pages de test seulement, pas de clients réels |
| Étape trop longue | découpage en 2a, 2b, 2c avec un point de contrôle à chaque fois |
| Domaine acheté trop tard | aucun support imprimé avant l'achat ; adresse du site en réglage |

## Branche

`etape-2-page-publique`, créée depuis `main` après la fusion de l'étape 1.

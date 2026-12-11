# Droits par offre — Bethel Card (phase 0)

> Sources : CLAUDE.md § 3, maquettes « Tarifs » et « Abonnement », décisions du 12 décembre 2026 (`docs/decisions/`).
> Tous les droits sont vérifiés **côté serveur** (actions serveur + `private.entitlement()`), jamais seulement dans l'interface.
> **Règle d'affichage :** une fonction de phase 2 ou 3 n'apparaît ni dans le produit ni sur la page Tarifs tant qu'elle n'est pas construite (ADR 0002).

## 1. Prix

| Offre | Mensuel | Annuel (−20 %) | Équivalent mensuel en annuel |
|---|---|---|---|
| Starter | 3 000 FCFA | 28 800 FCFA | 2 400 FCFA |
| Business | 10 000 FCFA | 96 000 FCFA | 8 000 FCFA |
| Enterprise | 20 000 FCFA | 192 000 FCFA | 16 000 FCFA |

- Prix hors supports physiques (vendus séparément, compatibles avec toutes les offres).
- **Essai gratuit** : 14 jours sur **Business**, sans moyen de paiement, puis version minimale si rien n'est payé. Un seul essai par organisation et par numéro WhatsApp (ADR 0010).
- **Enterprise** : 20 000 FCFA est le prix d'entrée public. Au-delà de 30 collaborateurs, devis sur mesure appliqué par des dérogations (`entitlement_overrides`). Le domaine personnalisé et l'API sont **retirés** de l'offre (phase 3).

## 2. Matrice des droits

Clé = nom du droit dans `plan_entitlements`.

### Page et contenu

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Page entreprise `/{entreprise}` | `org_page` | oui | oui | oui |
| Fiches collaborateurs publiées | `max_profiles` | 1 | 5 | illimité |
| Page de fiche `/{entreprise}/{membre}` | `profile_pages` | oui (dans le quota de fiches) | oui | oui |
| Départements | `departments` | non | oui | oui |
| Services publiés | `max_services` | 6 | illimité | illimité |
| Réalisations publiées | `max_projects` | 6 | illimité | illimité |
| Produits publiés | `max_products` | — (bloc non inclus) | illimité | illimité |
| Photos par réalisation | `max_project_photos` | 4 | 12 | 12 |
| Stockage médias | `storage_mb` | 200 Mo | 2 Go | 10 Go |

Starter = une page entreprise avec 1 fiche (le titulaire). Les éléments au-delà du quota sont **masqués, jamais supprimés** (§ 4).

### Studio et apparence

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Blocs | `studio_blocks` | essentiels : En-tête, Actions, Présentation, Services, Réalisations, Demande de devis, Infos pratiques, Réseaux sociaux | tous les blocs v1 (+ Équipe, Galerie, Vidéo, Documents, Texte et bouton, Produits, Rendez-vous) | tous les blocs + modèle d'équipe |
| Thème | `theme_level` | 5 couleurs prédéfinies, police Moderne, fond clair | couleur libre, 3 polices, tous les fonds, arrondis, densité | + charte complète (couleur secondaire, polices élargies) |
| Mention « Page créée avec Bethel Card » | `remove_branding` | affichée | retirée | retirée |
| Historique et restauration de versions | `version_history` | non | oui | oui |

### Supports QR et NFC

Un support = **un code** (`bethelcard.com/c/{code}`), physique ou purement numérique (ADR 0006).

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Codes actifs | `max_supports` | 2 | 5 | illimité |
| Changer la destination sans réimprimer | `support_retarget` | oui | oui | oui |
| Statistiques par support | voir Statistiques | totaux seulement | oui | oui |
| Transfert d'une carte d'un collaborateur à l'autre | `support_transfer` | non | non | oui |
| Personnalisation du QR (couleur, logo) | `qr_style` | non | oui | oui |

Le kit d'impression (phase 2) n'apparaît pas dans le produit en MVP.

### Demandes de clients (leads)

En MVP, aucun message WhatsApp ne part automatiquement : notifications par **e-mail** et **dans l'application**, et liens **`wa.me`** préremplis (ADR 0001).

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Formulaire de demande de devis | `lead_form` | oui (simple) | oui | oui |
| Notification e-mail et dans l'application | `lead_notify` | oui, à l'organisation | oui, au responsable | oui, au responsable |
| Lien WhatsApp prérempli (visiteur → entreprise) | `lead_wa_link` | vers l'entreprise | vers le responsable | vers le responsable |
| Boîte de réception | `lead_inbox` | `simple` : liste et détail, sans statuts ni notes | `full` : statuts, notes, historique | `full` |
| Routage au responsable du service | `lead_routing` | non | oui | oui |
| Réattribution manuelle d'une demande | `lead_reassign` | non | oui | oui |
| Relance si sans réponse 24 h (e-mail + application) | `lead_reminder` | non | oui | oui |
| Export CSV | `lead_export` | oui (droit d'accès aux données) | oui | oui |

Condition commune : le formulaire n'est actif qu'une fois l'adresse e-mail du propriétaire confirmée (ADR 0009).

### Statistiques et rapports

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Niveau | `analytics_level` | `views` : consultations et demandes totales | `detailed` : par support, par bouton, par canal (QR ou NFC) | `team` : + par collaborateur |
| Historique consultable | `analytics_history_days` | 30 jours | 12 mois | 24 mois |
| Bilan mensuel dans l'espace client | `monthly_summary` | non | oui | oui |

Le rapport mensuel **envoyé sur WhatsApp** est en phase 2 (Business et Enterprise). Il n'apparaît pas dans le produit d'ici là.

### Équipe et compte

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Comptes administrateurs de l'organisation | `max_admins` | 1 | 2 | 5 |
| Badge « entreprise vérifiée » | `verification` | oui | oui | oui |
| Support client | `support_channel` | e-mail | WhatsApp prioritaire (humain) | accompagnement dédié |

Les comptes collaborateurs et leurs rôles sont en phase 2. Ils n'apparaissent pas dans la grille d'ici là.

## 3. Version minimale (abonnement expiré)

Décision : la page passe en **version minimale**. Le contenu premium est **masqué, jamais supprimé**, et réapparaît au renouvellement (ADR 0003).

### 3.1 Ce qui reste visible publiquement

| Élément | Visible |
|---|---|
| Nom de l'entreprise | oui |
| Logo | **oui** |
| Badge « entreprise vérifiée » | **oui** (s'il a été obtenu) |
| Ville | oui |
| Bouton WhatsApp | oui |
| Bouton Appeler | oui |
| Enregistrer le contact (vCard réduite : nom, téléphone, WhatsApp) | oui |
| Mention « Page créée avec Bethel Card » | oui, même si elle était retirée |
| Services, réalisations, produits, équipe, galerie, documents, réseaux, présentation, rendez-vous | **masqués** |
| Formulaire de devis | **masqué** (aucune nouvelle demande) |
| Fiches `/{entreprise}/{membre}` | version minimale de la fiche (nom, fonction, WhatsApp, appel, contact) |

### 3.2 Supports

- `/c/{code}` continue de fonctionner et mène à la version minimale. **Un support imprimé ne tombe jamais en erreur à cause d'un impayé.**
- Les scans continuent d'être comptés et redeviennent consultables au renouvellement.

### 3.3 Espace client pendant l'expiration

| Fonction | Règle |
|---|---|
| Connexion | oui |
| Bandeau « Votre offre a expiré » + renouveler | oui |
| Consulter et modifier le contenu | oui (pour préparer le retour) ; la page publique reste en version minimale |
| Demandes déjà reçues | lecture seule ; **export toujours possible** |
| Statistiques | totaux seulement |
| Gestion des supports | changement de destination autorisé ; activation de nouveaux codes bloquée |
| Paramètres, export, suppression du compte | oui |

### 3.4 Calendrier

| Moment | Action |
|---|---|
| J-7 | rappel par e-mail et dans l'application |
| J-1 | second rappel |
| J (échéance) | début du délai de grâce de **7 jours** (`past_due`) ; page complète maintenue, bandeau dans l'espace client |
| J+7 | version minimale (`expired`) |
| Renouvellement validé | droits restaurés immédiatement, cache de la page revalidé |
| J+24 mois sans renouvellement | avertissement, puis suppression du compte (factures conservées) |

La maquette « Abonnement » parle d'un « Rappel WhatsApp, 7 jours avant » : en MVP, le rappel part par e-mail et dans l'application.

## 4. Changement d'offre et dépassement de quota

| Cas | Règle |
|---|---|
| Passage à une offre supérieure | immédiat après validation du paiement ; le client paie la différence au prorata des jours restants, calculée par le serveur |
| Passage à une offre inférieure | effet à l'échéance |
| Éléments au-delà du quota (fiches, services, réalisations, produits, codes) | **masqués, jamais supprimés**. Par défaut, **les plus récents** restent visibles ; le client choisit lesquels garder (`keep_visible`) |
| Codes au-delà du quota | continuent de rediriger vers la page entreprise ; non modifiables tant qu'ils restent hors quota |
| Fiches au-delà du quota | masquées sur la page ; leur adresse mène à la page entreprise |
| Blocs non inclus dans la nouvelle offre | conservés dans le document, non rendus |

## 5. Paiement (rappel)

- Orange Money, Moov Money ou virement : le client **déclare** son paiement (numéro, référence de transaction, capture facultative).
- L'admin Bethel Digital vérifie sur le compte marchand puis **valide** : l'offre est activée immédiatement.
- Le statut affiché au client reste « En validation » tant que le paiement n'est pas validé. Aucune simulation n'est présentée comme un paiement réel.
- Le numéro de paiement mémorisé s'affiche sous le libellé « Numéro utilisé pour vos paiements ». Il sert seulement à préremplir la prochaine déclaration : aucun renouvellement automatique (ADR 0010).

# Droits par offre — Bethel Card (phase 0)

> Sources : CLAUDE.md § 3, maquettes « Tarifs » et « Abonnement ». Les cases marquées **[Q n]** sont des propositions ou des incohérences à trancher (`questions.md`).
> Tous les droits sont vérifiés **côté serveur** (actions serveur + `private.entitlement()`), jamais seulement dans l'interface.

## 1. Prix

| Offre | Mensuel | Annuel (−20 %) | Équivalent mensuel en annuel |
|---|---|---|---|
| Starter | 3 000 FCFA | 28 800 FCFA | 2 400 FCFA |
| Business | 10 000 FCFA | 96 000 FCFA | 8 000 FCFA |
| Enterprise | 20 000 FCFA | 192 000 FCFA | 16 000 FCFA |

- Prix hors supports physiques (vendus séparément, compatibles avec toutes les offres).
- Essai gratuit de 14 jours : **à confirmer**, ainsi que l'offre testée pendant l'essai. **[Q 1]**
- Enterprise : la maquette parle d'un « devis adapté » pour les grandes entreprises. Le prix de 20 000 FCFA est-il un prix d'entrée ? Les dérogations sont prévues dans `entitlement_overrides`. **[Q 2]**

## 2. Matrice des droits

Clé = nom du droit dans `plan_entitlements`.

### Page et contenu

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Page entreprise `/{entreprise}` | `org_page` | oui **[Q 6]** | oui | oui |
| Fiches collaborateurs | `max_profiles` | 1 (le titulaire) **[Q 6]** | 5 | illimité |
| Fiches avec page `/{entreprise}/{membre}` | `profile_pages` | 1 | 5 | illimité |
| Départements | `departments` | non | oui | oui |
| Services | `max_services` | 6 (proposition) | illimité | illimité |
| Réalisations visibles | `max_projects` | 6 | illimité | illimité |
| Photos par réalisation | `max_project_photos` | 4 (proposition) | 12 | 12 |
| Stockage médias | `storage_mb` | 200 Mo (proposition) | 2 Go | 10 Go |

### Studio et apparence

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Blocs | `studio_blocks` | essentiels (En-tête, Actions, Présentation, Services, Réalisations, Infos pratiques, Réseaux sociaux) | tous les blocs v1 | tous les blocs + modèles d'équipe **[Q 10]** |
| Thème | `theme_level` | 5 couleurs prédéfinies, police Moderne, fond clair | couleurs, polices et thèmes ; couleur libre | charte complète de l'entreprise |
| Mention « Page créée avec Bethel Card » | `remove_branding` | affichée | retirée | retirée |
| Historique et restauration de versions | `version_history` | non | oui | oui |

### Supports QR et NFC

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Supports actifs | `max_supports` | 1 | 5 | illimité |
| Changer la destination sans réimprimer | `support_retarget` | oui | oui | oui |
| Statistiques par support | voir Statistiques | non | oui | oui |
| Transfert d'une carte d'un collaborateur à l'autre | `support_transfer` | non | non **[Q 14]** | oui |
| Personnalisation du QR (couleur, logo) | `qr_style` | non | oui | oui |
| Kit d'impression | `print_kit` | non | oui (phase 2) | oui (phase 2) |

**[Q 7]** : un « support » compte-t-il chaque QR code (y compris un QR purement numérique, gratuit à générer) ou seulement les objets physiques ? Avec 1 support en Starter, le principe « un QR code par emplacement » n'est pas accessible à cette offre.

### Demandes de clients (leads)

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Formulaire de demande de devis | `lead_form` | **[Q 3]** | oui | oui |
| Liste des demandes, statuts, notes | `lead_inbox` | **[Q 3]** | oui | oui |
| Relais de la demande sur WhatsApp | `lead_whatsapp_relay` | non | oui | oui |
| Relais par e-mail | `lead_email_relay` | oui (si formulaire) | oui | oui |
| Routage au responsable du service | `lead_routing` | — | **[Q 14]** | oui |
| Relance si sans réponse 24 h | `lead_reminder` | non | oui (proposition) | oui |
| Export CSV des demandes | `lead_export` | oui (droit d'accès aux données) | oui | oui |

### Statistiques et rapports

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Niveau | `analytics_level` | `views` : consultations totales | `detailed` : par support, par bouton, par canal | `team` : + par collaborateur |
| Historique consultable | `analytics_history_days` | 30 jours | 12 mois | 24 mois |
| Rapport mensuel WhatsApp | `monthly_report` | non | **[Q 20]** | oui (phase 2 : envoi automatique) |

### Équipe et compte

| Droit | Clé | Starter | Business | Enterprise |
|---|---|---|---|---|
| Administrateurs de l'organisation (comptes) | `max_admins` | 1 | 2 (proposition) | 5 (proposition) |
| Rôles des collaborateurs | `team_roles` | non | non | phase 2 (comptes collaborateurs) |
| Badge « entreprise vérifiée » | `verification` | oui | oui | oui |
| Support client | `support_channel` | e-mail | WhatsApp prioritaire | accompagnement dédié |

### Hors périmètre de lancement (affiché « à venir » sur la maquette)

Domaine personnalisé et API : phase 3. **Ne pas les vendre** comme inclus dans Enterprise au lancement. **[Q 2]**

## 3. Version minimale (abonnement expiré)

Décision validée : la page passe en **version minimale**. Le contenu premium est **masqué, jamais supprimé**, et réapparaît au renouvellement.

### 3.1 Ce qui reste visible publiquement

| Élément | Visible |
|---|---|
| Nom de l'entreprise | oui |
| Logo | oui (proposition, la maquette « États » montre les initiales) **[Q 4]** |
| Ville | oui (présente sur la maquette) |
| Bouton WhatsApp | oui |
| Bouton Appeler | oui |
| Enregistrer le contact (vCard réduite : nom, téléphone, WhatsApp) | oui |
| Mention « Page créée avec Bethel Card » | oui, même si elle était retirée |
| Badge vérifié | proposition : non (c'est un signal de confiance lié au suivi par Bethel Digital) **[Q 4]** |
| Services, réalisations, équipe, galerie, documents, réseaux, présentation | **masqués** |
| Formulaire de devis | **masqué** (aucune nouvelle demande) |
| Fiches `/{entreprise}/{membre}` | version minimale de la fiche (nom, fonction, WhatsApp, appel, contact) **[Q 4]** |

### 3.2 Supports

- `/c/{code}` continue de fonctionner et mène à la version minimale. **Un support imprimé ne doit jamais tomber en erreur à cause d'un impayé.**
- Les scans continuent d'être comptés (agrégats), consultables au renouvellement. **[Q 16]**

### 3.3 Espace client pendant l'expiration

| Fonction | Proposition |
|---|---|
| Connexion | oui |
| Bandeau « Votre offre a expiré » + renouveler | oui |
| Consulter et modifier le contenu (brouillon) | oui (pour préparer le retour) ; publication possible mais rendue en version minimale |
| Demandes déjà reçues | lecture seule ; **export toujours possible** (droit d'accès aux données) |
| Statistiques | totaux seulement |
| Gestion des supports | changement de destination autorisé ; activation de nouveaux supports bloquée |
| Paramètres, export, suppression du compte | oui |

### 3.4 Calendrier proposé **[Q 4]**

| Moment | Action |
|---|---|
| J-7 | rappel WhatsApp et e-mail (maquette Abonnement : « Rappel WhatsApp, 7 jours avant ») |
| J-1 | second rappel |
| J (échéance) | délai de grâce de 3 jours (`past_due`), page complète maintenue |
| J+3 | version minimale (`expired`) |
| Renouvellement validé | droits restaurés immédiatement, cache de la page revalidé |
| Conservation | contenu conservé tant que le compte n'est pas supprimé (durée maximale à fixer) **[Q 19]** |

## 4. Changement d'offre

| Cas | Règle proposée |
|---|---|
| Passage à une offre supérieure | immédiat après validation du paiement (FAQ de la maquette). Prorata : crédit du temps restant ou paiement de la différence **[Q 5]** |
| Passage à une offre inférieure | à l'échéance. Les éléments au-delà du nouveau quota sont **masqués** (pas supprimés). Le client choisit ce qui reste visible ; à défaut, on garde les premiers selon l'ordre d'affichage |
| Supports au-delà du quota | continuent de rediriger vers la page entreprise ; on ne peut plus les modifier ni en activer d'autres **[Q 5]** |
| Fiches au-delà du quota | masquées sur la page ; leur `/{entreprise}/{membre}` mène à la page entreprise |
| Blocs non inclus | conservés dans le document, non rendus |

## 5. Paiement (rappel)

- Orange Money, Moov Money ou virement : le client **déclare** son paiement (numéro, référence de transaction, capture facultative).
- L'admin Bethel Digital vérifie sur le compte marchand puis **valide** : l'offre est activée immédiatement.
- Le statut affiché au client reste « En validation » tant que le paiement n'est pas validé. Aucune simulation n'est présentée comme un paiement réel.
- La maquette « Abonnement » affiche un moyen de paiement enregistré (« Numéro se terminant par 56 · Modifier »). Sans agrégateur, ce n'est qu'un numéro mémorisé pour préremplir la prochaine déclaration. **[Q 22]**

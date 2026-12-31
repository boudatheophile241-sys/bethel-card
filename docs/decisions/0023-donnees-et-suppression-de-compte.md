# ADR 0023 : données du client, pages légales et suppression du compte

- **Statut :** acceptée
- **Date :** 2026-12-31
- **Complète :** ADR 0003 (conservation), ADR 0008 (sécurité)

## Contexte
CLAUDE.md § 3 demande l'export des données, une durée de conservation réglable et la suppression du compte. Seul l'export des demandes existait. Il manquait aussi les pages légales, nécessaires avant de vrais clients.

## Décisions
- **Page `/espace/parametres`** (propriétaire et administrateur). Le cadrage prévoyait `/espace/parametres/donnees` ; une seule page suffit pour l'instant.
- **Conservation (6, 12 ou 24 mois)** : réglée par la fonction `set_lead_retention`, qui recalcule aussi la date d'effacement des demandes déjà reçues. L'écriture directe de la colonne est retirée. L'écran prévient quand une durée plus courte va effacer des demandes.
- **Export complet** (JSON, propriétaire) : construit en base par `export_my_data`, donc sans plafond de lignes, et journalisé. Il ne contient ni les montants notés, ni les notes de l'équipe, ni les signalements reçus. L'export CSV des demandes, qui s'arrêtait à 1 000 lignes sans le dire, est corrigé.
- **Suppression** : demandée par le propriétaire, qui recopie le nom de l'entreprise, et exécutée après 14 jours par la tâche horaire. La page reste en ligne pendant ce délai : une demande faite par erreur ou par un tiers ne coupe pas l'activité.
- **Effacement réel**, contrairement à l'expiration d'une offre qui ne fait que masquer. Restent :
  - une ligne d'entreprise vidée (« Entreprise supprimée ») ;
  - les supports, désactivés et sans nom : un code imprimé n'est pas repris par un tiers (ADR 0006) ;
  - l'historique des supports et des activations, et le journal d'audit.
- **Compte de connexion** du propriétaire supprimé s'il n'appartient à aucune autre entreprise ni à l'équipe.
- **Fichiers** : la base ne peut pas les supprimer. Elle les inscrit dans `storage_purge` ; l'application les retire à la tâche horaire.
- **Pages légales** : `/mentions-legales`, `/confidentialite`, `/cgu`. Elles décrivent ce que l'application fait réellement. Les informations manquantes de Bethel Digital (`src/lib/legal/company.ts`) s'affichent « À compléter », avec la mention « version provisoire ».

## Conséquences
- Toute nouvelle table portant `organization_id` doit être ajoutée à `private.erase_organization`. Le test 021 échoue si une table qu'il remplit garde des lignes : y ajouter aussi la nouvelle table.
- **Le retrait des fichiers dépend du secret des tâches planifiées** (`CRON_SECRET` et Vault). Sans lui, les données sont effacées mais les photos restent dans le stockage, en attente.
- L'historique des supports garde les anciens noms donnés aux supports (journal en ajout seul).
- Les textes légaux doivent être relus par un juriste avant l'ouverture commerciale.
- Un utilisateur inscrit qui n'a jamais créé d'entreprise ne peut pas encore supprimer son compte seul.

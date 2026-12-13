# ADR 0015 — Supports : mise en œuvre (étape 3a)

- Date : 2026-12-13
- Statut : Acceptée
- Complète : ADR 0006 (supports et codes)

## Contexte
L'ADR 0006 fixe les règles des supports : codes permanents, redirection 307, historique, quotas. Il restait à choisir comment les faire respecter dans la base et dans le code, et comment créer les codes avant la console d'administration (étape 6).

## Décision
- **Écritures par fonctions de la base uniquement.** Les clients lisent leurs supports (RLS) mais n'ont aucun droit d'écriture directe. `activate_support`, `update_support` et `set_support_active` (propriétaire ou administrateur de l'entreprise) et `create_support_batch` (personnel Bethel Digital « opérations » ou « super admin », avec double authentification) vérifient les droits et les quotas, et écrivent l'historique dans la même transaction.
- **Historique en ajout seul** (`support_events`) et **supports jamais supprimés**, garantis par des déclencheurs, y compris pour le serveur.
- **Codes** : 6 signes parmi 31 (2-9 et A-Z sans I, L, O), soit environ 887 millions de combinaisons, tirés du générateur cryptographique de `gen_random_uuid`. Saisie tolérante (minuscules, tiret, espace), affichage `K7M-Q2X`.
- **Résolution publique** : `resolve_support` est appelée avec la clé publique, sans clé de service. Elle ne renvoie que ce que la redirection révèle de toute façon (l'adresse de destination), et rien sur un code non attribué. C'est un écart assumé avec le schéma de phase 0, qui prévoyait la clé de service : moins d'usages de cette clé, même information exposée.
- **Quotas** : un code inconnu ou déjà pris donne la même erreur (`code_unavailable`). Au-delà du quota de l'offre (offre expirée, rétrogradation), les supports activés en dernier mènent à la page de l'entreprise et ne sont plus modifiables ; aucun support ne tombe en erreur.
- **Destination « devis »** prévue dans le modèle mais refusée jusqu'à l'étape 5.
- **Codes d'essai** (`is_test`) : tant que le domaine définitif n'est pas en place, seuls des codes d'essai sont créés, jamais imprimés pour un client (décision du fondateur du 2026-12-13).

## Conséquences
- Toute nouvelle action sur un support passe par une fonction de la base ; une écriture directe par l'API est refusée.
- La limitation du nombre d'activations par utilisateur (contre l'essai de codes au hasard) sera ajoutée avec le parcours d'activation (étape 3b).
- Le choix d'un support à garder visible au-delà du quota (`keep_visible` du schéma de phase 0) est reporté ; la règle actuelle garde les plus anciens.

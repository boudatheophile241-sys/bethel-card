# ADR 0015 — Supports : mise en œuvre (étapes 3a et 3b)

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
- **QR code** généré sur le serveur avec la bibliothèque `qrcode` (licence MIT, aucun service extérieur), en SVG pour l'imprimeur et en PNG, correction d'erreur « M ». Les fichiers ne sont servis qu'aux membres de l'entreprise du support et au personnel (lecture soumise à la RLS), jamais mis en cache.
- **Activation** : scanner un code neuf mène à `/activer/{code}` ; sans session, la connexion ramène ensuite à ce code. L'adresse de retour n'accepte que `/activer/{code}` et `/admin…` (pas de redirection ouverte).
- **Administration minimale** (`/admin/supports`) : le personnel s'identifie avec une application d'authentification (double authentification, ADR 0008), puis crée des lots et télécharge leurs QR codes. Tant que le site n'a pas son domaine définitif, les lots sont forcés en mode essai.

## Conséquences
- Toute nouvelle action sur un support passe par une fonction de la base ; une écriture directe par l'API est refusée.
- La limitation du nombre d'activations par utilisateur (contre l'essai de codes au hasard) reste à faire, avec la limitation de débit des formulaires publics (étape 5) ; le quota de l'offre en limite déjà l'effet.
- Pour accéder à l'administration, un compte doit être inscrit dans `staff_members` (rôle « opérations » ou « super admin ») : opération manuelle sur la base, journalisée dans ce document lorsqu'elle est faite.
- Le choix d'un support à garder visible au-delà du quota (`keep_visible` du schéma de phase 0) est reporté ; la règle actuelle garde les plus anciens.

## Journal des accès personnel

| Date | Base | Compte | Rôle |
|---|---|---|---|
| 2026-12-13 | test (dev) | compte du fondateur | super admin (entrée aussi dans `audit_log`, action `staff.granted`) |

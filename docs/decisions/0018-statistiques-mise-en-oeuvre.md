# ADR 0018 — Statistiques : mise en œuvre (étape 5c)

- Date : 2026-12-14
- Statut : Acceptée
- Lié à : schema-donnees.md § 11, routes.md (règles de mesure), Q 15, Q 16 ; protocole `docs/phase-1/protocole-tests-statistiques.md`

## Contexte
Le circuit scan → demande → rapport exige des chiffres fiables, séparés (consultations, interactions, demandes, conversions), par support et par canal, sans suivre les visiteurs.

## Décision
- **Mesure côté page** (`Measure`, composant client) : la consultation part une fois la page visible (`sendBeacon`), jamais pendant un préchargement. Les interactions sont reconnues à partir des liens (`wa.me`, `tel:`, `mailto:`, `contact.vcf`, `/devis`, site externe) et du bouton Partager. Aucun cookie, aucun stockage, aucun identifiant : un jeton aléatoire par page et par chargement sert seulement à ne pas compter deux fois la même action.
- **Canal** : `via` et `n=1` (posés par `/c/{code}`) sont lus puis retirés de l'adresse. QR ou NFC seulement si le code est un support actif de l'entreprise ; « lien partagé » si la page vient d'un autre site (domaine seulement) ; sinon « accès direct ». Le formulaire de devis garde `via` et `n` pour rattacher la demande à son support.
- **Filtrage côté serveur** (`/api/stats`) avant toute écriture : agents des robots et des aperçus de liens, préchargements (`Sec-Purpose`), limitation de débit (300 mesures par 10 minutes et par connexion, empreinte de l'IP). Ni l'IP ni l'agent complet ne sont gardés ; seul le type d'appareil l'est.
- **Écriture** : `record_page_event` (clé secrète). Demandes et conversions sont écrites par des déclencheurs sur `leads`, jamais par la page.
- **Tables** : `analytics_events` en ajout seul (déclencheur qui refuse modification et suppression, sauf la purge à 13 mois), `analytics_seen` (jetons, un jour), `analytics_daily` (agrégats recalculables, tâche horaire).
- **Lecture** : uniquement par `get_org_stats`, gestionnaires seulement. La fonction applique `analytics_level` (totaux ; détail par canal, bouton et support en Business ; par collaborateur en Enterprise) et `analytics_history_days`. Jours passés depuis les agrégats, jour en cours depuis les événements.

## Écarts au cadrage
- `analytics_daily` n'est pas lisible directement par les membres (le cadrage prévoyait un SELECT membre) : la fonction est le seul accès, pour que le niveau de l'offre soit vraiment appliqué côté serveur.
- `analytics_events` n'est pas encore partitionnée par mois (compatibilité avec la base de test locale) : à faire quand le volume le justifiera.

## Conséquences
- Un programme qui imite un navigateur peut envoyer de fausses mesures ; la limitation de débit en borne l'effet.
- Un retour sur une page déjà ouverte sans rechargement n'est pas recompté ; un rechargement ou un retour arrière qui recharge la page l'est.
- Le panneau « Chiffres » du tableau de bord et le bilan mensuel (`monthly_summary`) ne sont pas encore faits.

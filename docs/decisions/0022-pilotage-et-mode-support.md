# ADR 0022 — Pilotage, journal, équipe et mode support

- Date : 2026-12-31
- Statut : Acceptée
- Lié à : ADR 0007 (confidentialité des demandes), ADR 0008 (double authentification), ADR 0021 (modération)

## Contexte
L'ADR 0007 autorise l'équipe à lire les demandes d'un client seulement s'il ouvre lui-même un accès de 2 heures, avec chaque lecture journalisée. La console a aussi besoin d'une vue générale, du journal, de volumes et d'une gestion de l'équipe.

## Décision
- **Aucune politique RLS pour l'équipe sur les demandes, même pendant un accès ouvert.** Une politique ne sait pas journaliser. L'équipe lit par deux fonctions (`support_list_leads`, `support_read_lead`) qui vérifient l'accès **et** écrivent la lecture dans le journal, dans la même transaction.
- **Ouverture** : propriétaire ou administrateur de l'entreprise, page « Assistance », motif obligatoire, 2 heures, un seul accès à la fois, fermeture immédiate possible.
- **Lecture** : rôles `support` et `super_admin`, lecture seule. L'accès vaut pour l'équipe support, pas pour un agent nommé : le client ne sait pas d'avance qui l'aidera. Le journal garde l'agent.
- **Notes internes exclues** : l'équipe n'en voit que le nombre. Elles ne servent pas à dépanner.
- **Le client voit** chaque accès et chaque lecture, sans le nom de l'agent. Le journal ne contient aucune donnée du prospect.
- **Volumes et statistiques** : nombres seulement. Les volumes par statut comptent les lignes des demandes (date, statut, entreprise) dans une fonction de la base, sans renvoyer ni nom, ni coordonnée, ni message.
- **Journal** : lu dans la console par `super_admin` seulement.
- **Équipe** : gérée par `super_admin`. Le compte doit exister et avoir confirmé son adresse. Personne ne modifie son propre accès : il reste toujours un super-administrateur. Un accès retiré est désactivé, pas effacé.

## Correction
Depuis l'étape 6a, un propriétaire pouvait lire, en interrogeant directement la base, les lignes du journal écrites par l'équipe sur son entreprise : montant noté à une activation, signalement classé sans suite, identifiant technique de l'agent. Aucune page ne les affichait. La politique du journal les exclut désormais ; un test le vérifie.

## Conséquences
- Ouvrir ou recharger une page du mode support compte comme une lecture. Les liens ne sont jamais préchargés.
- Pas de demande d'accès envoyée par l'équipe : l'agent demande au client d'ouvrir la page « Assistance ».
- `/admin/utilisateurs` et `/admin/offres`, prévues au cadrage des routes, ne sont pas faites : hors du périmètre validé pour l'étape 6.

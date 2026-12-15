# ADR 0019 — Aucun paiement dans l'application : activation manuelle des offres

- Date : 2026-12-15
- Statut : Acceptée
- Remplace : la partie « paiement » de l'ADR 0010 (déclaration du client, validation, couche `PaymentProvider`, reçus)
- Lié à : CLAUDE.md § 3 (Paiement MVP), annonce `docs/phase-1/etape-6-console.md`

## Contexte
Le cadrage prévoyait que le client déclare dans l'application un paiement Orange Money, Moov Money ou virement, puis qu'un agent le valide. Le fondateur a décidé le 2026-12-15 que l'application n'est pas faite pour recevoir des paiements.

## Décision
- L'application **ne reçoit, ne déclare et ne suit aucun paiement** côté client : pas de page de paiement, pas de numéros marchands, pas de capture de reçu, pas de reçu émis.
- Bethel Digital encaisse **en dehors** (Orange Money, Moov Money, virement, espèces).
- Un agent `operations` ou `super_admin`, avec double authentification, **active ou prolonge** l'offre d'une entreprise dans la console : offre, période (mensuelle ou annuelle), date de début, motif. Il peut noter le montant encaissé, le moyen et une référence, pour le suivi interne des revenus.
- Chaque activation est une ligne d'historique (`subscription_grants`) et une entrée du journal d'audit ; une erreur se corrige par une annulation journalisée, jamais par effacement.
- La console affiche un **montant indicatif** (prix de l'offre, −20 % en annuel, prorata en cas de montée en gamme) pour aider l'agent ; il n'est jamais présenté au client comme un paiement reçu.
- Le client voit son offre, son échéance et ses droits dans `/espace/abonnement`, avec « Pour renouveler, contactez Bethel Digital » (WhatsApp).
- Inchangé : essai de 14 jours sur Business à l'inscription, rappel à J-7, délai de grâce de 7 jours, puis version minimale (contenu masqué, jamais supprimé).

## Conséquences
- Moins de code et aucune donnée de paiement des clients dans l'application.
- Le délai entre paiement et activation dépend de l'équipe : à surveiller pendant le pilote.
- Le rapprochement des encaissements (relevés Orange Money, Moov Money, banque) se fait hors de l'application.
- Les tables `payments` et `invoices` du cadrage ne sont pas créées. Un agrégateur de paiement reste possible plus tard ; il ferait l'objet d'une nouvelle décision.

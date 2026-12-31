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

## Mise en œuvre (étape 6a, 2026-12-15)
- Migration `20261215000100_abonnements.sql` : `subscription_grants` (historique, lisible par l'équipe seulement), `subscription_quote`, `grant_subscription`, `revoke_subscription_grant`, `admin_list_organizations`, `admin_organization`, `get_my_subscription`, mise à jour horaire des états (`refresh_subscription_statuses`).
- **Deux temps dans la console** : l'agent voit d'abord la nature (nouvelle période, prolongation, montée en gamme), les dates et le montant indicatif, puis confirme avec le moyen, le montant encaissé, la référence et le motif. La confirmation porte la situation affichée (nature, abonnement payé en cours, début de période) : si elle a changé (double clic, autre agent) ou si l'aperçu date de plus d'une heure, la base refuse. Corrigé le 2026-12-31 (`20261231000100_apercu_activation.sql`) : l'échéance était comparée à la microseconde près, ce qui refusait toute nouvelle période et toute montée en gamme.
- **Offert** : 0 FCFA encaissé est noté, le montant indicatif reste visible.
- **Règles** : même offre → prolongation à partir de l'échéance (même pendant les 7 jours de grâce) ; offre plus chère → immédiate, valeur des jours restants déduite (prix mensuel × 12 / 365 ou prix annuel / 365, par jour) ; offre moins chère → refusée tant que la période payée court ; essai ou version minimale → nouvelle période dès maintenant.
- **Annulation** : seulement la dernière activation d'une entreprise ; l'abonnement revient à son état d'avant, la ligne reste avec son motif.
- **Rôles** : activer et annuler, `operations` et `super_admin` avec double authentification ; lire la liste et les fiches, toute l'équipe ; le client lit son offre, son échéance et l'historique (sans montant, moyen, référence, note ni agent).
- **Page publique** : mise à jour immédiate après une activation ou une annulation (étiquette de cache de l'entreprise).
- **Rappel avant échéance** : bandeau dans « Abonnement » à 7 jours de la fin d'accès. Le rappel par e-mail viendra avec l'envoi réel des e-mails.
- Variable `BETHEL_WHATSAPP` (facultative) : bouton « Écrire à Bethel Digital » dans « Abonnement ».

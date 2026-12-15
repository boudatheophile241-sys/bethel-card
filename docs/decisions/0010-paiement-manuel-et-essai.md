# ADR 0010 — Paiement manuel, essai gratuit, montée en gamme

- Date : 2026-12-12
- Statut : Acceptée ; partie « paiement » remplacée par l'ADR 0019 (2026-12-15)
- Questions de phase 0 : Q 1, Q 5 (prorata), Q 22

## Contexte
En MVP, les paiements par Orange Money, Moov Money ou virement sont validés manuellement par Bethel Digital, avec activation immédiate. Un agrégateur viendra ensuite. L'essai gratuit de 14 jours était « à confirmer ». La maquette Abonnement affichait un moyen de paiement enregistré, ce qui laissait croire à un renouvellement automatique.

## Décision
- **Déclaration puis validation :** le client déclare son paiement (numéro, référence de transaction, capture facultative). Un agent `operations` ou `super_admin` vérifie sur le compte marchand et valide ; la validation crée ou prolonge l'abonnement, émet la facture, journalise et notifie, dans une seule transaction. Le client voit « En validation » jusque-là.
- **Couche « fournisseur de paiement » :** interface `PaymentProvider` côté serveur ; implémentation MVP `ManualProvider`.
- **Montant attendu** toujours calculé par le serveur à partir de `plans`, jamais fourni par le client.
- **Essai gratuit :** 14 jours sur **Business**, sans moyen de paiement ; ensuite, version minimale si rien n'est payé. Un seul essai par organisation et par numéro WhatsApp.
- **Montée en gamme :** immédiate après validation ; le client paie la différence au prorata des jours restants. **Descente :** à l'échéance.
- **Numéro mémorisé :** libellé « Numéro utilisé pour vos paiements », simple préremplissage ; aucun renouvellement automatique.

## Conséquences
- La validation manuelle crée un délai entre le paiement et l'activation : il faut une notification à l'équipe pour chaque déclaration et un objectif de délai de traitement.
- Le calcul du prorata doit être testé (bornes, années bissextiles, passage mensuel → annuel).
- Aucune interface ne doit présenter une déclaration comme un paiement reçu.

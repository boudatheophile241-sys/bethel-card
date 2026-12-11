# ADR 0002 — Offres : page entreprise pour tous, quotas, routage, fonctions non construites masquées

- Date : 2026-12-12
- Statut : Acceptée
- Questions de phase 0 : Q 2, Q 6, Q 14 ; règle d'affichage des phases ultérieures

## Contexte
La maquette Tarifs présentait Starter comme « 1 profil professionnel », ce qui rapproche le produit de la carte de visite personnelle du concurrent, contrairement au principe « l'entreprise d'abord ». Elle réservait le routage des demandes à Enterprise, alors qu'il fait partie de la différenciation. Elle vendait enfin dans Enterprise le domaine personnalisé et l'API, prévus en phase 3.

## Décision
- **Chaque offre a une page entreprise.** Starter = page entreprise + 1 fiche ; Business = 5 fiches ; Enterprise = illimité.
- **Routage des demandes** au responsable du service **dès Business**. Enterprise ajoute les statistiques par collaborateur, le transfert de cartes entre collaborateurs et le modèle d'équipe.
- **Enterprise** : 20 000 FCFA est un prix d'entrée ; devis sur mesure au-delà de 30 collaborateurs, appliqué par dérogations. Domaine personnalisé et API **retirés** (phase 3).
- **Règle d'affichage :** une fonction de phase 2 ou 3 n'apparaît ni dans le produit, ni dans les menus, ni sur la page Tarifs tant qu'elle n'est pas construite (boutique, commandes, kit d'impression, rapport WhatsApp, témoignages, comptes collaborateurs…).
- Les droits sont stockés dans `plan_entitlements` et lus par `private.entitlement()`. La matrice complète est dans `docs/phase-0/droits-par-offre.md`.

## Conséquences
- La page Tarifs et les maquettes Tarifs et Abonnement doivent être réécrites dans ce sens.
- Starter reste une vraie offre d'entreprise : la différence avec Business porte sur l'équipe, le routage, les blocs avancés et le détail des statistiques.
- Pas de « bientôt disponible » dans le produit : moins de promesses à tenir, mais le commercial doit présenter la feuille de route oralement.

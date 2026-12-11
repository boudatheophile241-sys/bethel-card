# ADR 0007 — Confidentialité des demandes et mode support

- Date : 2026-12-12
- Statut : Acceptée
- Questions de phase 0 : Q 18

## Contexte
CLAUDE.md interdit à l'administration l'accès au contenu des demandes des clients, sauf en « mode support » volontaire et journalisé. La maquette de la console contenait pourtant une entrée « Prospects ».

## Décision
- **Aucune politique RLS** ne donne au staff Bethel Digital l'accès aux tables `leads`, `lead_notes` et `lead_events`, sauf pendant une session de mode support.
- **Mode support :** c'est le **client** qui l'ouvre depuis ses paramètres, avec un motif, pour **2 heures**. Chaque lecture faite pendant la session est écrite dans le journal d'audit, que le client peut consulter.
- **Console :** l'entrée « Prospects » devient **« Volume de demandes »** : nombres de demandes par jour, organisation, offre et statut, **sans aucun contenu ni coordonnée**.

## Conséquences
- Le support client ne peut pas « regarder » une demande sans l'accord explicite du client : les procédures de support doivent en tenir compte.
- Un test automatique vérifie qu'un staff sans session ne lit aucune demande, et qu'avec une session la lecture est journalisée.
- Les agrégats de volume sont calculés à partir des tables d'événements et d'agrégats, pas en lisant les demandes.

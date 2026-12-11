# ADR 0004 — Publication : mise en page versionnée, statut par élément

- Date : 2026-12-12
- Statut : Acceptée
- Questions de phase 0 : Q 12, Q 13

## Contexte
CLAUDE.md demande deux choses qui se rencontrent : des tables réelles pour les contenus qu'on cherche, trie ou compte (services, réalisations, membres), et un brouillon séparé de la version publiée. Si un bloc lit directement une table, une modification apparaît en ligne sans passer par « Publier ». Doubler chaque table d'une version brouillon serait fidèle, mais beaucoup plus complexe.

## Décision
- **Mise en page et style** (ordre des blocs, réglages, thème) : brouillon unique enregistré automatiquement (`page_drafts`), versions publiées immuables (`page_versions`). Ils ne changent en ligne qu'au clic sur « Publier ».
- **Éléments** (services, réalisations, produits, fiches collaborateurs) : chacun a un statut **Publié / Brouillon** (`publication_status`). Un élément publié est visible dès son enregistrement ; pour le retravailler sans qu'il soit visible, on le repasse en brouillon.
- L'interface l'explique clairement à l'utilisateur.
- **Fiche collaborateur :** gabarit fixe qui reprend le thème de l'entreprise, hors Studio. Une fiche en brouillon n'est pas accessible publiquement.

## Conséquences
- Pas de table « brouillon » parallèle : schéma plus simple, requêtes plus simples.
- Un utilisateur peut publier un service par erreur : le statut doit être visible partout (listes, éditeur) et le passage en Publié doit être explicite.
- Le cache de la page publique est revalidé à chaque publication de la mise en page **et** à chaque changement d'un élément publié.

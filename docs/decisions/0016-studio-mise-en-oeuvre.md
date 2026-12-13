# ADR 0016 — Studio : mise en œuvre (étape 4a)

- Date : 2026-12-13
- Statut : Acceptée
- Complète : ADR 0004 (publication) et ADR 0005 (blocs et thèmes)

## Contexte
L'ADR 0004 fixe la séparation entre brouillon et version publiée, et l'ADR 0005 la liste des blocs et des thèmes. Il restait à décider :
- comment stocker et faire respecter ces règles ;
- comment passer d'une page à l'ordre fixe à une page composée de blocs, sans changer les pages existantes.

## Décision
- **Trois tables :**
  - `pages` : une page entreprise par organisation, plus le type `profile` prévu ;
  - `page_drafts` : un brouillon par page, avec un compteur de révisions contre l'écrasement entre deux onglets ;
  - `page_versions` : versions publiées, immuables, garanti par un déclencheur, y compris pour le serveur.
  - La version en ligne appartient forcément à la même page (clé étrangère composée).
- **Lecture** réservée aux membres de l'entreprise et au personnel. **Écriture** uniquement par des fonctions de la base (étape 4b), qui contrôlent les droits, comme pour les supports (ADR 0015).
- **Lecture publique** : `get_public_page` ajoute la mise en page publiée, sans les blocs masqués ni ceux que l'offre n'inclut pas.
  - Le filtrage par offre est fait dans la base, à un seul endroit et testé.
  - Un bloc hors offre reste dans le document et réapparaît si l'offre le permet de nouveau.
- **Rien de publié → mise en page par défaut**, définie dans le code (`src/lib/studio/defaults.ts`) et identique à la page de l'étape 2.
  - Pas de reprise des données : aucune version n'est créée d'office pour les entreprises existantes.
  - La première version naîtra de la première publication dans le Studio.
  - Différence avec l'annonce de l'étape 4 : même résultat pour les visiteurs, sans écrire de version qui n'a jamais été publiée par le client.
- **Schéma Zod** (`src/lib/studio/schema.ts`), version 1 :
  - blocs typés, avec réglages par défaut ;
  - En-tête et Barre d'actions fixes en tête et jamais masqués ;
  - blocs uniques ;
  - liens `https` seulement ;
  - couleur libre refusée si le texte blanc y est illisible (ratio 4,5:1).
  - Ajouter un bloc ou un réglage avec valeur par défaut ne change pas la version ; une modification incompatible passe à la version 2 avec une fonction de migration testée.
- **Rendu tolérant** : la page publique relit la version avec le schéma. Un bloc inconnu ou abîmé est ignoré au lieu de casser la page.
- **Un composant par bloc** (`src/components/public/blocks.tsx`), réutilisé par l'aperçu du Studio.
- **Disposition** :
  - sur téléphone, les blocs suivent l'ordre choisi ;
  - sur ordinateur, « Demande de devis » et « Infos pratiques » vont dans la colonne de contact, à droite ;
  - les infos pratiques sont donc écrites deux fois dans le HTML, une version visible selon la largeur d'écran (quelques centaines d'octets).

## Conséquences
- En Starter, les blocs Équipe et Produits ne sont plus affichés (ADR 0005). Les fiches restent accessibles à leur propre adresse. Aucune entreprise réelle n'est concernée à ce jour.
- Le thème est enregistré mais pas encore appliqué à l'affichage : il le sera avec l'éditeur (4b).
- Les blocs Galerie, Vidéo, Documents, Texte et bouton et Rendez-vous, ainsi que les blocs multiples, arrivent en 4c.

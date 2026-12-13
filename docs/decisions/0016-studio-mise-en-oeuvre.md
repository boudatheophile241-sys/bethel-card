# ADR 0016 — Studio : mise en œuvre (étapes 4a et 4b)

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

### Étape 4b : éditeur

- **Écriture par trois fonctions de la base**, réservées au propriétaire et aux administrateurs :
  - `save_page_draft` : crée la page au premier enregistrement ;
  - `publish_page` : publie la révision exacte que le serveur vient de valider, et l'inscrit au journal d'audit ;
  - `restore_page_version` : copie une version dans le brouillon.
- **Verrou optimiste.** Chaque écriture donne la révision qu'elle a lue. Si le brouillon a changé entre-temps, l'écriture est refusée et l'utilisateur est invité à recharger, au lieu d'écraser.
- **Pas de clé de service.** Un administrateur qui appellerait ces fonctions directement, sans passer par l'écran, ne peut ni casser la page ni dépasser son offre :
  - le rendu relit le document avec le schéma ;
  - le rendu applique les droits de l'offre : blocs permis, niveau de thème (`theme_level`), retrait de la mention (`remove_branding`).
- **Droits vérifiés à l'enregistrement** (`src/lib/studio/rights.ts`). On refuse d'ajouter ou de modifier un élément hors offre ; ce qui existe déjà après une rétrogradation est conservé.
- **Restauration.**
  - Revenir à la version en ligne (annuler ses modifications) est permis à toutes les offres.
  - Reprendre une version plus ancienne demande `version_history` (Business et Enterprise).
- **Aperçu** à l'adresse `/apercu`, réservée et non indexée.
  - Il utilise le même rendu que la page publique, avec la mise en page du brouillon et les contenus publiés.
  - Il s'affiche dans un cadre de l'écran Studio, en largeur téléphone (375 px) ou ordinateur (1 280 px réduite).
- **Thème appliqué en 4b** : la couleur principale, par des variables CSS qui remplacent le vert (avec ses teintes foncée et claire), et la mention « Page créée avec Bethel Card ».
  - Le badge « entreprise vérifiée » garde les couleurs Bethel, quel que soit le thème.
  - Fonds, polices, arrondis et densité sont enregistrables mais pas encore appliqués ; l'écran le dit. Ils arrivent en 4c.

## Conséquences
- En Starter, les blocs Équipe et Produits ne sont plus affichés (ADR 0005). Les fiches restent accessibles à leur propre adresse. Aucune entreprise réelle n'est concernée à ce jour.
- Les fiches collaborateurs et la page « Réalisations » ne reprennent pas encore la couleur de l'entreprise (4c).
- Les blocs Galerie, Vidéo, Documents, Texte et bouton et Rendez-vous, ainsi que les blocs multiples, arrivent en 4c.

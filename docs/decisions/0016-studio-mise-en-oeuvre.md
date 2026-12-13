# ADR 0016 — Studio : mise en œuvre (étapes 4a, 4b et 4c)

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

### Étape 4c : thème complet, blocs restants, modèles

- **Thème complet, par variables CSS** posées sur une enveloppe commune (`ThemeRoot`) : page entreprise, fiches collaborateurs et réalisations.
  - Fond : clair, blanc ou sombre (Nuit). En sombre, la teinte « foncée » de la couleur principale devient une teinte claire ; un test vérifie le contraste AA de chaque couleur proposée sur chaque fond. La couleur Nuit sur fond sombre est remplacée par le vert Bethel.
  - Police des titres : Poppins, Merriweather ou DM Sans (studio-v1 § 4). Auto-hébergées, jamais préchargées : seule une page qui les utilise les télécharge.
  - Coins (rayons des cartes) et espacement entre les sections.
- **Cinq blocs** : Galerie, Vidéo et Texte et bouton (plusieurs exemplaires possibles), Documents et Rendez-vous (un seul).
  - Liens : `https` seulement ; un champ vide est accepté dans le brouillon, le bloc ne s'affiche alors pas.
  - Texte et bouton : texte simple (600 caractères, sans mise en forme ni HTML), bouton devis, WhatsApp, appel ou lien.
  - Vidéo : YouTube ou Facebook. Rien n'est demandé à YouTube avant le clic du visiteur ; le lecteur est celui de `youtube-nocookie.com`. Facebook n'a pas de lecteur sans traceur : un bouton ouvre la vidéo chez Facebook.
  - Rendez-vous : un bouton vers l'outil externe, sans intégration.
- **Fichiers** (Galerie, Documents) : envoyés par une action serveur, réservés à Business et Enterprise.
  - Photos : traitées comme les autres images (réduites en WebP).
  - PDF : 10 Mo au plus, type réel contrôlé (signature `%PDF-`), téléchargés et non affichés dans le navigateur (`?download=nom.pdf`).
  - La base accepte désormais `application/pdf` (type « document ») et contrôle **l'espace de stockage de l'offre** (`storage_mb`) à chaque envoi. Une entreprise sans offre active ne peut plus envoyer de fichier.
  - La page publique ne reçoit que les médias de l'entreprise, non supprimés, cités par sa mise en page publiée (`layout_media`).
- **Droits.** En Starter, un bloc Business déjà présent (après rétrogradation) peut être déplacé ou masqué, mais ni modifié ni dupliqué.
- **Modèles de départ** dans le Studio (« Partir d'un modèle ») : Entreprise de services, Vitrine visuelle, Contact express. Ce sont des ordres de blocs ; les blocs déjà présents gardent leurs réglages, les autres sont retirés de la page (aucune donnée supprimée). Rien ne change en ligne avant « Publier ».

### Reporté, en connaissance de cause

- Options de style par bloc (fond teinté, alignement) et dispositions de galerie (carrousel, mosaïque) : la grille suffit pour le pilote.
- Couleur proposée à partir du logo.
- Médiathèque : un fichier retiré d'un bloc reste stocké et compte dans l'espace de l'offre, jusqu'à un écran de gestion des fichiers.
- Détection automatique des liens suspects (étape 6).

## Conséquences
- En Starter, les blocs Équipe et Produits ne sont plus affichés (ADR 0005). Les fiches restent accessibles à leur propre adresse. Aucune entreprise réelle n'est concernée à ce jour.
- Les fiches collaborateurs et les pages « Réalisations » reprennent le thème de l'entreprise (4c).
- Le critère de sortie de l'étape 4 (« un non-technicien crée une belle page sans aide ») reste à vérifier avec la personne d'AGM Énergie.

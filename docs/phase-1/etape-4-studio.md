# Étape 4 — Studio v1 : annonce

- Date : 2026-12-13
- Branche : `etape-4-studio` (partie de `etape-3-supports`)
- Cadrage : `docs/phase-0/studio-v1.md`, ADR 0004 (publication) et ADR 0005 (blocs et thèmes)
- Critère de sortie (CLAUDE.md) : **un non-technicien crée une belle page sans aide.**

## Où en sont les étapes précédentes

| Point | État |
|---|---|
| Étape 2 : vCard sur Android | à faire |
| Étape 2 : vitesse en 3G simulée (environ 4,5 s, cible 3 s) | à reprendre |
| Étape 2 : vrai contenu AGM | à fournir |
| Étape 3c : essai sur une vraie carte NFC | en attente des cartes (décision du fondateur du 2026-12-13 : continuer sans) |

Le changement de destination sans réimpression est déjà validé par logiciel (code `TESTA2`). Seul l'essai physique reste ouvert.

## Objectif

Aujourd'hui, la page publique a un ordre de sections fixe, écrit dans le code. Le Studio permet au client de :
- choisir ses blocs, les ordonner, les masquer ;
- régler leur présentation et le thème de la page (couleur, police, fond) ;
- voir un aperçu ;
- publier quand il est prêt.

La page en ligne ne change qu'au clic sur « Publier ». Les services, réalisations, produits et fiches gardent leur propre statut Publié / Brouillon (ADR 0004).

## Découpage proposé

| Partie | Contenu | Point de contrôle |
|---|---|---|
| **4a. Socle** | Tables `pages`, `page_drafts`, `page_versions` (RLS, versions immuables) ; schéma Zod des blocs et du thème, avec numéro de version ; la page publique est rendue **à partir de la version publiée** ; chaque entreprise existante reçoit une première version identique à sa page actuelle | Tests RLS et de schéma au vert ; la page AGM est identique avant et après |
| **4b. Éditeur** | Écran Studio dans l'espace : liste des blocs, monter et descendre, masquer, ajouter et retirer, réglages de chaque bloc, thème, enregistrement automatique, aperçu mobile et ordinateur, publication, historique des versions | Une page modifiée puis publiée change en ligne ; le brouillon ne se voit pas |
| **4c. Blocs restants et modèles** | Galerie, Vidéo (image puis lecteur au clic), Documents (PDF), Texte et bouton, Rendez-vous ; les 3 modèles de départ ; polices auto-hébergées | Essai avec un non-technicien |

Les blocs de 4a reprennent ce qui existe déjà : En-tête, Barre d'actions, Présentation, Services, Produits, Réalisations, Équipe, Infos pratiques et Réseaux sociaux.

Le bloc « Demande de devis » garde son comportement actuel (WhatsApp prérempli) jusqu'à l'étape 5, qui apportera le formulaire, le captcha et le relais.

## Décisions prises (techniques, conformes au cadrage)

- **Même rendu partout** : l'aperçu du Studio et la page publique utilisent les mêmes composants.
- **Écritures par actions serveur validées.** La publication valide le document complet, contrôle les liens (`https`, `tel`, `mailto`, `wa.me`), crée une version, puis revalide le cache de la page.
- **Droits par offre vérifiés côté serveur.**
  - Starter : blocs essentiels et 5 couleurs.
  - Business et Enterprise : tous les blocs et le thème complet.
  - Après une rétrogradation, un bloc non inclus reste dans le document mais n'est plus affiché.
- **Verrou optimiste** : si deux onglets modifient la même page, le second est prévenu au lieu d'écraser le premier.
- **Contraste vérifié automatiquement** pour toute couleur choisie.
- **Pas de HTML** : le texte enrichi (paragraphes, gras, listes) est stocké en structure.
- **Pages existantes** : la première version reprend l'ordre actuel, sans changement visible pour les visiteurs.

## Décisions à valider par le fondateur

1. **Le découpage 4a, 4b, 4c** ci-dessus.
2. **Réordonner les blocs** : boutons « monter » et « descendre » d'abord, ou glisser-déposer dès le départ.
   - Les boutons sont simples et fiables au doigt sur téléphone.
   - Le glisser-déposer demande une bibliothèque de plus.
3. **Le testeur du critère de sortie** : qui sera la personne non technique qui crée une page sans aide ?

## Décisions du fondateur (2026-12-13)

1. Découpage validé : 4a, puis 4b, puis 4c, chacune vérifiée avant la suivante.
2. Réordonner : boutons « monter » et « descendre » ; glisser-déposer plus tard si les essais le demandent.
3. Testeur du critère de sortie : une personne d'AGM Énergie, sur sa vraie page.

## Avancement

| Partie | État |
|---|---|
| 4a | faite le 2026-12-13 : tables et tests (17 assertions), schéma et tests (13), page publique rendue par blocs, page AGM identique (mêmes sections, textes et liens) |
| 4b | faite le 2026-12-13 : écran Studio (ordre, masquage, ajout et retrait, réglages, couleur, mention, aperçu téléphone et ordinateur, enregistrement automatique, publication, historique) ; base : 21 assertions ; parcours complet essayé sur la page AGM, remise ensuite dans son état d'origine (version 2) |
| 4c | faite le 2026-12-13 : thème complet (fonds, polices, coins, espacement) sur la page, les fiches et les réalisations ; blocs Galerie, Vidéo, Documents, Texte et bouton, Rendez-vous ; envoi de photos et de PDF ; espace de stockage de l'offre contrôlé ; trois modèles de départ ; base : 9 assertions de plus (014) ; essai complet sur la page AGM, remise ensuite dans son état d'origine (version 4). Reste : l'essai avec la personne d'AGM Énergie |

## Fichiers prévus

- `supabase/migrations/…_studio.sql` et `supabase/tests/012_studio_test.sql`
- `src/lib/studio/` : schémas des blocs et du thème, contraste, migration de schéma, valeurs par défaut
- `src/components/public/blocks/` : un composant par bloc, partagé entre la page publique et l'aperçu
- `src/app/[entreprise]/page.tsx` : rendu à partir de la version publiée
- `src/app/espace/studio/` : éditeur, aperçu, actions serveur
- ADR 0016 : mise en œuvre du Studio

## Tests

- **RLS**
  - Un membre lit son brouillon ; un éditeur le modifie ; une autre entreprise ne voit rien.
  - Les versions publiées ne peuvent être ni modifiées ni supprimées.
- **Schéma**
  - Un document valide passe ; un bloc inconnu, un lien `javascript:` ou une couleur illisible sont refusés.
  - Le passage d'une version de schéma à la suivante est testé.
- **Règles d'offre** : un bloc réservé à Business est refusé en Starter, et n'est pas affiché après une rétrogradation.
- **Navigateur**
  - On modifie, l'aperçu change, la page en ligne ne change pas.
  - On publie, la page en ligne change.
  - Les écrans sont vérifiés à 375 px et sur ordinateur.

## Résultat attendu

Le client compose sa page depuis son téléphone, la voit avant de la publier, et ne peut pas la rendre illisible ni dangereuse.

## Risques

- **Taille de l'étape.** C'est la plus grosse de la phase 1, d'où le découpage en trois parties, chacune vérifiable.
- **Régression de la page publique** pendant le passage au rendu par blocs. Parade : la page AGM est comparée avant et après.
- **Poids des polices** supplémentaires. Elles sont auto-hébergées, limitées à deux graisses et chargées seulement si le thème les utilise.
- **Le critère de sortie** dépend d'un vrai essai humain : il ne peut pas être validé par des tests automatiques.

# Bethel Studio v1 — blocs, champs et options de style

> Document de cadrage. Sources : CLAUDE.md (§ 4 « Studio », étapes 2 et 4 de la phase 1) et la maquette « Studio » des écrans de référence.
> Les points marqués **[Q n]** renvoient au registre des décisions `questions.md` (décision détaillée dans `docs/decisions/`).

## 1. Principes

1. **Blocs typés, pas de mise en page libre.** Le client choisit des blocs, les ordonne, les masque et règle des options fermées. Pas de positionnement libre, pas de HTML, pas de CSS, pas de JavaScript.
2. **Structure versionnée.** Le document de page (`page_drafts.blocks`) suit un schéma Zod partagé, avec un `schema_version`. Toute évolution du schéma s'accompagne d'une fonction de migration `vN → vN+1`, testée.
3. **Brouillon ≠ publié.** Enregistrement automatique du brouillon. La page en ligne ne change qu'au clic sur « Publier » (texte de la maquette : « Votre page en ligne ne change qu'au moment de publier »).
4. **Les données tabulaires ont leurs tables.** Services, réalisations, membres et produits sont stockés dans leurs tables. Le bloc ne contient que la **sélection, l'ordre d'affichage et la présentation**. Chaque élément a son propre statut **Publié / Brouillon** : seul un élément publié apparaît sur la page, et une modification d'un élément publié est visible tout de suite. La mise en page et le style, eux, attendent « Publier » **[Q 13]**. L'interface le dit clairement : « Les services, réalisations, produits et membres publiés sont visibles dès leur enregistrement. La mise en page change au moment de publier. »
5. **Le style passe par des thèmes et des tokens.** Les options de style sont des valeurs d'une liste fermée, traduites en variables CSS au rendu.
6. **Contraste vérifié automatiquement.** Toute combinaison couleur + fond est contrôlée (AA, ratio 4,5:1 pour le texte). Une combinaison illisible est refusée ou corrigée automatiquement (texte clair ou foncé), avec le message « Contraste vérifié · lisible ».
7. **Mobile d'abord.** Chaque bloc est conçu pour 360 px, puis s'élargit. Aperçu mobile et ordinateur dans le Studio.
8. **Liens contrôlés.** Seuls `https:`, `tel:`, `mailto:` et `https://wa.me/` sont acceptés, validés à l'enregistrement et à la publication.
9. **Légèreté.** Pas d'intégration tierce chargée par défaut (pas d'iframe YouTube ou Google Maps au chargement), pour la vitesse en 3G et l'absence de traceur.

## 2. Structure du document de page

```ts
PageDocument = {
  schemaVersion: 1,
  theme: Theme,                 // § 4
  blocks: Block[]               // ordre = ordre d'affichage
}

Block = {
  id: string,                   // identifiant stable (nanoid)
  type: BlockType,
  hidden: boolean,              // « Afficher ce bloc »
  title?: string,               // « Titre du bloc », 60 caractères max
  intro?: string,               // « Texte d'introduction », 240 caractères max
  style: BlockStyle,            // § 5
  settings: { ... }             // propre à chaque type (§ 3)
}
```

Blocs **fixes** : En-tête et Barre d'actions sont toujours présents, toujours en premier. On peut régler leur style, pas les supprimer ni les déplacer. Le pied de page est fixe et hors Studio.

## 3. Catalogue des blocs v1

Légende colonne « Offre » : **S** = Starter, **B** = Business, **E** = Enterprise. « Essentiel » = disponible dès Starter (droit `studio_blocks = essentials`). Répartition validée **[Q 10]**.

| # | Bloc | Rôle | Fixe | Unique | Offre | Données |
|---|---|---|---|---|---|---|
| 1 | En-tête | Identité de l'entreprise | oui | oui | S B E | `organizations` |
| 2 | Barre d'actions | WhatsApp, appel, devis, enregistrer le contact | oui | oui | S B E | `organizations` |
| 3 | Présentation | Texte « Qui sommes-nous » | non | oui | S B E | bloc |
| 4 | Services | Liste des services, bouton de devis par service | non | oui | S B E | `services` |
| 5 | Réalisations | Projets avec filtre par catégorie | non | oui | S B E (quota) | `projects` |
| 6 | Équipe | Membres par département | non | oui | B E | `member_profiles`, `departments` |
| 7 | Demande de devis | Formulaire de demande (simple en Starter, routé au responsable dès Business) | non | oui | S B E **[Q 3]** | `services`, `leads` |
| 8 | Infos pratiques | Adresse, horaires, localisation | non | oui | S B E | `organizations` + bloc |
| 9 | Galerie | Images sans fiche projet | non | non | B E | `media` + bloc |
| 10 | Vidéo | Vidéo de présentation (lien) | non | non | B E | bloc |
| 11 | Réseaux sociaux | Liens vers les comptes | non | oui | S B E | bloc |
| 12 | Documents | Brochure, catalogue, plaquette PDF | non | oui | B E | `media` + bloc |
| 13 | Texte et bouton | Paragraphe libre + un bouton d'action | non | non | B E | bloc |
| 14 | Produits | Catalogue sans panier ; chaque produit renvoie au devis ou à WhatsApp | non | oui | B E | `products` |
| 15 | Rendez-vous | Bouton vers un outil de réservation externe | non | oui | B E | bloc |

Décisions sur la bibliothèque de la maquette **[Q 9]** :
- **Équipe** : absent de la bibliothèque de la maquette, ajouté (il est au cœur de la promesse).
- **Produits** : retenu en v1, sans panier ni paiement (la boutique de supports reste en phase 2).
- **Prise de rendez-vous** : retenu en v1 sous la forme d'un **lien externe**, sans agenda intégré.
- **Témoignages** : phase 2, sous la forme d'« avis clients vérifiés ». Non affiché dans le produit d'ici là.
- **Formulaire de contact** : fusionné avec « Demande de devis » (un seul circuit scan → demande → rapport).

### 3.1 En-tête *(fixe)*

| Champ | Type | Contraintes |
|---|---|---|
| Nom de l'entreprise | lien `organizations.name` | modifiable dans les paramètres |
| Accroche | `organizations.tagline` | 80 caractères |
| Description courte | `organizations.description` | 200 caractères |
| Logo | média image | carré, 512 px minimum, PNG, JPG ou WebP |
| Photo de couverture | média image | 1600 × 900 recommandé, facultative |
| Ville | `organizations.city` | |
| Badge « Entreprise vérifiée » | calculé | affiché seulement si `verification_status = verified`, non modifiable |
| Statut d'ouverture | calculé depuis les horaires | « Ouvert maintenant · ferme à 18 h », masquable |

Options : `layout` = `cover` (photo de couverture + logo), `compact` (logo + nom, sans photo) ; `showOpenStatus` (oui/non) ; fond (§ 5).

### 3.2 Barre d'actions *(fixe)*

| Champ | Type | Contraintes |
|---|---|---|
| Boutons affichés | liste ordonnée parmi `whatsapp`, `call`, `quote`, `website`, `email` | 2 à 4 boutons, WhatsApp et Appel par défaut |
| Bouton principal | un des boutons | un seul bouton principal par écran (règle d'identité) |
| Message WhatsApp prérempli | texte | 160 caractères, « Bonjour, je vous contacte depuis votre page Bethel Card. » |
| Enregistrer le contact | toujours présent | génère la vCard de l'entreprise |
| Barre collante en bas sur mobile | oui/non | oui par défaut (maquette : WhatsApp + Demander un devis) |

WhatsApp garde sa couleur `#25D366` avec un texte `#0B2E18`, quel que soit le thème.

### 3.3 Présentation

| Champ | Type | Contraintes |
|---|---|---|
| Titre | texte | « Qui sommes-nous » par défaut |
| Texte | texte riche **limité** : paragraphes, gras, listes à puces | 1 500 caractères, stocké en structure (pas en HTML) |
| Image | média, facultative | |
| Chiffres clés | 0 à 4 paires (valeur, libellé) | « 15 ans », « 300 forages » ; saisis par le client, jamais inventés par la plateforme |

Options : position de l'image (`top`, `side` sur ordinateur, `none`).

### 3.4 Services

| Champ | Type | Contraintes |
|---|---|---|
| Titre, introduction | texte | |
| Services affichés | `all` ou sélection ordonnée d'identifiants `services` | |
| Afficher le prix indicatif | oui/non | utilise `services.price_label` |
| Bouton par service | `quote` (ouvre le formulaire avec le service présélectionné), `whatsapp`, `call`, `link`, `none` | maquette : « Ouvrir le formulaire de devis / Écrire sur WhatsApp / Appeler / Ouvrir un lien » |

Fiche service (dans l'écran Services, pas dans le bloc) : titre, description (300 caractères), icône (jeu fermé), image facultative, prix indicatif, responsable des demandes, visible.
Options : `layout` = `list`, `grid` (2 colonnes), `cards` ; icônes affichées oui/non.

### 3.5 Réalisations

| Champ | Type | Contraintes |
|---|---|---|
| Titre, introduction | texte | |
| Filtre par catégorie | oui/non | catégories issues de `projects.category` |
| Nombre affiché avant « Voir tout » | 3, 6, 9 | « Voir tout » ouvre `/{entreprise}/realisations` |
| Sélection | `latest` ou sélection ordonnée | |

Fiche réalisation : titre, catégorie, service lié, lieu, date, description (800 caractères), photo de couverture, jusqu'à 12 photos.
Quota : 6 réalisations visibles en Starter (droit `max_projects`). Les suivantes sont conservées et masquées.
Options : `layout` = `grid`, `carousel`, `list`.

### 3.6 Équipe

| Champ | Type | Contraintes |
|---|---|---|
| Titre, introduction | texte | « Notre équipe » |
| Regrouper par département | oui/non | |
| Membres affichés | `all_public` ou sélection | fiches `is_public` et `active` uniquement |
| Contenu de la carte membre | photo, nom, fonction ; téléphone selon `show_member_phones` | |
| Lien vers la fiche | oui/non | ouvre `/{entreprise}/{membre}` si la fiche a sa page |

Options : `layout` = `grid`, `list` ; forme de la photo (`round`, `square`).

### 3.7 Demande de devis

| Champ | Type | Contraintes |
|---|---|---|
| Titre, introduction | texte | « Réponse habituelle sous 24 h. Votre demande va directement à la bonne personne. » |
| Services proposés | services visibles | le choix du service détermine le responsable |
| Champs du formulaire | nom (obligatoire), numéro WhatsApp (obligatoire), localité, besoin (obligatoire), e-mail (facultatif) | liste **fixe** en v1 (pas de champ personnalisé) |
| Mention de confidentialité | fixe | « Vos coordonnées sont transmises uniquement à cette entreprise. » |
| Après envoi | fixe | écran de confirmation + « Continuer sur WhatsApp » |

Protections (non réglables) : captcha (Turnstile), limitation de débit, consentement, contrôle du numéro, longueur des champs.
Options : `display` = `inline` (formulaire dans la page), `button` (bouton qui ouvre `/{entreprise}/devis`).

Comportement selon l'offre **[Q 3] [Q 14]** :

| | Starter | Business et Enterprise |
|---|---|---|
| Choix du service | oui | oui |
| Destinataire | l'organisation (e-mail de l'organisation, notification dans l'application) | le **responsable du service** (e-mail + notification), à défaut l'organisation |
| Lien WhatsApp après envoi | vers le WhatsApp de l'entreprise, message prérempli | vers le WhatsApp du responsable, message prérempli |
| Statuts, notes, relance 24 h | non | oui |

En MVP, aucun message WhatsApp ne part automatiquement : le visiteur peut continuer sur WhatsApp par un lien `wa.me`, et l'entreprise reçoit un e-mail qui contient un lien `wa.me` pour répondre.
Tant que l'adresse e-mail du propriétaire n'est pas confirmée, le bloc affiche seulement les boutons WhatsApp et Appel **[Q 25]**.

### 3.8 Infos pratiques

| Champ | Type | Contraintes |
|---|---|---|
| Adresse | `organizations.address` | |
| Horaires | `organizations.opening_hours` | par jour, deux plages maximum |
| Lien de localisation | URL `https` (Google Maps, OpenStreetMap) ou coordonnées GPS | **pas de carte intégrée** : bouton « Itinéraire » qui ouvre l'application de cartes du téléphone **[Q 11]** |
| Zone d'intervention | texte | « Tout le Burkina Faso » |

### 3.9 Galerie

| Champ | Type | Contraintes |
|---|---|---|
| Titre | texte | |
| Images | 1 à 24 médias, avec légende facultative | |

Options : `layout` = `grid`, `carousel`, `masonry` ; ratio (`square`, `4:3`, `16:9`).

### 3.10 Vidéo

| Champ | Type | Contraintes |
|---|---|---|
| Lien | URL YouTube ou Facebook en `https` | |
| Titre, légende | texte | |
| Image d'aperçu | générée ou fournie | |

Rendu : **façade** (image + bouton lecture). Le lecteur tiers n'est chargé qu'au clic, en mode sans cookie quand il existe (`youtube-nocookie.com`). Aucune vidéo hébergée par Bethel Card en v1 (poids, coût).

### 3.11 Réseaux sociaux

| Champ | Type | Contraintes |
|---|---|---|
| Comptes | liste (réseau, URL `https`) | Facebook, LinkedIn, Instagram, TikTok, YouTube, X ; 8 au maximum |

Options : `style` = `icons`, `buttons`.

### 3.12 Documents

| Champ | Type | Contraintes |
|---|---|---|
| Fichiers | 1 à 5 PDF | 10 Mo maximum chacun, analysés (type MIME réel) |
| Libellé | texte | « Télécharger la brochure (PDF, 2 Mo) » ; taille calculée |

### 3.13 Texte et bouton

| Champ | Type | Contraintes |
|---|---|---|
| Titre | texte | |
| Texte | texte riche limité | 600 caractères |
| Bouton | libellé + action (`quote`, `whatsapp`, `call`, `link`) | lien contrôlé |

### 3.14 Produits

| Champ | Type | Contraintes |
|---|---|---|
| Titre, introduction | texte | « Nos produits » |
| Produits affichés | `all` ou sélection ordonnée d'identifiants `products` | produits publiés uniquement |
| Afficher le prix | oui/non | prix en FCFA ou « Sur devis » |
| Bouton par produit | `quote` (devis avec le produit cité dans le message), `whatsapp`, `none` | pas de panier, pas de paiement en ligne |

Fiche produit (écran Produits) : nom, description (300 caractères), photo, prix ou mention, statut Publié / Brouillon.
Options : `layout` = `grid`, `list`, `carousel`.

### 3.15 Rendez-vous

| Champ | Type | Contraintes |
|---|---|---|
| Titre, texte | texte | « Prenez rendez-vous », 240 caractères |
| Libellé du bouton | texte | « Réserver un créneau » |
| Lien de réservation | URL `https` | outil externe (Calendly, Google Agenda, Zcal…) ; ouvert dans un nouvel onglet ; contrôlé par la détection de liens suspects |

Rendu : un bouton, **aucune intégration** (pas d'iframe, pas de script tiers). Bethel Card ne gère pas d'agenda.

## 4. Thème (réglages globaux de la page)

| Token | Valeurs v1 | Offre |
|---|---|---|
| `accent` (couleur principale) | Vert Bethel `#127A50`, Nuit `#0A1F17`, Bleu `#1D5B9A`, Ocre `#A6531A`, Prune `#6B2E5F` (maquette Studio) | S B E |
| `accent` personnalisé | code hexadécimal libre, ou couleur détectée dans le logo, avec contrôle de contraste | B E |
| `fontPair` | Moderne (Poppins / Inter), Institutionnel (Merriweather / Inter), Sobre (DM Sans / Inter) | B E (Starter : Moderne) |
| `surface` | Clair (Neige `#F5F7F6`), Blanc, Sombre (Nuit `#0A1F17`, accent Menthe autorisé) | S : Clair ; B E : tous |
| `radius` | Arrondi, Doux, Droit | B E |
| `density` | Aérée, Standard, Compacte (maquette : espacement réglable) | B E |
| Mention « Page créée avec Bethel Card » | affichée / retirée | retrait : B E |
| Charte complète | couleur secondaire (contraste vérifié) et choix élargi de polices auto-hébergées ; pas de police téléversée en v1 | E **[Q 10]** |
| Modèle d'équipe | gabarit commun imposé aux fiches collaborateurs (champs affichés, ordre, photo obligatoire ou non) | E **[Q 10]** |

Les polices sont auto-hébergées (pas de Google Fonts chargé depuis le navigateur du visiteur) et limitées à deux graisses par famille.

## 5. Options de style par bloc

Communes à tous les blocs non fixes :

| Option | Valeurs | Note |
|---|---|---|
| `background` | `default`, `tinted` (Brume ou teinte de l'accent), `dark` | contraste recalculé |
| `spacing` | `s`, `m`, `l` | maquette : curseur d'espacement, ramené à 3 crans |
| `align` | `left`, `center` | titres et intro |
| `hidden` | oui/non | bloc masqué : conservé, non rendu |
| `layout` | selon le bloc (§ 3) | |

## 6. Modèles de départ

L'inscription guidée propose trois modèles, qui ne sont que des **ordres de blocs préréglés** :
- **Entreprise de services** : En-tête, Actions, Services, Équipe, Réalisations, Devis, Infos pratiques.
- **Vitrine visuelle** : En-tête, Actions, Réalisations (grille), Galerie, Services, Devis, Infos pratiques.
- **Contact express** : En-tête, Actions, Présentation, Infos pratiques, Réseaux sociaux.

Les « modèles par secteur conçus par un designer » sont prévus en phase 2. Les trois modèles ci-dessus sont présentés comme des modèles génériques, sans la mention « conçus pour votre secteur » **[Q 23]**. La couleur principale peut être proposée à partir du logo (couleur dominante, contraste vérifié).

## 7. Comportements de l'éditeur

| Fonction | Détail |
|---|---|
| Ajouter un bloc | depuis la bibliothèque ; blocs non inclus dans l'offre affichés avec la mention de l'offre requise, non ajoutables. Les blocs de phase 2 (Témoignages) n'apparaissent pas |
| Ordonner | glisser-déposer et boutons monter/descendre (accessibilité, 44 px) |
| Masquer / afficher | bouton par bloc |
| Supprimer | suppression du bloc seulement, jamais des données (les services restent) |
| Aperçu | mobile (360 px) et ordinateur, rendu par les **mêmes composants** que la page publique |
| Enregistrement automatique | après 1 s d'inactivité, verrou optimiste (`revision`) |
| Publier | validation complète, contrôle des liens, création d'une version, revalidation du cache |
| Historique | liste des versions publiées ; restaurer une version dans le brouillon (B E) |
| Indicateur | « Brouillon enregistré · non publié », « Publié à l'instant », « À jour » |

## 8. Fiche collaborateur (`/{entreprise}/{membre}`)

En v1, la fiche n'est **pas** composée dans le Studio : c'est un gabarit fixe qui reprend le thème de l'entreprise (photo, nom, fonction, département, nom de l'entreprise, WhatsApp, appel, e-mail, enregistrer le contact, lien vers la page entreprise). Cela garde la page entreprise au premier plan **[Q 12]**. Une fiche en brouillon n'est pas accessible publiquement : son adresse mène à la page de l'entreprise.

## 9. Validation (rappel technique)

- Un schéma Zod par type de bloc, réuni dans une union discriminée sur `type`.
- Le même schéma valide le brouillon (souple : champs vides acceptés) et la publication (strict : champs obligatoires remplis, liens contrôlés).
- Les identifiants référencés (services, médias, fiches) sont vérifiés côté serveur : ils doivent appartenir à la même organisation.
- Les blocs réservés à une offre supérieure restent dans le document s'ils existent (après une rétrogradation), mais `get_public_page` ne les rend pas.

# ADR 0014 — Lecture publique des pages d'entreprise

- Date : 2026-12-13
- Statut : Acceptée (recommandations des décisions 1 et 2 du plan de l'étape 2, appliquées à la demande « fais le codage » du fondateur)
- Lié à : ADR 0002, ADR 0003, ADR 0009, ADR 0013

## Contexte
L'étape 2b ouvre la page entreprise aux visiteurs. Ceux-ci n'ont aucun droit sur les tables (rôle `anon`). La page doit respecter des règles qui dépendent de plusieurs tables : contenu publié et non supprimé, limites de l'offre, version minimale après expiration, organisation suspendue. Elle doit aussi être rapide en 3G et ne rien exposer de privé.

## Décision
- **Lecture par deux fonctions SQL** `get_public_page(slug)` et `get_public_project(slug, id)` (`security definer`, exécutables par `anon`). Elles appliquent toutes les règles de visibilité **en un seul endroit testé** et ne renvoient que des champs publics : jamais le RCCM, l'IFU, les réglages, les auteurs ni les dates techniques. Pas de politique RLS pour `anon`, pas de clé secrète.
- **États** :
  - **complète** ;
  - **minimale** si l'offre n'inclut plus la page complète : nom, logo, téléphone, WhatsApp, vCard. Le reste est masqué, jamais supprimé ;
  - **suspendue** : nom seul, message neutre, `noindex` ;
  - **introuvable** : 404.
- **Quotas à l'affichage** : au-delà de la limite de l'offre, les éléments marqués « à garder visibles » passent d'abord, puis l'ordre choisi. Les autres restent stockés et réapparaissent si l'offre remonte.
- **Téléphones des collaborateurs** affichés seulement si le réglage `show_member_phones` de l'entreprise l'autorise (oui par défaut).
- **Cache** :
  - chaque page est rendue côté serveur à la première visite, puis servie depuis le cache ;
  - l'étiquette `org:{id}` est invalidée par chaque modification dans l'espace client ;
  - durée d'une heure au plus, pour que l'expiration d'une offre s'applique sans publication ;
  - une adresse inconnue n'est gardée en cache qu'une minute.
- **« Demander un devis » = WhatsApp avec un message prérempli** citant le service, le produit ou la réalisation, vers le WhatsApp de l'entreprise. Le formulaire enregistré, avec captcha et routage vers le bon responsable, arrive à l'étape 5.
- **Aucun script tiers, aucun traceur, pas de bandeau de consentement** : rien n'est mesuré à l'étape 2. L'état « ouvert / fermé » est calculé dans le navigateur, à l'heure de Ouagadougou (UTC+0), pour que la page en cache reste juste.
- **Démonstration** (`is_demo`) : bandeau « Page de démonstration » et `noindex, nofollow`. Les entreprises peuvent aussi refuser l'indexation (`settings.indexable`).
- **Images** servies par `next/image` depuis le seul dossier public du stockage, en tailles adaptées à l'écran (un visuel produit pèse environ 25 Ko sur téléphone).
- **vCard 3.0** (`/{entreprise}/contact.vcf`, `/{entreprise}/{membre}/contact.vcf`) : CRLF, lignes pliées, entreprise affichée comme entreprise sur iPhone. Jamais indexée.

## Conséquences
- Une erreur dans une page ne peut pas exposer un brouillon ou une colonne privée : la base ne les renvoie pas. Test 009 : 16 assertions (brouillons, supprimés, quotas, version minimale, suspension, champs privés absents).
- Chaque nouveau bloc du Studio (étape 4) devra être ajouté à la fonction SQL et à son test.
- Avec le rendu en continu, une adresse inconnue ou une fiche en brouillon répond en 200 avec `noindex` (page introuvable ou redirection côté navigateur), et non en 404 ou 307 HTTP. C'est acceptable pour l'indexation. À réexaminer si un besoin de vrais codes HTTP apparaît.
- Poids mesuré en production locale :
  - HTML de la page pilote : 13 Ko compressé, contenu lisible sans JavaScript ;
  - JavaScript : 182 Ko compressés, dont environ 178 Ko pour React et le routeur Next.js (même poids sur la page de connexion) ;
  - l'objectif de 100 Ko n'est pas atteignable avec ce socle sans travail spécifique. Le JavaScript ne bloque pas l'affichage. La mesure Lighthouse en 3G se fera sur le déploiement de test.

## Mesures sur le déploiement de test (2026-12-13, bethel-card.vercel.app)
Lighthouse mobile, 3G (300 ms, 700 kbit/s), processeur ralenti 4 fois :

| Mesure | Simulée | Réseau réellement bridé |
|---|---|---|
| Premier affichage | 1,9 s | 4,5 s |
| Plus grand élément | 5,2 s | 4,5 s |
| Blocage du fil principal | 850 ms | 2,8 s |

- Accessibilité 100, bonnes pratiques 100, aucune requête tierce, 280 Ko transférés.
- Page de connexion, très simple, dans les mêmes conditions : premier affichage à 2,8 s. Le socle React et Next.js coûte donc déjà cher sur un téléphone modeste.
- Deux changements appliqués :
  - le contenu de la page entreprise est directement dans le HTML, sans attendre un script ;
  - le flou d'arrière-plan est retiré.
- Reste à comprendre : 3 s de « Style & Layout », par recalculs forcés non attribués (contre 0,9 s sur la page de connexion). Objectif « moins de 3 s en 3G » **non atteint** sur appareil lent ; à reprendre avant le pilote.

## Mesures du 2026-12-31
Même bridage appliqué (300 ms, 700 kbit/s, processeur ralenti 4 fois), 3 mesures à chaque fois. L'ordinateur et la version de l'outil peuvent différer du 2026-12-13 : comparer surtout « avant » et « après ».

| Page | Premier affichage | Plus grand élément |
|---|---|---|
| Page complète (contenu d'AGM, en local), avant | 2,2 à 3,2 s | 2,2 à 3,2 s |
| Page complète, après | 0,9 à 1,5 s | 1,5 à 1,7 s |
| Page d'AGM en ligne (version minimale), après | 0,9 à 1,1 s | 0,9 à 1,1 s |

- **Styles dans le HTML** (`inlineCss`) : c'est le gain principal, un aller-retour réseau de moins. Le HTML compressé passe de 14 à 60 Ko.
- **Polices sans préchargement** : seule, cette mesure ne change presque rien ; gardée car elle laisse le débit au texte.
- Le fil principal reste occupé environ 1 à 2 s après l'affichage sur un appareil lent (React et routeur).
- Reste à mesurer : la page complète en ligne, et un vrai téléphone en 3G.

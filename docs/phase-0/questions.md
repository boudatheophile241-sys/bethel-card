# Questions et incohérences à trancher — phase 0

> Chaque question indique : ce que j'ai constaté, pourquoi c'est important, et ma **proposition**. Il suffit de répondre « d'accord » ou de choisir une autre option.
> Priorité : **bloquante** pour l'étape 1 (socle et schéma) · **avant l'étape concernée** · peut attendre.

## A. Offres et droits

### Q 1 — Essai gratuit — peut attendre
CLAUDE.md : « Essai gratuit de 14 jours (à confirmer) ».
**À trancher :** essai oui ou non ? Sur quelle offre ? Avec ou sans engagement de paiement ? Que se passe-t-il à la fin sans paiement ?
**Proposition :** 14 jours sur **Business** sans moyen de paiement, puis version minimale (comme une expiration). Un seul essai par organisation et par numéro WhatsApp.

### Q 2 — Enterprise : prix fixe ou sur devis, domaine et API — **avant l'étape concernée**
La maquette Tarifs annonce Enterprise à 20 000 FCFA, mais la FAQ propose « un devis adapté » aux grandes entreprises. La ligne « Fonctionnalités avancées » cite « Domaine personnalisé, API (à venir) », prévus en phase 3.
**Proposition :** 20 000 FCFA = prix d'entrée public ; au-delà d'un seuil (par exemple 30 collaborateurs), devis via des dérogations. Retirer le domaine et l'API de la grille tant qu'ils n'existent pas (ou les marquer clairement « phase ultérieure, non inclus »).

### Q 3 — Starter et le circuit des demandes ; envoi WhatsApp — **bloquante**
**a) Starter.** Le circuit **scan → demande → rapport** est un pilier de la différenciation, mais la maquette Tarifs met « — » pour Starter sur la gestion des prospects. Un client Starter n'aurait donc pas de formulaire de devis.
**Proposition :** Starter reçoit le formulaire de devis **relayé par e-mail** et une liste simple ; Business ajoute le relais WhatsApp, la relance 24 h et les statuts avancés.

**b) Comment le message WhatsApp part-il ?** C'est la décision technique la plus lourde du projet :
- **API WhatsApp Business (Meta Cloud API ou un fournisseur)** : vrais envois automatiques (nouvelle demande, relance 24 h, rappel d'échéance, rapport mensuel). Il faut un numéro Bethel Card vérifié, des modèles de message validés par Meta, et un coût par conversation. Le projet en dépend pour l'étape 5.
- **Liens `wa.me` seulement** : gratuit et immédiat, mais rien ne part automatiquement. Le visiteur envoie lui-même le message, et la relance et le rapport deviennent impossibles.

**Proposition :** API WhatsApp Business via la Cloud API de Meta, avec l'e-mail en secours. Lancer **dès maintenant** la vérification du compte Meta Business de Bethel Digital (délais de plusieurs semaines). En attendant, l'e-mail reste le canal garanti.

### Q 4 — Version minimale : détails — **avant l'étape concernée**
Décidé : nom, téléphone, WhatsApp, enregistrer le contact. Restent à trancher :
- logo affiché ? (la maquette « États » montre des initiales) — **proposition : oui** ;
- badge vérifié ? — **proposition : non** ;
- fiches collaborateurs : version minimale ou redirection vers la page de l'entreprise ? — **proposition : version minimale** ;
- délai de grâce après l'échéance ? — **proposition : 3 jours** ;
- rappels : J-7 (prévu sur la maquette) et J-1.

### Q 5 — Changement d'offre et dépassement de quota — **avant l'étape concernée**
- Montée en gamme en cours de période : prorata (crédit) ou paiement de la différence ? **Proposition :** paiement de la différence au prorata des jours restants, calculé par le serveur.
- Descente en gamme : effet à l'échéance, éléments en trop **masqués**, et le client choisit lesquels restent visibles.
- Supports au-delà du quota : **proposition :** ils continuent de rediriger vers la page entreprise (un support imprimé ne casse jamais), mais ne sont plus modifiables.

### Q 6 — Starter = « 1 profil » ou une page entreprise ? — **bloquante**
CLAUDE.md : « la page **entreprise d'abord** » et « un indépendant est une organisation d'une personne ». La maquette Tarifs : Starter = « 1 profil professionnel », Business = « page entreprise + 5 profils ». Starter ressemble donc à une carte personnelle, ce qui rapproche du positionnement du concurrent.
**Proposition :** chaque offre a une **page d'organisation**. Starter = page d'organisation + 1 fiche (le titulaire), sans bloc Équipe ; Business = jusqu'à 5 fiches ; Enterprise = illimité. Revoir les libellés de la page Tarifs dans ce sens.

### Q 7 — Que compte un « support » ? — **bloquante**
Quotas : 1 / 5 / illimité. Un QR purement numérique (imprimé par le client lui-même) est gratuit à générer. Avec 1 support en Starter, le principe « **un QR code par emplacement**, avec ses propres statistiques » ne s'applique pas.
**Options :** (a) le quota compte tous les codes, numériques et physiques ; (b) les codes numériques sont libres, seuls les supports physiques NFC sont comptés ; (c) les codes numériques sont libres, mais les statistiques par emplacement sont réservées à Business et plus.
**Proposition :** (a), avec Starter porté à **2 codes** (par exemple carte + kakemono), pour que le principe reste visible dès la première offre.

### Q 8 — Que veut dire l'état « transféré » d'un support ? — **avant l'étape concernée**
CLAUDE.md liste les états « actif, désactivé, non attribué → activation, transféré ».
**Proposition :** « transféré » n'est pas un état durable mais un **événement** : changement de collaborateur dans la même organisation (offre Enterprise) ou changement d'organisation (par Bethel Digital uniquement). Le support redevient « actif » avec sa nouvelle destination, et l'historique garde la trace. Faut-il aussi permettre de **libérer** un support (retour à « non attribué ») ?

## B. Studio

### Q 9 — Blocs de la maquette hors vision — **avant l'étape concernée**
La bibliothèque de la maquette Studio contient **Produits**, **Témoignages** (Premium), **Prise de rendez-vous** (Premium) et **Formulaire de contact**.
**Proposition :** Produits → phase 2 avec la boutique ; Témoignages → phase 2 sous forme d'« avis clients vérifiés » (des témoignages saisis par l'entreprise ne sont pas vérifiables) ; Prise de rendez-vous → hors feuille de route ; Formulaire de contact → fusionné avec la demande de devis.
À l'inverse, le bloc **Équipe**, central, manque dans la bibliothèque de la maquette : je l'ai ajouté.

### Q 10 — Répartition des blocs et du thème par offre — **avant l'étape concernée**
La maquette Tarifs dit « blocs essentiels / tous les blocs / tous les blocs + modèles d'équipe » et « thèmes de base / couleurs, polices et thèmes / charte complète », sans détail. Ma répartition est dans `studio-v1.md` § 3 et § 4.
**À trancher :** la répartition proposée, et ce que recouvre « charte complète » (couleurs secondaires ? police de l'entreprise téléversée ?) et « modèles d'équipe » pour Enterprise.
La maquette Supports affiche aussi un **kit d'impression « Offre Business »**, alors que le kit est prévu en phase 2 : à masquer en MVP.

### Q 11 — Carte de localisation — peut attendre
Une carte Google Maps intégrée charge un traceur tiers et pèse lourd en 3G.
**Proposition :** bouton « Itinéraire » qui ouvre l'application de cartes du téléphone, et une image statique facultative plus tard.

### Q 12 — Fiche collaborateur : gabarit fixe ou Studio ? — peut attendre
**Proposition :** gabarit fixe en v1 (thème de l'entreprise, coordonnées, lien vers la page entreprise). Le Studio reste réservé à la page entreprise, ce qui garde l'entreprise au premier plan.

### Q 13 — Données vivantes ou figées à la publication ? — **bloquante**
CLAUDE.md demande à la fois des **tables réelles** pour les services, réalisations et membres, et un **brouillon séparé de la version publiée**. Si le bloc Services lit la table `services`, une modification de service apparaît en ligne **sans** passer par « Publier ».
**Options :** (a) structure et style figés à la publication, contenus des tables en direct ; (b) chaque table a aussi un brouillon (deux colonnes ou deux lignes par élément) — plus fidèle, mais nettement plus complexe.
**Proposition :** (a), en l'annonçant clairement dans l'interface (« Les services, réalisations et membres sont mis en ligne dès leur enregistrement ; la mise en page attend la publication »).

## C. Demandes, statistiques et données

### Q 14 — Routage au responsable : Business ou Enterprise ? — **bloquante**
CLAUDE.md : « le devis va sur WhatsApp **au bon responsable de service** » (différenciation n° 2). La maquette Tarifs réserve « Attribution par responsable » à **Enterprise**, et Business a « Demandes + relais WhatsApp ». Le formulaire de la maquette Équipe propose pourtant « Recevoir les demandes de devis de certains services », sans condition d'offre.
**Proposition :** routage par service dès **Business** (c'est la promesse) ; Enterprise ajoute la réattribution, les statistiques par collaborateur et le transfert de cartes.

### Q 15 — Distinguer QR et NFC — peut attendre
CLAUDE.md : « le NFC est mesuré à l'ouverture de la page ». QR et NFC mènent à la même adresse `/c/{code}`.
**Proposition :** programmer la puce NFC avec `/c/{code}?n=1`. On sépare ainsi QR et NFC sans aucun suivi du visiteur. Cela impose une règle de fabrication pour toutes les puces.

### Q 16 — Statistiques : conservation et période d'expiration — peut attendre
**Proposition :** événements bruts conservés 13 mois, agrégats quotidiens tant que le compte existe. Pendant l'expiration, les mesures continuent (agrégats) et redeviennent consultables au renouvellement.

### Q 17 — Captcha et limitation de débit sans traceur tiers — **avant l'étape concernée**
CLAUDE.md : « aucun traceur tiers » et « captcha sur les formulaires publics ». Les captchas courants appellent un service tiers.
**Proposition :** Cloudflare Turnstile (pas de cookie publicitaire, mode invisible), à mentionner dans la politique de confidentialité. Limitation de débit par une table Postgres avec IP **hachée**, ou par un service géré (Upstash). Je recommande la table Postgres au lancement : une dépendance de moins.

### Q 18 — Mode support et entrée « Prospects » de la console — **avant l'étape concernée**
CLAUDE.md : pas d'accès au contenu des demandes, « sauf en mode support volontaire et journalisé ». La maquette AdminNav a pourtant une entrée « Prospects ».
**À trancher :** « volontaire » de la part de qui ?
**Proposition :** c'est le **client** qui ouvre l'accès depuis ses paramètres, pour 2 heures, avec un motif ; chaque lecture est journalisée et visible par le client. L'entrée « Prospects » de la console est remplacée par des compteurs agrégés.

### Q 19 — Durées : suppression et conservation — **avant l'étape concernée**
- Suppression du compte : immédiate ou avec délai de rétractation ? **Proposition :** 14 jours de rétractation, puis effacement ; les factures sont conservées (obligation comptable) sous forme anonymisée pour le reste.
- Compte expiré depuis longtemps : combien de temps garde-t-on le contenu masqué ? **Proposition :** 24 mois, puis avertissement et suppression.
- Conservation des demandes : 6 / 12 / 24 mois (maquette), 12 par défaut.
Ces durées sont à valider avec la déclaration CIL.

### Q 20 — Rapport mensuel WhatsApp : pour qui et quand ? — **avant l'étape concernée**
Différenciation n° 2 : « un rapport mensuel est envoyé sur WhatsApp ». Tarifs : « Rapports mensuels » seulement en Enterprise. Feuille de route : « rapports WhatsApp automatiques » en **phase 2**. La maquette Messages montre un rapport envoyé à une entreprise Business.
**Proposition :** phase 2 comme prévu, pour Business et Enterprise. En MVP, le rapport est consultable dans l'espace client.

## D. Compte, paiement et parcours

### Q 21 — Double authentification par WhatsApp en MVP ? — peut attendre
La maquette Paramètres propose un code WhatsApp à chaque connexion. Cela dépend de Q 3 b et a un coût par message.
**Proposition :** en MVP, alerte de nouvelle connexion par e-mail et double authentification facultative par application (TOTP, fournie par Supabase) pour les comptes staff. La double authentification **obligatoire** pour toute la console d'administration est recommandée.

### Q 22 — « Moyen de paiement enregistré » — peut attendre
La maquette Abonnement affiche « Orange Money · numéro se terminant par 56 · Modifier ». Sans agrégateur, il n'y a pas de prélèvement.
**Proposition :** libellé « Numéro utilisé pour vos paiements » (simple préremplissage), sans laisser croire à un renouvellement automatique.

### Q 23 — Modèles et détection des couleurs du logo — peut attendre
L'inscription guidée propose « Choisissez un modèle — conçus pour votre secteur » et la détection des couleurs du logo. Les modèles par secteur conçus par un designer sont prévus en **phase 2**.
**Proposition :** en MVP, trois modèles génériques (services, vitrine, contact express), présentés sans la mention « conçus pour votre secteur ». Détection des couleurs : oui (calcul simple côté serveur), limitée à proposer une couleur dont le contraste est vérifié.

### Q 24 — Espace client et console : adresses — peut attendre
**Proposition :** `bethelcard.com/espace` pour les clients (organisation courante mémorisée, avec un sélecteur si l'utilisateur en a plusieurs) et `admin.bethelcard.com` pour la console (cookies séparés, et possibilité de restreindre l'accès par IP plus tard). L'autre option, `/admin` sur le même domaine, est plus simple au départ.

### Q 25 — Publication immédiate et confirmation de l'e-mail ; changement d'adresse — **avant l'étape concernée**
Décision : « page en ligne immédiatement ». La maquette d'e-mail dit : « Confirmez votre adresse pour **publier** la page ».
**Proposition :** page en ligne immédiatement ; la confirmation de l'e-mail est demandée pour activer un support, recevoir les demandes et payer. Sans confirmation sous 7 jours, la page passe hors ligne.
Changement de l'adresse `/{entreprise}` : limité (une fois par 30 jours), avec une redirection temporaire depuis l'ancienne adresse pendant 90 jours. Les supports ne sont pas touchés : ils pointent vers l'organisation, pas vers le slug.

### Q 26 — Vitrine des clients sur le site public — peut attendre
La maquette Showcase et la page `/entreprises` montrent des pages de clients.
**Proposition :** uniquement avec un accord explicite (case dans les paramètres, désactivée par défaut).

### Q 27 — Page suspendue : code HTTP — peut attendre
**Proposition :** 200 avec `noindex` et un message neutre, plutôt que 503 (que les moteurs interprètent comme une panne).

## E. Vente des supports en MVP et organisation du dépôt

### Q 28 — Comment les supports sont-ils vendus avant la boutique (phase 2) ? — **avant l'étape concernée**
La boutique et les commandes sont en phase 2, mais l'étape 3 (supports) doit être validée sur une vraie carte NFC, et la maquette Abonnement montre déjà des achats de supports.
**Proposition :** en MVP, les supports sont vendus hors ligne (WhatsApp, agence). Bethel Digital génère un lot de codes dans la console, imprime ou programme les supports, et le client les active en scannant (`/activer/{code}`). Le paiement d'un support peut être déclaré comme un abonnement (`payments.purpose = support_order`), sans catalogue en ligne.

### Q 29 — Emplacement du projet — peut attendre
CLAUDE.md était posé directement sur le Bureau, et le dossier personnel `C:\Users\hp` est lui-même un dépôt Git (sans aucun commit), ce qui risque de faire suivre tout le contenu du profil. J'ai créé un dossier de projet dédié, **`Desktop\bethel-card`**, avec son propre dépôt (`main` contient CLAUDE.md, `phase-0` contient ces documents). L'original de CLAUDE.md est resté sur le Bureau.
**À trancher :** ce dossier convient-il ? Faut-il supprimer le dépôt Git du dossier personnel (dossier `.git` dans `C:\Users\hp`) ? Je ne le ferai pas sans ton accord. Faut-il créer un dépôt GitHub distant ?

## F. Écarts mineurs relevés dans les maquettes

- Paramètres : « English (bientôt) » et le fuseau « Casablanca » apparaissent, alors que le lancement est en français et au Burkina Faso uniquement → à masquer.
- Tarifs : la mention « Modifiables dans les réglages de la maquette » est visible sous les prix → à retirer.
- Abonnement : des prix de supports « [PRIX] FCFA » restent à définir (catalogue des supports).
- AdminNav : entrée « Prospects » (voir Q 18).
- Supports : kit d'impression marqué « Offre Business » (phase 2, voir Q 10).
- Onboarding : la palette contient un identifiant `gold` pour « Vert Bethel » (sans effet visible, à corriger lors de l'intégration).

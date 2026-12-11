# Registre des décisions de la phase 0

> Les questions ouvertes de la phase 0 ont été tranchées par le fondateur le 12 décembre 2026. Ce registre garde la numérotation **Q n** citée dans les autres documents. Le détail de chaque décision (contexte, conséquences) est dans `docs/decisions/`.

## Décisions

| Q | Sujet | Décision | ADR |
|---|---|---|---|
| 1 | Essai gratuit | 14 jours sur Business, sans moyen de paiement, puis version minimale. Un essai par organisation et par numéro WhatsApp. | 0010 |
| 2 | Enterprise | 20 000 FCFA = prix d'entrée ; devis au-delà de 30 collaborateurs. Domaine personnalisé et API retirés (phase 3). | 0002 |
| 3 | Demandes et WhatsApp | MVP : liens `wa.me` + notifications par e-mail et dans l'application. Couche « canal de notification » prête pour l'API WhatsApp Business (vérification Meta lancée en parallèle). Starter : formulaire simple (e-mail + lien WhatsApp), sans statuts ni routage. | 0001 |
| 4 | Version minimale | Délai de grâce de 7 jours. La version minimale garde le logo et le badge vérifié. Fiches en version minimale. Rappels J-7 et J-1. | 0003 |
| 5 | Changement d'offre | Au-delà du quota : masqué, jamais supprimé ; le client choisit ce qui reste visible, par défaut les plus récents. Montée en gamme au prorata. Codes hors quota : redirigent toujours, non modifiables. | 0003 |
| 6 | Starter | Chaque offre a une page entreprise. Starter = page entreprise + 1 fiche. | 0002 |
| 7 | Supports | Un support = un code (physique ou numérique). Starter 2, Business 5, Enterprise illimité. | 0006 |
| 8 | « Transféré » | Événement de l'historique, pas un état. Transfert entre collaborateurs (Enterprise) ; changement d'organisation et libération par Bethel Digital uniquement. | 0006 |
| 9 | Blocs de la maquette | v1 = liste proposée + Équipe + Produits (sans panier) + Rendez-vous (lien externe). Témoignages en phase 2. Formulaire de contact fusionné avec la demande de devis. | 0005 |
| 10 | Blocs et thème par offre | Répartition proposée validée (voir `studio-v1.md`). Kit d'impression masqué en MVP. | 0005 |
| 11 | Carte | Pas de carte intégrée : bouton « Itinéraire ». | 0005 |
| 12 | Fiche collaborateur | Gabarit fixe, hors Studio. | 0004 |
| 13 | Brouillon et données | Mise en page et style via « Publier » ; statut Publié / Brouillon sur chaque service, réalisation, produit et fiche. | 0004 |
| 14 | Routage | Routage des demandes au responsable du service dès Business. | 0002 |
| 15 | QR / NFC | Puce NFC programmée avec `/c/{code}?n=1`. | 0006 |
| 16 | Statistiques | Événements bruts 13 mois, agrégats tant que le compte existe ; mesure maintenue pendant l'expiration. | 0003 |
| 17 | Captcha, débit | Cloudflare Turnstile ; limitation de débit par table Postgres (IP hachée). | 0008 |
| 18 | Mode support, console | Le client ouvre l'accès pour 2 h, journalisé. « Prospects » devient « Volume de demandes » (agrégats uniquement). | 0007 |
| 19 | Durées | Rétractation de 14 jours à la suppression ; compte expiré supprimé après 24 mois (avec avertissement) ; demandes conservées 12 mois par défaut (6, 12 ou 24). Factures conservées. | 0003 |
| 20 | Rapport mensuel | WhatsApp en phase 2 (Business et Enterprise), non affiché d'ici là. Bilan mensuel consultable dans l'espace client en MVP. | 0001 |
| 21 | Double authentification | Alerte de connexion par e-mail ; TOTP facultatif pour les clients, obligatoire pour le staff. | 0008 |
| 22 | Moyen de paiement | « Numéro utilisé pour vos paiements », préremplissage seulement, pas de renouvellement automatique. | 0010 |
| 23 | Modèles | Trois modèles génériques, sans « conçus pour votre secteur » ; couleur proposée depuis le logo. | 0005 |
| 24 | Adresses | `bethelcard.com/espace` pour les clients ; console sur `admin.bethelcard.com`. | 0009 |
| 25 | Publication et e-mail | Page en ligne immédiatement ; la confirmation de l'e-mail sécurise le compte et ouvre la réception des demandes. Changement d'adresse : une fois par 30 jours, redirection 90 jours. | 0009 |
| 26 | Vitrine publique | Seulement avec un accord explicite, désactivé par défaut. | 0009 |
| 27 | Page suspendue | 200 + `noindex`, message neutre. | 0009 |
| 28 | Vente des supports en MVP | Hors ligne ; lots de codes générés dans la console ; activation par scan ; paiement déclaré comme un abonnement. | 0006 |
| — | Phases ultérieures | Les fonctions de phase 2 et 3 ne s'affichent pas dans le produit tant qu'elles ne sont pas construites. | 0002 |

## Points d'interprétation à vérifier

J'ai dû préciser certaines décisions. À corriger si ce n'est pas ce que tu voulais :

1. **Demandes avant confirmation de l'e-mail (Q 25).** Le formulaire de devis est remplacé par les boutons WhatsApp et Appel tant que le propriétaire n'a pas confirmé son adresse. Je n'ai pas repris ma proposition initiale de mettre la page hors ligne au bout de 7 jours sans confirmation.
2. **Relance 24 h (Q 3).** Sans API WhatsApp, la relance part par e-mail et dans l'application, réservée à Business et plus (Starter n'a pas de statuts, donc rien ne permet de savoir si la demande a reçu une réponse).
3. **« Charte complète » et « modèle d'équipe » d'Enterprise (Q 10).** Charte = couleur secondaire + choix élargi de polices auto-hébergées (pas de police téléversée en v1). Modèle d'équipe = gabarit commun imposé aux fiches.
4. **Produits et Rendez-vous (Q 9)** sont placés en Business et Enterprise, comme les autres blocs non essentiels.

## Organisation du dépôt (tranché le 12 décembre 2026)

| Q | Sujet | Décision |
|---|---|---|
| 29 | Dépôt Git du dossier personnel `C:\Users\hp\.git` | **Conservé.** Le projet vit dans `Desktop\bethel-card`, avec son propre dépôt. Le dépôt du dossier personnel est protégé contre les ajouts et les envois accidentels : tous les fichiers ignorés (`.git/info/exclude`) et envoi bloqué (crochet `pre-push`). Rien n'a été supprimé. |
| 30 | Dépôt GitHub `bethel-card` | Dépôt **public**, vide à l'origine. Branches `main` et `phase-0` poussées sur décision du fondateur. |

## Écarts des maquettes à corriger lors de l'intégration

- Paramètres : masquer « English (bientôt) » et le fuseau « Casablanca ».
- Tarifs : retirer « Modifiables dans les réglages de la maquette », le domaine personnalisé et l'API ; aligner les libellés (page entreprise pour chaque offre, 2 codes en Starter, routage dès Business, formulaire simple en Starter).
- Abonnement : définir les prix des supports (« [PRIX] FCFA ») ; « Rappel WhatsApp » → rappel par e-mail ; libellé du numéro de paiement.
- AdminNav : « Prospects » → « Volume de demandes ».
- Supports : masquer le kit d'impression (phase 2).
- Messages : e-mail de bienvenue (« pour sécuriser votre compte et recevoir les demandes ») ; les messages WhatsApp automatiques (nouvelle demande, relance, échéance, rapport) sont des écrans de phase ultérieure.
- Onboarding : retirer « Conçus pour votre secteur » ; corriger l'identifiant `gold` de « Vert Bethel ».
- Studio : ajouter le bloc Équipe ; retirer Témoignages ; Produits et Rendez-vous signalés « Business et plus » plutôt que « Premium ».

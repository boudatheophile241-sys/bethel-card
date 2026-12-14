# Protocole de tests contrôlés des statistiques (étape 5c)

Critère de sortie de l'étape 5 (CLAUDE.md) : **chiffres conformes à des tests contrôlés.**
On fait des actions connues, puis on compare les chiffres de `/espace/statistiques` aux chiffres attendus.

## Règles mesurées

| Règle | Attendu |
|---|---|
| Consultation | comptée une fois par chargement de page, quand la page est visible |
| Rechargement de la page | nouvelle consultation (nouveau chargement) |
| Retour sur une page déjà vue sans recharger | pas de nouvelle consultation |
| Robots et aperçus de liens (WhatsApp, Facebook, Telegram, Google…) | jamais comptés |
| `/c/{code}` | rien n'est compté à la redirection ; la page d'arrivée compte la consultation avec le support |
| QR (`/c/{code}`) / NFC (`/c/{code}?n=1`) | canal « QR code » / « Carte NFC » |
| Lien venant d'un autre site | canal « Lien partagé », domaine seulement |
| Même bouton appuyé plusieurs fois dans un chargement | une interaction |
| Demande de devis | comptée par la base à l'enregistrement, avec le support et le canal d'origine |
| Conversion | comptée quand la demande passe en « Converti » |

## Scénario A — ordinateur, en local (automatisable)

Départ : aucune mesure pour l'entreprise d'essai.

| # | Action | Consultations | Interactions | Canal |
|---|---|---|---|---|
| 1 | Ouvrir la page de l'entreprise, deux fois (rechargement) | +2 | | direct ×2 |
| 2 | Ouvrir `/c/{code}` d'un support actif (page entreprise) | +1 | | QR, support |
| 3 | Ouvrir `/c/{code}?n=1` du même support | +1 | | NFC, support |
| 4 | Sur ce chargement : WhatsApp deux fois, Appeler une fois | | +2 | |
| 5 | Sur ce chargement : « Demander un devis » | | +1 | l'adresse du formulaire garde `via` et `n=1` |
| 6 | Charger la page avec l'agent de l'aperçu WhatsApp, puis envoyer une mesure avec l'agent de Facebook | 0 | 0 | |
| 7 | Envoyer deux fois la même mesure (même jeton) | +1 | | direct |
| 8 | Ouvrir `/c/{code}` d'un support qui mène à une fiche de collaborateur | +1 | | QR, support |

Résultat attendu : **6 consultations** (direct 3, QR 2, NFC 1), **3 interactions** (WhatsApp 1, appel 1, devis 1), 0 demande. Par support : support de l'étape 2 : 2 consultations ; support de l'étape 8 : 1.

## Scénario B — téléphones, sur le site en ligne (à faire par le fondateur)

Avec un iPhone, un Android, une vraie carte NFC et un QR imprimé :
1. Scanner le QR 3 fois (en fermant l'onglet entre deux scans) : +3 consultations QR.
2. Approcher la carte NFC 2 fois : +2 consultations NFC.
3. Partager le lien de la page dans une conversation WhatsApp (l'aperçu se charge) : 0 consultation.
4. Ouvrir ce lien depuis WhatsApp : +1 consultation.
5. Appuyer sur WhatsApp, Appeler, Enregistrer le contact : +3 interactions.
6. Envoyer une demande de devis depuis la page ouverte par la carte NFC : +1 demande, rattachée au support, canal NFC.
7. Passer cette demande en « Converti » : +1 conversion.

## Limites connues
- Un programme qui imite un vrai navigateur peut envoyer de fausses mesures : la limitation de débit (300 mesures par 10 minutes et par connexion) en borne l'effet.
- Un visiteur qui bloque JavaScript n'est pas compté.
- Les chiffres du jour sont lus en direct ; ceux des jours passés viennent des agrégats recalculés chaque heure.

## Résultat du scénario A (2026-12-14, en local, entreprise de démonstration AGM Énergie)

| Mesure | Attendu | Obtenu |
|---|---|---|
| Consultations (actions de l'essai) | 6 : direct 3, QR 2, NFC 1 | 6 : direct 3, QR 2, NFC 1 |
| Interactions | WhatsApp 1 (deux appuis), appel 1 | WhatsApp 1, appel 1 |
| Robots, aperçu WhatsApp, préchargement | 0 | 0 |
| Même mesure envoyée deux fois | 1 | 1 |
| Par support | carte TESTB3 : 2 ; kakemono TESTA2 (fiche) : 1 | 2 ; 1 |
| Page Statistiques | mêmes chiffres que la base | identiques |

- L'étape 5 du scénario (« Demander un devis ») ne s'appliquait pas : AGM ne reçoit pas encore de demandes en ligne (adresse non confirmée), le bouton ouvre donc WhatsApp.
- Pendant l'essai, deux retours arrière faits dans le navigateur ont été comptés comme deux nouvelles consultations, ce qui est la règle (page rechargée).
- Les mesures de l'essai ont été supprimées ensuite.
- Reste le scénario B, sur téléphones et avec une vraie carte NFC, sur le site en ligne.

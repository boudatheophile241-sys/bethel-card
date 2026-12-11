# ADR 0006 — Supports : codes, quotas, redirection, transfert, NFC

- Date : 2026-12-12
- Statut : Acceptée
- Questions de phase 0 : Q 7, Q 8, Q 15, Q 28

## Contexte
Chaque support ouvre `bethelcard.com/c/{code}`, une adresse permanente qui ne doit jamais casser. Le principe « un QR code par emplacement » devait rester accessible dès Starter. CLAUDE.md citait un état « transféré » sans le définir. Enfin, la boutique est en phase 2, alors que l'étape 3 exige des supports réels.

## Décision
- **Un support = un code**, physique (carte, kakemono, chevalet, badge, véhicule…) ou purement numérique. Quotas : **Starter 2, Business 5, Enterprise illimité**.
- **Redirection** côté serveur, toujours en **307**, `Cache-Control: no-store`, jamais 301. États : non attribué → `/activer/{code}` ; désactivé → page « Ce support n'est plus actif » ; actif → destination choisie ; expiration → version minimale ; organisation suspendue → page suspendue.
- **Pas de comptage dans la redirection :** la consultation est mesurée à l'ouverture de la page (robots et aperçus exclus), avec le code d'origine transmis par `?via=`.
- **QR / NFC :** la puce NFC est programmée avec `/c/{code}?n=1`, le QR avec `/c/{code}`.
- **« Transféré »** n'est pas un état mais un **événement** de l'historique : transfert vers un autre collaborateur (Enterprise) ou vers une autre organisation (Bethel Digital uniquement). La **libération** d'un code (retour à « non attribué ») est réservée à Bethel Digital.
- **Vente en MVP :** hors ligne. Bethel Digital génère des lots de codes dans la console, imprime ou programme les supports, et le client active en scannant. Le paiement est déclaré comme un abonnement (`payments.purpose = support_order`).

## Conséquences
- Règle de fabrication à respecter pour toutes les puces NFC (`?n=1`), sans quoi les scans NFC sont comptés comme des QR.
- Un code imprimé reste valable à vie : il n'est jamais supprimé, seulement désactivé ou réattribué.
- Le tableau `support_events` est en ajout seul et sert de preuve en cas de litige.

# Décisions d'architecture (ADR)

Chaque décision importante est consignée dans un fichier court : contexte, décision, conséquences. Une décision n'est jamais réécrite : si elle change, on ajoute un nouvel ADR qui la remplace, et l'ancien passe au statut « Remplacée par ADR n ».

| N° | Titre | Statut | Date |
|---|---|---|---|
| [0001](0001-notifications-wame-email.md) | Notifications : liens wa.me, e-mail et application, couche « canal » | Acceptée | 2026-12-12 |
| [0002](0002-offres-et-quotas.md) | Offres : page entreprise pour tous, quotas, routage, fonctions non construites masquées | Acceptée | 2026-12-12 |
| [0003](0003-expiration-et-conservation.md) | Expiration, délai de grâce, masquage et durées de conservation | Acceptée | 2026-12-12 |
| [0004](0004-publication-brouillon.md) | Publication : mise en page versionnée, statut par élément | Acceptée | 2026-12-12 |
| [0005](0005-blocs-studio-v1.md) | Blocs du Studio v1 et thèmes | Acceptée | 2026-12-12 |
| [0006](0006-supports-et-codes.md) | Supports : codes, quotas, redirection, transfert, NFC | Acceptée | 2026-12-12 |
| [0007](0007-confidentialite-des-demandes.md) | Confidentialité des demandes et mode support | Acceptée | 2026-12-12 |
| [0008](0008-securite-formulaires-et-comptes.md) | Captcha, limitation de débit, double authentification | Acceptée | 2026-12-12 |
| [0009](0009-adresses-et-confirmation.md) | Adresses, domaines, confirmation de l'e-mail, vitrine | Acceptée | 2026-12-12 |
| [0010](0010-paiement-manuel-et-essai.md) | Paiement manuel, essai gratuit, montée en gamme | Acceptée (paiement remplacé par 0019) | 2026-12-12 |
| [0011](0011-outillage-et-base-de-test.md) | Outillage et base de données de test | Acceptée | 2026-12-12 |
| [0012](0012-verification-email-maison.md) | Vérification de l'adresse e-mail par nos propres jetons | Acceptée | 2026-12-12 |
| [0013](0013-contenu-images-quotas.md) | Contenu de la page : images, quotas et produits | Acceptée | 2026-12-12 |
| [0014](0014-lecture-publique.md) | Lecture publique des pages d'entreprise | Acceptée | 2026-12-13 |
| [0015](0015-supports-mise-en-oeuvre.md) | Supports : mise en œuvre (étapes 3a et 3b) | Acceptée | 2026-12-13 |
| [0016](0016-studio-mise-en-oeuvre.md) | Studio : mise en œuvre (étapes 4a, 4b et 4c) | Acceptée | 2026-12-13 |
| [0017](0017-demandes-mise-en-oeuvre.md) | Demandes de devis : mise en œuvre (étapes 5a et 5b) | Acceptée | 2026-12-14 |
| [0018](0018-statistiques-mise-en-oeuvre.md) | Statistiques : mise en œuvre (étape 5c) | Acceptée | 2026-12-14 |
| [0019](0019-activation-manuelle-sans-paiement.md) | Aucun paiement dans l'application : activation manuelle des offres | Acceptée | 2026-12-15 |
| [0020](0020-lien-mot-de-passe-tout-navigateur.md) | Lien « mot de passe oublié » valable dans n'importe quel navigateur | Acceptée | 2026-12-18 |
| [0021](0021-confiance-et-moderation.md) | Signalements, modération graduée et badge vérifié | Acceptée | 2026-12-31 |
| [0022](0022-pilotage-et-mode-support.md) | Pilotage, journal, équipe et mode support | Acceptée | 2026-12-31 |
| [0023](0023-donnees-et-suppression-de-compte.md) | Données du client, pages légales et suppression du compte | Acceptée | 2026-12-31 |
| [0024](0024-animations.md) | Hero et animations | Acceptée | 2026-12-31 |

## Modèle

```markdown
# ADR NNNN — Titre

- Date : AAAA-MM-JJ
- Statut : Proposée | Acceptée | Remplacée par ADR n
- Questions de phase 0 : Q n

## Contexte
## Décision
## Conséquences
```

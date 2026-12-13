# Phase 1 — Étape 3 : les supports (QR code et NFC)

> Annonce de l'étape, conforme à la méthode de CLAUDE.md (§ 7).
>
> **Décisions du fondateur (2026-12-13) :** 1. domaine acheté plus tard, donc **aucun QR imprimé pour un client** avant qu'il soit en place ; 2. page admin minimale `/admin/supports` ; 3. cartes NFC à commander (NTAG215 ou NTAG216).

## Point de départ : où en est l'étape 2

Le fondateur a décidé le 2026-12-13 de passer à l'étape 3. Deux points du critère de sortie de l'étape 2 restent ouverts et sont suivis en parallèle :

| Point | État |
|---|---|
| vCard sur iPhone | validée par le fondateur le 2026-12-13 |
| vCard sur Android | à faire |
| Page rapide en 3G simulée | non atteint : environ 4,5 s avant le premier affichage, pour un objectif de 3 s (ADR 0014) |
| Contenu réel d'AGM Énergie (photos, équipe, chiffres) | à fournir par le client |

## Objectif

Qu'un **même code imprimé** (carte, kakemono, autocollant de véhicule…) ouvre toujours la bonne page, et que le client puisse **changer la destination sans réimprimer**.

- Chaque support a un code court et une adresse permanente : `bethelcard.com/c/{code}`.
- Le QR code est généré en SVG ; la puce NFC est programmée avec la même adresse suivie de `?n=1`.
- Un code neuf mène à une page d'activation ; le client le rattache à sa page en quelques gestes.
- Le client voit ses supports, les nomme, change leur destination, les désactive, et consulte leur historique.

**Critère de sortie (CLAUDE.md) :** changement de destination validé sur une vraie carte NFC.

Ce que l'étape **ne contient pas** :

| Élément | Étape |
|---|---|
| Comptage des scans et statistiques par support (la redirection transmet déjà le code, rien n'est encore enregistré) | 5 |
| Destination « demande de devis » (la page n'existe pas encore) | 5 |
| Console complète de Bethel Digital (paiements, modération) | 6 |
| Boutique et commande de supports en ligne, kit d'impression en PDF | phase 2 |

## Avancement

| Partie | État |
|---|---|
| 3a | faite le 2026-12-13 : tables, tests (26 assertions), redirection `/c/{code}` |
| 3b | faite le 2026-12-13 : activation, écran Supports (nom, destination, désactivation, historique, QR en SVG et PNG), administration des lots avec double authentification |
| 3c | en attente des cartes NFC |

## Découpage et points de contrôle

| Partie | Contenu | Point de contrôle |
|---|---|---|
| **3a. Codes et redirection** | tables `support_batches`, `supports`, `support_events` (ajout seul), RLS et tests ; génération des codes ; `/c/{code}` en 307 avec tous les états ; page « support inactif » | chaque état mène à la bonne page, tests au vert |
| **3b. Activation et espace client** | `/activer/{code}` ; `/espace/supports` (liste, nom, destination, désactivation, historique) ; QR en SVG et PNG à télécharger ; quotas (Starter 2, Business 5, Enterprise illimité) | tu actives un code depuis ton téléphone et tu changes sa destination |
| **3c. Essai réel** | création des codes de test par Bethel Digital ; programmation d'une carte NFC ; impression d'un QR | critère de sortie atteint |

Destinations possibles d'un support : la page de l'entreprise, la fiche d'un collaborateur (si elle a sa propre page), la liste des réalisations.

## À valider : trois décisions

### 1. Le nom de domaine, avant toute impression

Un QR code imprimé contient l'adresse complète. Un code imprimé avec `bethel-card.vercel.app` resterait lié à cette adresse **pour toujours**.

**Proposition :**
- acheter le domaine définitif maintenant et le brancher sur Vercel (je te guide, environ 30 minutes) ;
- d'ici là, seuls des codes **de test** sont créés, jamais imprimés pour un client ;
- l'essai NFC reste possible sans domaine, car une puce NFC se reprogramme.

### 2. Qui crée les codes, avant la console d'administration

L'ADR 0006 prévoit que Bethel Digital génère des lots de codes, puis les imprime ou les programme. La console complète arrive à l'étape 6.

**Proposition :** une page minimale `/admin/supports`, réservée au personnel de Bethel Digital : créer un lot (type, quantité, libellé), voir les codes et télécharger leurs QR. Chaque création est inscrite au journal d'audit. Elle sera intégrée à la console à l'étape 6.

Alternative : je crée les lots par un script, sans écran. C'est plus rapide, mais tu dépendrais de moi pour chaque lot.

### 3. Le matériel pour l'essai NFC

**Proposition :**
- cartes NFC vierges **NTAG215** ou **NTAG216** (lisibles par tous les iPhone et Android récents) ;
- programmation avec l'application gratuite **NFC Tools** (iPhone et Android) : écrire une adresse, puis verrouiller la puce une fois le client livré ;
- règle de fabrication (ADR 0006) : la puce reçoit toujours `…/c/{code}?n=1`.

À confirmer : as-tu déjà des cartes NFC vierges, ou faut-il en commander ?

## Fichiers prévus

| Fichier | Rôle |
|---|---|
| `supabase/migrations/…_supports.sql` | tables, statuts, historique en ajout seul, RLS, quotas, fonction `resolve_support` |
| `supabase/tests/011_supports_test.sql` | isolation entre entreprises, quotas, historique non modifiable, transitions d'état |
| `src/lib/supports/code.ts` | génération et lecture des codes (6 caractères, sans 0/O, 1/I/L) |
| `src/lib/supports/qr.ts` | QR code en SVG (et PNG pour le téléchargement) |
| `src/app/c/[code]/route.ts` | redirection 307, `Cache-Control: no-store` |
| `src/app/c/[code]/inactif/page.tsx` | page « Ce support n'est plus actif » |
| `src/app/activer/[code]/…` | parcours d'activation |
| `src/app/espace/supports/…` | liste et détail des supports |
| `src/app/admin/supports/…` | création des lots (si la décision 2 est validée) |
| `docs/decisions/0015-…` | ADR de l'étape |

## Dépendances

- Une bibliothèque de génération de QR code côté serveur (petite, sans dépendance réseau), à choisir et justifier dans l'ADR.
- Le domaine définitif pour les supports réels (décision 1).
- Des cartes NFC vierges et un téléphone compatible (décision 3).

## Tests prévus

- **Automatiques :** une entreprise ne voit ni ne modifie les supports d'une autre ; quotas par offre ; un client ne peut ni libérer un code ni le transférer à une autre entreprise ; l'historique ne se modifie pas ; la redirection répond en 307 avec `no-store` dans chaque état ; un code mal formé donne une page introuvable.
- **À la main :** activation depuis un téléphone ; changement de destination puis nouveau scan ; carte NFC sur iPhone et Android ; QR imprimé lu par l'appareil photo.

## Résultat attendu

Tu scannes une carte, elle ouvre la page d'AGM Énergie. Depuis ton espace, tu changes la destination vers la fiche d'un collaborateur. Tu rescannes la même carte, sans la reprogrammer : elle ouvre la fiche.

## Risques

| Risque | Parade |
|---|---|
| Codes imprimés avec une adresse provisoire | décision 1 ; les codes de test sont marqués comme tels |
| Mise en cache d'une ancienne destination par un téléphone | 307 et `no-store`, jamais 301 |
| Code deviné ou énuméré | 6 signes parmi 31 (environ 887 millions de combinaisons) ; un code non attribué ne révèle aucune information ; limitation de débit sur l'activation |
| Puce programmée sans `?n=1` | règle de fabrication rappelée dans l'écran de création des lots |
| Abonnement expiré | le support fonctionne toujours et mène à la version minimale, jamais à une erreur |

## Branche

`etape-3-supports`, créée à partir de `etape-2-page-publique`. Le site de test continue d'être publié depuis la branche de l'étape 2 jusqu'à la fusion dans `main`.

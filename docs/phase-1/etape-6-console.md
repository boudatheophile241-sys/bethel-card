# Étape 6 — Console d'administration : annonce

- Date : 2026-12-14
- Branche : `etape-6-console` (partie de `etape-5-demandes`)
- Cadrage :
  - `docs/phase-0/schema-donnees.md` § 9 (abonnements), § 10 (paiements, factures), § 13 (confiance, modération, support), § 14 (audit) ;
  - `docs/phase-0/routes.md` § 7 (console `/admin`) et `/espace/abonnement`, `/{entreprise}/signaler` ;
  - ADR 0003 (expiration), 0007 (confidentialité des demandes, mode support), 0008 (captcha), 0010 (paiement manuel, essai, montée en gamme).
- Critère de sortie (CLAUDE.md) : **pilote avec 5 à 10 clients réels** (forage, solaire, BTP en priorité).

## Où en sont les étapes précédentes

| Point | État |
|---|---|
| Étape 5 : en ligne sur le site de test | fait le 2026-12-14 |
| Étape 5 : secret des tâches planifiées, e-mails réels (domaine), scénario B des statistiques | reportés par le fondateur |
| Étape 4 : essai avec la personne d'AGM Énergie | à faire |
| Étape 3 : essai sur une vraie carte NFC | en attente des cartes |
| Étape 2 : vCard sur Android, vitesse en 3G, vrai contenu AGM | ouverts |

## Ce qui existe déjà

- `/admin` réservé à l'équipe Bethel Digital, avec **double authentification obligatoire** (TOTP) ; un compte d'équipe existe.
- Création des lots de supports (`/admin/supports`, étape 3).
- Rôles d'équipe : `super_admin`, `operations` (paiements, supports), `moderator`, `support`.
- À l'inscription, chaque entreprise reçoit un **essai de 14 jours sur Business**. L'expiration fait passer la page en version minimale (contenu masqué, jamais supprimé).
- Journal d'audit en ajout seul (écrit par les actions sensibles, sans écran de lecture).
- État « suspendue » déjà géré par la page publique (« temporairement indisponible »).

Il manque : les paiements, l'abonnement côté client, la modération, les signalements, le badge vérifié, le mode support et l'écran du journal.

## Objectif

Permettre à Bethel Digital de faire tourner le service avec de vrais clients :
- encaisser (Orange Money, Moov Money, virement) et activer immédiatement après validation manuelle, sans jamais présenter une déclaration comme un paiement reçu ;
- gérer la fin d'essai, l'échéance et le renouvellement ;
- modérer a posteriori, de façon graduée, motivée, notifiée et annulable ;
- accorder le badge « entreprise vérifiée » (RCCM) ;
- aider un client sans voir ses demandes, sauf s'il ouvre lui-même le mode support (2 h, chaque lecture journalisée) ;
- tout tracer dans le journal d'audit.

## Découpage proposé

| Partie | Contenu | Point de contrôle |
|---|---|---|
| **6a. Abonnements et paiements** | Tables `payments`, `invoices`, `payment_methods` (numéros marchands). Client : `/espace/abonnement` (offre, échéance, historique), `/espace/abonnement/payer` (offre, période, instructions, déclaration : numéro, référence, capture facultative), statut « En validation ». Console : `/admin/entreprises` (liste, recherche, fiche), `/admin/paiements` (valider ou refuser avec motif). La validation crée ou prolonge l'abonnement, numérote le reçu, journalise et notifie, en une seule transaction. Montée en gamme au prorata. Tâche horaire : rappel à J-7, délai de grâce de 7 jours, puis version minimale. | Tests : montant toujours calculé par le serveur ; aucune activation sans validation `operations`/`super_admin` ; double validation impossible ; prorata (bornes, mensuel → annuel) ; expiration → version minimale, renouvellement → contenu revenu intact |
| **6b. Confiance et modération** | `/{entreprise}/signaler` (captcha, débit). Détection automatique des liens suspects à la publication (raccourcisseurs, schémas interdits, domaines sur liste, mots d'arnaque). `/admin/moderation` : avertir → masquer un contenu → suspendre → supprimer, avec motif obligatoire, notification au client et annulation. Le masquage de modération s'ajoute à celui des droits. `/espace` : le client voit les actions qui le concernent (motif, sans le nom de l'agent). Badge vérifié : demande avec RCCM et IFU (document en stockage privé), `/admin/verifications`. | Tests : l'entreprise signalée ne voit pas les signalements ; chaque niveau masque ce qu'il doit et l'annulation rétablit tout ; un `support` ne peut pas modérer ; page suspendue servie en 200 `noindex` |
| **6c. Pilotage, journal et mode support** | `/admin` (vue générale : inscriptions, paiements à valider, signalements ouverts, revenus validés), `/admin/journal` (filtres), `/admin/demandes` et `/admin/statistiques` (agrégats seulement, aucun contenu), `/admin/equipe` (rôles). Mode support : le client l'ouvre dans ses paramètres (motif, 2 h), l'agent lit les demandes pendant la session, chaque lecture est journalisée, le client peut fermer l'accès. | Tests : aucun agent ne lit une demande hors session ; session expirée ou fermée → refus ; chaque lecture écrite dans le journal, visible par le propriétaire |

Chaque partie est terminée, testée et essayée dans le navigateur avant la suivante.

## Décisions prises (techniques, conformes au cadrage)

- **Aucune écriture d'abonnement par le client.** Le client déclare ; seule une fonction serveur, appelée par un agent `operations` ou `super_admin` avec double authentification, active.
- **Montant attendu** calculé par la base à partir de `plans` (et du prorata), jamais transmis par le navigateur.
- **Couche « fournisseur de paiement »** : interface `PaymentProvider`, implémentation MVP `ManualProvider`. L'agrégateur (phase 2) se branchera sans toucher aux écrans.
- **Captures de reçu et documents RCCM** dans un espace de stockage **privé**, lus par lien temporaire. Images seulement (JPEG, PNG, WebP) et PDF pour le RCCM, taille limitée.
- **Rôles appliqués en base** (fonctions `security definer` qui vérifient le rôle d'équipe et la double authentification), pas seulement dans l'interface.
- **Confidentialité des demandes (ADR 0007)** inchangée : la console n'affiche que des nombres, sauf en mode support ouvert par le client.
- **Notifications** : e-mail et espace client (ADR 0001). Aucun message WhatsApp automatique en MVP.

## Décisions à valider par le fondateur

1. **Le découpage 6a, 6b, 6c**, chacune vérifiée avant la suivante.
2. **Les moyens de paiement affichés au client.** Les numéros marchands Orange Money et Moov Money et le compte bancaire de Bethel Digital seront saisis par toi dans la console (`super_admin`), jamais dans le code ni dans Git. Les as-tu déjà (numéros marchands, nom affiché au payeur) ?
3. **Le document remis après paiement.**
   - Recommandé pour le pilote : un **reçu** numéroté (`BC-2026-000001`), consultable et imprimable depuis l'espace client, avec les mentions de Bethel Digital (raison sociale, RCCM, IFU, adresse).
   - Variante : une vraie facture PDF conforme. Elle demande de connaître le régime fiscal de Bethel Digital (TVA ou non) ; elle peut venir après le pilote.
   - Dans les deux cas, j'ai besoin de tes mentions légales (tu les saisiras dans la console).
4. **La montée en gamme au prorata** (ADR 0010) dès 6a, ou plus simple pour le pilote : nouvelle offre **à la prochaine échéance** seulement. Recommandé : le prorata, déjà décidé, testé par des cas chiffrés.
5. **L'objectif de délai de validation** affiché au client après sa déclaration, par exemple « sous 24 h ouvrées ».

## Décisions du fondateur (2026-12-14)

1. Découpage validé : 6a, puis 6b, puis 6c, chacune vérifiée avant la suivante.
2. Moyens de paiement : numéros marchands Orange Money et Moov Money et compte bancaire saisis par le fondateur dans la console (`super_admin`), jamais dans le code ni dans Git. Tant qu'aucun moyen n'est saisi, la page de paiement l'indique et n'accepte pas de déclaration.
3. Document remis après paiement : **reçu numéroté** (`BC-2026-000001`) consultable et imprimable dans l'espace client, avec les mentions légales de Bethel Digital (raison sociale, RCCM, IFU, adresse) saisies dans la console. Facture conforme après le pilote.
4. Montée en gamme : **au prorata** des jours restants, dès 6a (ADR 0010).
5. Délai de validation affiché au client : **« sous 24 h ouvrées »**.

## Dépendances

| Élément | Pour | État |
|---|---|---|
| Numéros marchands et compte bancaire | 6a | à fournir par toi (saisie dans la console) |
| Mentions légales de Bethel Digital (RCCM, IFU, adresse) | 6a | à fournir par toi |
| E-mails réels (domaine vérifié dans Resend) | 6a, 6b (prévenir l'équipe d'une déclaration, le client d'une validation ou d'une modération) | reporté ; sans lui, notifications dans l'espace et la console seulement |
| **Environnement de production** : domaine `bethelcard.com`, projet Supabase de production, sauvegardes, test de restauration | **pilote** | à faire avant le pilote : les QR imprimés pour de vrais clients doivent porter le domaine définitif, et leurs données ne doivent pas vivre dans la base de développement |

## Fichiers prévus

- `supabase/migrations/…_paiements.sql`, `…_moderation.sql`, `…_mode_support.sql` (tables, RLS, fonctions, tâches horaires) ;
- `supabase/tests/018_paiements_test.sql`, `019_moderation_test.sql`, `020_mode_support_test.sql` ;
- `src/lib/payments/` (`PaymentProvider`, `ManualProvider`, prorata, schémas Zod) ;
- `src/lib/moderation/` (détection des liens suspects, testée) ;
- `src/app/espace/abonnement/…`, `src/app/[entreprise]/signaler/…`, `src/app/espace/parametres/…` (mode support, badge) ;
- `src/app/admin/…` : navigation, vue générale, entreprises, paiements, modération, vérifications, journal, demandes, statistiques, équipe ;
- `docs/decisions/0019-…` (paiements), `0020-…` (modération et mode support).

## Tests à faire

- pgTAP sur Supabase : isolation entre entreprises, rôles d'équipe (un `support` ne valide pas un paiement, un `operations` ne modère pas), double authentification exigée, montant serveur, transitions d'abonnement, masquage et annulation, mode support.
- Tests unitaires : prorata, détection des liens suspects, schémas de déclaration et de signalement.
- Essais navigateur à chaque partie, données d'essai supprimées ensuite.

## Résultat attendu

Un client paie par Orange Money, déclare son paiement, voit « En validation » ; l'équipe valide dans la console ; l'offre est active aussitôt, avec reçu, journal et notification. Une page abusive est signalée, masquée ou suspendue avec motif, puis rétablie si besoin. Bethel Digital peut accompagner un client sans lire ses demandes.

## Risques

- **Le pilote dépend de la production** (domaine, base séparée). C'est la tâche la plus longue en délai (achat et DNS) ; à lancer en parallèle de 6a.
- **Erreur de validation** (mauvais client, mauvais montant) : refus avec motif, annulation journalisée, montant affiché à côté de la référence à vérifier.
- **Captures de reçu** : données personnelles (numéro du payeur). Stockage privé, conservation limitée, jamais dans les journaux.
- **Charge de modération** : faible au pilote ; la détection automatique ne bloque rien, elle signale à l'équipe.

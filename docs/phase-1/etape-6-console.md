# Étape 6 — Console d'administration : annonce

- Date : 2026-12-14
- Branche : `etape-6-console` (partie de `etape-5-demandes`)
- Cadrage :
  - `docs/phase-0/schema-donnees.md` § 9 (abonnements), § 10 (paiements, factures), § 13 (confiance, modération, support), § 14 (audit) ;
  - `docs/phase-0/routes.md` § 7 (console `/admin`) et `/espace/abonnement`, `/{entreprise}/signaler` ;
  - ADR 0003 (expiration), 0007 (confidentialité des demandes, mode support), 0008 (captcha), 0010 (essai, montée en gamme ; paiement remplacé par l'ADR 0019).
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
- Rôles d'équipe : `super_admin`, `operations` (offres, supports), `moderator`, `support`.
- À l'inscription, chaque entreprise reçoit un **essai de 14 jours sur Business**. L'expiration fait passer la page en version minimale (contenu masqué, jamais supprimé).
- Journal d'audit en ajout seul (écrit par les actions sensibles, sans écran de lecture).
- État « suspendue » déjà géré par la page publique (« temporairement indisponible »).

Il manque : l'activation des offres dans la console, l'abonnement côté client, la modération, les signalements, le badge vérifié, le mode support et l'écran du journal.

## Objectif

Permettre à Bethel Digital de faire tourner le service avec de vrais clients :
- activer ou prolonger l'offre d'une entreprise depuis la console, une fois le paiement encaissé par Bethel Digital **en dehors de l'application** (décision du 2026-12-15) ;
- gérer la fin d'essai, l'échéance et le renouvellement ;
- modérer a posteriori, de façon graduée, motivée, notifiée et annulable ;
- accorder le badge « entreprise vérifiée » (RCCM) ;
- aider un client sans voir ses demandes, sauf s'il ouvre lui-même le mode support (2 h, chaque lecture journalisée) ;
- tout tracer dans le journal d'audit.

## Découpage proposé

| Partie | Contenu | Point de contrôle |
|---|---|---|
| **6a. Abonnements (activation manuelle)** | Aucune page de paiement. Console : `/admin/entreprises` (liste, recherche, offre, échéance, fiche) ; sur la fiche, **activer ou prolonger** une offre (offre, période mensuelle ou annuelle, date de début) en notant le montant encaissé, le moyen (Orange Money, Moov Money, virement, espèces) et une référence facultative, avec motif ; **corriger** une activation erronée (annulation journalisée). Table `subscription_grants` (historique des activations). Montant **indicatif** calculé par le serveur (prix de l'offre, −20 % en annuel, prorata en cas de montée en gamme) pour aider l'agent. Client : `/espace/abonnement` en lecture (offre, échéance, droits, historique des activations sans le détail interne, « Pour renouveler, contactez Bethel Digital » avec WhatsApp). Tâche horaire : rappel à J-7 (espace client), délai de grâce de 7 jours, puis version minimale. | Tests : seul un agent `operations`/`super_admin` avec double authentification active ; aucune écriture d'abonnement par le client ; prolongation qui s'ajoute à l'échéance en cours ; prorata indicatif (bornes, mensuel → annuel) ; expiration → version minimale, réactivation → contenu revenu intact |
| **6b. Confiance et modération** | `/{entreprise}/signaler` (captcha, débit). Détection automatique des liens suspects à la publication (raccourcisseurs, schémas interdits, domaines sur liste, mots d'arnaque). `/admin/moderation` : avertir → masquer un contenu → suspendre → supprimer, avec motif obligatoire, notification au client et annulation. Le masquage de modération s'ajoute à celui des droits. `/espace` : le client voit les actions qui le concernent (motif, sans le nom de l'agent). Badge vérifié : demande avec RCCM et IFU (document en stockage privé), `/admin/verifications`. | Tests : l'entreprise signalée ne voit pas les signalements ; chaque niveau masque ce qu'il doit et l'annulation rétablit tout ; un `support` ne peut pas modérer ; page suspendue servie en 200 `noindex` |
| **6c. Pilotage, journal et mode support** | `/admin` (vue générale : inscriptions, échéances proches, signalements ouverts, revenus notés), `/admin/journal` (filtres), `/admin/demandes` et `/admin/statistiques` (agrégats seulement, aucun contenu), `/admin/equipe` (rôles). Mode support : le client l'ouvre dans ses paramètres (motif, 2 h), l'agent lit les demandes pendant la session, chaque lecture est journalisée, le client peut fermer l'accès. | Tests : aucun agent ne lit une demande hors session ; session expirée ou fermée → refus ; chaque lecture écrite dans le journal, visible par le propriétaire |

Chaque partie est terminée, testée et essayée dans le navigateur avant la suivante.

## Décisions prises (techniques, conformes au cadrage)

- **Aucun paiement dans l'application, aucune écriture d'abonnement par le client.** Seule une fonction serveur, appelée par un agent `operations` ou `super_admin` avec double authentification, active ou prolonge une offre.
- **Montant indicatif** calculé par la base à partir de `plans` (et du prorata) ; le montant noté par l'agent sert au suivi des revenus, il n'est jamais présenté au client comme un paiement reçu par l'application.
- **Documents RCCM** dans un espace de stockage **privé**, lus par lien temporaire. Images seulement (JPEG, PNG, WebP) et PDF pour le RCCM, taille limitée.
- **Rôles appliqués en base** (fonctions `security definer` qui vérifient le rôle d'équipe et la double authentification), pas seulement dans l'interface.
- **Confidentialité des demandes (ADR 0007)** inchangée : la console n'affiche que des nombres, sauf en mode support ouvert par le client.
- **Notifications** : e-mail et espace client (ADR 0001). Aucun message WhatsApp automatique en MVP.

## Décisions proposées le 2026-12-14

Les points 2 à 5 sont remplacés par la décision du 2026-12-15 (voir plus bas).


1. **Le découpage 6a, 6b, 6c**, chacune vérifiée avant la suivante.
2. **Les moyens de paiement affichés au client.** Les numéros marchands Orange Money et Moov Money et le compte bancaire de Bethel Digital seront saisis par toi dans la console (`super_admin`), jamais dans le code ni dans Git. Les as-tu déjà (numéros marchands, nom affiché au payeur) ?
3. **Le document remis après paiement.**
   - Recommandé pour le pilote : un **reçu** numéroté (`BC-2026-000001`), consultable et imprimable depuis l'espace client, avec les mentions de Bethel Digital (raison sociale, RCCM, IFU, adresse).
   - Variante : une vraie facture PDF conforme. Elle demande de connaître le régime fiscal de Bethel Digital (TVA ou non) ; elle peut venir après le pilote.
   - Dans les deux cas, j'ai besoin de tes mentions légales (tu les saisiras dans la console).
4. **La montée en gamme au prorata** (ADR 0010) dès 6a, ou plus simple pour le pilote : nouvelle offre **à la prochaine échéance** seulement. Recommandé : le prorata, déjà décidé, testé par des cas chiffrés.
5. **L'objectif de délai de validation** affiché au client après sa déclaration, par exemple « sous 24 h ouvrées ».

## Décisions du fondateur

2026-12-14 :
1. Découpage validé : 6a, puis 6b, puis 6c, chacune vérifiée avant la suivante.

2026-12-15 (remplace les décisions 2 à 5 du 2026-12-14) :
- **L'application ne reçoit aucun paiement.** Bethel Digital encaisse en dehors ; l'admin active ou prolonge l'offre dans la console. Plus de page de paiement, de déclaration, de numéros marchands, de reçu ni de délai de validation affiché (ADR 0019).
- Montée en gamme : immédiate à l'activation ; la console indique le montant au prorata à encaisser.

## Dépendances

| Élément | Pour | État |
|---|---|---|
| E-mails réels (domaine vérifié dans Resend) | 6a, 6b (prévenir le client d'une activation, d'une échéance ou d'une modération) | reporté ; sans lui, notifications dans l'espace et la console seulement |
| **Environnement de production** : domaine `bethelcard.com`, projet Supabase de production, sauvegardes, test de restauration | **pilote** | à faire avant le pilote : les QR imprimés pour de vrais clients doivent porter le domaine définitif, et leurs données ne doivent pas vivre dans la base de développement |

## Fichiers prévus

- `supabase/migrations/…_abonnements.sql`, `…_moderation.sql`, `…_mode_support.sql` (tables, RLS, fonctions, tâches horaires) ;
- `supabase/tests/018_abonnements_test.sql`, `019_moderation_test.sql`, `020_mode_support_test.sql` ;
- `src/lib/subscriptions/` (prorata indicatif, schémas Zod) ;
- `src/lib/moderation/` (détection des liens suspects, testée) ;
- `src/app/espace/abonnement/…`, `src/app/[entreprise]/signaler/…`, `src/app/espace/parametres/…` (mode support, badge) ;
- `src/app/admin/…` : navigation, vue générale, entreprises et offres, modération, vérifications, journal, demandes, statistiques, équipe ;
- `docs/decisions/0019-activation-manuelle-sans-paiement.md` (fait), `0021-…` (modération et mode support).

## Tests à faire

- pgTAP sur Supabase : isolation entre entreprises, rôles d'équipe (un `support` n'active pas d'offre, un `operations` ne modère pas), double authentification exigée, transitions d'abonnement, masquage et annulation, mode support.
- Tests unitaires : prorata indicatif, détection des liens suspects, schémas d'activation et de signalement.
- Essais navigateur à chaque partie, données d'essai supprimées ensuite.

## Résultat attendu

Un client paie Bethel Digital en dehors de l'application ; l'agent active ou prolonge son offre dans la console ; l'offre est active aussitôt, journalisée, et le client voit sa nouvelle échéance. Une page abusive est signalée, masquée ou suspendue avec motif, puis rétablie si besoin. Bethel Digital peut accompagner un client sans lire ses demandes.

## Risques

- **Le pilote dépend de la production** (domaine, base séparée). C'est la tâche la plus longue en délai (achat et DNS) ; à lancer en parallèle de 6a.
- **Revenus suivis à la main** : le montant noté par l'agent n'est pas contrôlé par un fournisseur de paiement ; le rapprochement avec les relevés Orange Money, Moov Money et bancaires reste à faire hors de l'application.
- **Erreur d'activation** (mauvaise entreprise, mauvaise offre) : confirmation qui affiche le nom de l'entreprise et la nouvelle échéance ; annulation journalisée.
- **Charge de modération** : faible au pilote ; la détection automatique ne bloque rien, elle signale à l'équipe.

## Avancement

| Partie | État | Vérifications |
|---|---|---|
| 6a. Abonnements (activation manuelle) | fait ; essai de la console réussi avec le fondateur le 2026-12-31. en ligne sur le site de test depuis le 2026-12-31 (`7d3f3fd`). Reste à voir : la page Abonnement, connecté en client | Base : 18 fichiers au vert sur Supabase (dont 45 assertions pour les abonnements : rôles, double authentification, aperçu et prorata chiffrés, prolongation, montée en gamme, descente refusée, double envoi refusé, annulation, états, lecture client). 114 tests unitaires. Pages console et abonnement protégées (renvoi vers la connexion). Fonctions de la console essayées sur les données de développement, sans rien modifier. **Essai du 2026-12-31** (AGM Énergie, base de développement) : double authentification installée ; activation Business 1 mois « Offert » jusqu'au 31 janvier 2027, page publique complète aussitôt ; annulation avec motif, retour à la version minimale ; les deux actions sont au journal. L'essai a révélé un défaut, corrigé : la confirmation était toujours refusée pour une nouvelle période ou une montée en gamme. Voir ADR 0019. |
| 6b. Confiance et modération | fait ; en ligne sur le site de test depuis le 2026-12-31 (`6b8f97a`). Un vrai signalement a été reçu puis classé sans suite dans la console en ligne le 2026-12-31. Reste à essayer : l'e-mail au client (domaine à acheter) | Base : 56 assertions sur Supabase (signalements invisibles de l'entreprise, rôles, double authentification, chaque niveau et son annulation, détection, badge). 123 tests unitaires, build réussi. **Essai du 2026-12-31** (BethelDigital, en local) : avertissement puis annulation, décision visible dans l'espace client ; demande de badge avec PDF factice, ouverture du document privé, refus motivé ; demande, fichier et e-mails d'essai supprimés, journal conservé, une visite d'essai reste dans les statistiques d'AGM (table en ajout seul). Masquage, suspension et suppression : vérifiés par les tests, pas à l'écran. L'essai a révélé deux défauts, corrigés : identifiants de champs en double, et touche Entrée qui accordait le badge. Voir ADR 0021. |
| 6c. Pilotage, journal et mode support | fait, pas encore en ligne sur le site de test (la migration est appliquée à la base partagée) | Base : 56 assertions sur Supabase (aucune lecture hors accès, expiré ou fermé ; chaque lecture au journal et visible du client ; nombres seulement ; rôles, double authentification, équipe). 130 tests unitaires, build réussi. **Essai du 2026-12-31** (BethelDigital, en local) : pages de pilotage ; accès ouvert, liste et fausse demande lues, lectures visibles du client, fermeture, refus aussitôt. Fausse demande supprimée ; l'accès et les lectures restent au journal. Pas essayé à l'écran : ajout et retrait d'un agent (vérifiés par les tests). Corrige une lecture trop large du journal par le propriétaire. Voir ADR 0022. |

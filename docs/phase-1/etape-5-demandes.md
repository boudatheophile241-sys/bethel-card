# Étape 5 — Demandes et statistiques de base : annonce

- Date : 2026-12-14
- Branche : `etape-5-demandes` (partie de `etape-4-studio`)
- Cadrage :
  - `docs/phase-0/schema-donnees.md` § 8 (demandes) et § 11 (statistiques) ;
  - `docs/phase-0/droits-par-offre.md` (demandes, statistiques) ;
  - `docs/phase-0/routes.md` (`/{entreprise}/devis`, `/espace/demandes`, `/espace/statistiques`) ;
  - ADR 0001 (notifications), 0003 (conservation), 0007 (confidentialité des demandes), 0008 (captcha et débit), 0009 et 0012 (confirmation de l'e-mail).
- Critère de sortie (CLAUDE.md) : **chiffres conformes à des tests contrôlés.**

## Où en sont les étapes précédentes

| Point | État |
|---|---|
| Étape 4 : essai avec la personne d'AGM Énergie (critère de sortie) | à faire ; ses corrections passeront avant le code de l'étape 5 |
| Étape 3c : essai sur une vraie carte NFC | en attente des cartes |
| Étape 2 : vCard sur Android, vitesse en 3G (environ 4,5 s, cible 3 s), vrai contenu AGM | ouverts |

CLAUDE.md demande de ne pas lancer une grande étape tant que la précédente ne marche pas. Cette annonce ne contient pas de code : elle prépare l'étape 5 pendant l'essai de l'étape 4.

## Objectif

Fermer le circuit **scan → demande → rapport**, qui fait la différence de Bethel Card :
- un visiteur envoie une demande de devis depuis la page, protégée par un captcha et une limitation de débit ;
- la demande est enregistrée, puis signalée au bon destinataire par e-mail et dans l'espace client ;
- l'entreprise la traite : statut, notes, réponse WhatsApp d'un clic ;
- une relance part si la demande reste sans réponse 24 h ;
- l'entreprise voit ses chiffres, en séparant consultations, interactions, demandes et conversions, par support et par canal (QR ou NFC).

Aujourd'hui, le bouton « Demander un devis » ouvre seulement WhatsApp : la demande n'est ni enregistrée, ni comptée, ni relancée. Aucune statistique n'est encore mesurée.

## Découpage proposé

| Partie | Contenu | Point de contrôle |
|---|---|---|
| **5a. Formulaire et réception** | Tables `leads`, `lead_notes`, `lead_events`, `rate_limits` (RLS) ; page `/{entreprise}/devis` qui marche sans JavaScript ; captcha Turnstile ; limitation de débit ; consentement ; choix du service ; formulaire remplacé par WhatsApp et Appel tant que l'e-mail du propriétaire n'est pas confirmé ; après l'envoi, « Continuer sur WhatsApp » | Tests RLS au vert : aucune autre entreprise et aucun membre de Bethel Digital ne lit une demande ; captcha manquant ou débit dépassé refusés |
| **5b. Notifications et boîte de réception** | E-mail (Resend) et notification dans l'espace ; `/espace/demandes` : liste, détail, statuts, notes, historique (Business et plus), simple liste en Starter ; envoi au responsable du service (Business et plus) ; relance à 24 h ; export CSV | Une demande d'essai arrive chez le bon responsable ; la relance part quand on simule 24 h sans réponse |
| **5c. Statistiques** | Table d'événements en ajout seul, puis agrégats par jour ; mesure après affichage de la page ; robots et aperçus de liens (WhatsApp, Facebook…) exclus ; canal QR ou NFC lu depuis `/c/{code}` ; clics WhatsApp, appel, e-mail, site, vCard, partage ; `/espace/statistiques` et chiffres du tableau de bord, selon l'offre | **Critère de sortie** : protocole de tests contrôlés (scans, partages WhatsApp, robots simulés) et chiffres affichés identiques aux chiffres attendus |

## Décisions prises (techniques, conformes au cadrage)

- **Le formulaire a sa propre page, `/{entreprise}/devis`.** Turnstile est un service tiers appelé par le navigateur. On ne le charge que sur cette page, jamais sur la page de l'entreprise (ADR 0008) : la page reste légère en 3G et ne parle à aucun tiers. Un service peut être présélectionné (`?service=`).
- **Écriture des demandes côté serveur uniquement**, après vérification du captcha, du débit et du droit `lead_form`. Les visiteurs n'ont aucun accès direct à la table.
- **Limitation de débit en base**, par empreinte de l'adresse IP et de la page, jamais l'adresse en clair, purge régulière (ADR 0008).
- **Confidentialité des demandes (ADR 0007).** Seuls le propriétaire et les administrateurs de l'entreprise lisent ses demandes. L'équipe Bethel Digital n'y a pas accès, sauf en « mode support » ouvert par le client et journalisé. Ce mode viendra avec la console (étape 6) ; d'ici là, aucun accès.
- **Textes bruts seulement** (nom, message, notes) : aucun HTML. Numéro WhatsApp contrôlé au format international.
- **Conservation des demandes (ADR 0003)** : 12 mois par défaut, réglable à 6, 12 ou 24 mois. Les coordonnées sont ensuite effacées ; une ligne anonyme reste pour les statistiques.
- **Couche « canal de notification » (ADR 0001)** : canaux e-mail et espace client. Aucun message WhatsApp automatique en MVP, et aucun texte ne doit le promettre. Le canal WhatsApp se branchera plus tard sans changer le code métier.
- **Statistiques sans suivi des visiteurs** : ni adresse IP, ni cookie, ni identifiant persistant, ni empreinte. Une consultation est comptée une seule fois par chargement, grâce à un jeton à usage unique placé dans la page. La redirection `/c/{code}` ne compte rien : c'est la page qui compte la consultation, une fois affichée.
- **Droits par offre vérifiés côté serveur** (`lead_inbox`, `lead_routing`, `lead_reminder`, `analytics_level`, `analytics_history_days`).

## Dépendances

| Élément | Pour | État |
|---|---|---|
| Cloudflare Turnstile (clé du site, clé secrète) | 5a | **fait** le 2026-12-14 : présentes en local et sur Vercel (Production) |
| Compte Resend et **nom de domaine vérifié** pour l'adresse d'expédition | 5b | à créer : sans domaine vérifié, Resend n'envoie qu'à l'adresse du compte |
| Tâches planifiées (relance 24 h, agrégats, purges) | 5b, 5c | voir la décision 3 |
| Téléphones pour le protocole de tests (un iPhone, un Android) et un compte WhatsApp | 5c | à prévoir |

## Décisions à valider par le fondateur

1. **Le découpage 5a, 5b, 5c**, chaque partie vérifiée avant la suivante.
2. **Les deux boutons de la page.**
   - « Demander un devis » ouvre le formulaire : la demande est enregistrée, mesurée et relancée.
   - « WhatsApp » reste à côté, pour qui préfère écrire directement. Ces contacts sont comptés comme des clics WhatsApp, pas comme des demandes, car on ne voit pas la conversation.
   - Variante : garder « Demander un devis » vers WhatsApp et ne mettre le formulaire qu'en second choix. Elle est déconseillée : le circuit demande → relance → statistiques ne fonctionnerait pas.
3. **Les tâches planifiées.**
   - Recommandé : les tâches planifiées de Supabase (`pg_cron`), toutes les heures, qui appellent une adresse protégée de l'application pour envoyer les e-mails. Gratuit, et la relance part entre 24 h et 25 h.
   - Variante : les tâches planifiées de Vercel. Avec l'offre gratuite, elles ne tournent qu'une fois par jour, et la relance partirait entre 24 h et 48 h.
4. **Le formulaire** : nom, numéro WhatsApp (obligatoire), e-mail (facultatif), localité (facultative), service, message (1 000 caractères au plus), case de consentement à la transmission de la demande à l'entreprise.
5. **L'adresse d'expédition des e-mails** : quel domaine ? Par exemple `bethelcard.com`, s'il est acheté, ou un domaine de Bethel Digital, avec une adresse du type `demandes@…`.

## Décisions du fondateur (2026-12-14)

1. Découpage validé : 5a, puis 5b, puis 5c, chacune vérifiée avant la suivante.
2. « Demander un devis » ouvre le formulaire ; le bouton WhatsApp reste à côté.
3. Tâches planifiées : Supabase (`pg_cron`), toutes les heures.
4. Formulaire : champs proposés, sans remarque du fondateur.
5. Adresse d'expédition : domaine `bethelcard.com` (à acheter ou à vérifier dans Resend avant 5b).

## Avancement

| Partie | État | Vérifications |
|---|---|---|
| 5a. Formulaire et réception | fait (non mis en ligne : attend 5b pour prévenir l’entreprise) | Base : 15 fichiers de tests, 221 assertions au vert sur Supabase (dont 22 pour les demandes : isolation, aucun accès de l'équipe Bethel Digital, refus, routage, débit). 92 tests unitaires. Navigateur : formulaire fermé (adresse non confirmée) remplacé par WhatsApp et Appel ; page AGM inchangée. Essai du formulaire ouvert le 2026-12-14 (compte AGM confirmé le temps de l’essai, clés de test Cloudflare) : boutons vers le formulaire avec service présélectionné, erreurs affichées et saisie conservée, demande enregistrée (numéro normalisé, effacement à 12 mois, aucune IP en clair), « Continuer sur WhatsApp » avec le service ; demande d’essai supprimée et compte remis à l’état non confirmé. Voir ADR 0017. |
| 5b. Notifications et boîte de réception | fait ; configuration de l’envoi réel à faire (Resend, secrets) | Base : 16 fichiers, 252 assertions au vert sur Supabase (dont 31 pour le suivi : destinataires, isolation, droits par offre, relance, effacement, export). 97 tests unitaires. Tâche planifiée `bethel-taches-horaires` active sur Supabase. Essai navigateur du 2026-12-14 (compte AGM confirmé le temps de l’essai) : demande envoyée, e-mail construit et écrit dans le terminal (ligne « ignorée », jamais « envoyée »), boîte de réception, statut, responsable, note, historique, notification lue à l’ouverture, export CSV journalisé ; données d’essai supprimées et compte remis à l’état non confirmé (l’entrée d’audit de l’export reste, le journal étant en ajout seul). Voir ADR 0017. |
| 5c. Statistiques | fait ; scénario B (téléphones, vraie carte NFC) à faire en ligne | Base : 17 fichiers, 277 assertions au vert sur Supabase (dont 25 pour les statistiques). 110 tests unitaires. Scénario A du protocole conforme (voir `protocole-tests-statistiques.md`). Voir ADR 0018. |

# ADR 0017 — Demandes de devis : mise en œuvre (étape 5a)

- Date : 2026-12-14
- Statut : Acceptée
- Lié à : ADR 0001, 0003, 0007, 0008, 0012 ; annonce `docs/phase-1/etape-5-demandes.md`

## Contexte
Le bouton « Demander un devis » ouvrait seulement WhatsApp : la demande n'était ni enregistrée, ni comptée, ni relançable. L'étape 5a ajoute le formulaire et la réception, sans notification (5b) ni statistiques (5c).

## Décision
- **Tables** `leads`, `lead_notes`, `lead_events` (migration `20261214000100_demandes.sql`). Lecture : propriétaire et administrateurs de l'entreprise. Aucune politique pour l'équipe Bethel Digital (ADR 0007) ; le mode support viendra avec la console. Aucune écriture directe : les changements de statut et les notes passeront par des fonctions (5b).
- **Envoi** : `submit_lead`, réservée à la clé secrète. Elle vérifie que l'entreprise reçoit des demandes (`private.accepts_leads` : droit `lead_form`, page complète, adresse du propriétaire confirmée), le service (publié, de la même entreprise), le consentement, puis fixe la date d'effacement (`lead_retention_months`). En Business et plus, la demande est attribuée au responsable du service s'il est actif, publié et désigné pour recevoir des demandes.
- **Ordre des contrôles dans l'action serveur** : validation Zod → limitation de débit → captcha → `submit_lead`. La limitation passe avant le captcha pour ne pas appeler Cloudflare à chaque tentative abusive.
- **Limitation de débit** : table `rate_limits`, clé = HMAC (clé secrète du serveur) de l'IP et de la portée. Règles : 3 demandes en 10 minutes par entreprise, 10 par jour toutes entreprises confondues. Purge au fil de l'eau des fenêtres de plus d'un jour.
- **Captcha** : Turnstile en rendu explicite, chargé seulement sur `/{entreprise}/devis`. Sans clé configurée, le formulaire n'est pas affiché (jamais de captcha simulé). L'IP n'est pas transmise à Cloudflare.
- **Page publique** : `get_public_page` renvoie `accepts_leads`. Les boutons « Demander un devis » mènent au formulaire quand il est ouvert, sinon au message WhatsApp prérempli (Q 25). Le formulaire fermé affiche WhatsApp et Appel.
- **Après l'envoi** : « Continuer sur WhatsApp » vers le responsable du service, sinon vers l'entreprise. La confirmation reste sur la même page (pas de `/devis/merci`), pour ne pas mettre de données dans l'adresse.
- **Source** : `?via={code}` (support actif de la même entreprise) est conservé dans la demande. La transmission de `via` depuis la page d'accueil vers le formulaire viendra avec les statistiques (5c).

## Conséquences
- Le formulaire **ne fonctionne pas sans JavaScript**, contrairement à `routes.md` : Turnstile n'a pas de mode sans script. Sans JavaScript, le visiteur voit un message qui l'oriente vers WhatsApp ou l'appel.
- Une entreprise dont le propriétaire n'a pas confirmé son adresse ne reçoit aucune demande en ligne. C'est le cas du compte de démonstration AGM Énergie à ce jour.
- La table `rate_limits` ajoute une écriture par envoi ; à surveiller si le trafic augmente.

## Étape 5b : notifications, suivi, relance

### Décision
- **Notifications à la réception** : un déclencheur sur `leads` remplit, dans la même transaction que la demande :
  - `notifications` (espace client), une par gestionnaire, avec le titre et le service seulement, aucune donnée du client ;
  - `notification_outbox` (e-mails), une ligne par adresse : propriétaire et administrateurs, plus la fiche du responsable du service en Business et plus. Le texte de l'e-mail est construit au moment de l'envoi, à partir de la demande ; une demande effacée n'est plus envoyée.
- **Envoi** : `claim_notifications` réserve un lot (la tentative suivante est repoussée aussitôt), `complete_notification` le termine. 5 tentatives au plus, délai croissant. Les deux sont réservées à la clé secrète.
  - Juste après une demande, l'envoi part en arrière-plan (`after`) ;
  - toutes les heures, la tâche planifiée appelle `/api/taches/notifications` (secret partagé `CRON_SECRET`) pour reprendre ce qui reste.
- **Canal e-mail** : Resend si `RESEND_API_KEY` existe, avec l'adresse `EMAIL_FROM` (domaine `bethelcard.com` à vérifier). Sans clé : écrit dans le terminal en développement (ligne marquée « ignorée », jamais « envoyée »), refus en production. Texte brut uniquement ; l'objet ne contient jamais de retour à la ligne.
- **Suivi** (fonctions `set_lead_status`, `add_lead_note`, `assign_lead`, `mark_lead_responded`) : gestionnaires seulement, selon `lead_inbox` :
  - `full` (Business et plus) : statuts, notes, réattribution (`lead_reassign`), historique ;
  - `simple` (Starter) : liste et réponse ;
  - `readonly` (offre expirée) : lecture et export.
- **Première réponse** : passer un statut au-delà de « Nouveau » ou appuyer sur « Répondre sur WhatsApp » arrête la relance.
- **Relance à 24 h** (Business et plus) : demande encore « Nouveau », sans réponse, jamais relancée.
- **Tâche planifiée** `bethel-taches-horaires` (pg_cron, chaque heure à h+5) : relances, effacement en fin de conservation (coordonnées, message, notes et e-mails en attente supprimés ; ligne anonyme gardée), puis appel de l'application si les secrets Vault `bethel_app_url` et `bethel_cron_secret` existent.
- **Export CSV** : toutes les offres, même expirées ; séparateur « ; » et BOM pour Excel ; cellules commençant par `= + - @` préfixées d'une apostrophe (pas de formule exécutée) ; export journalisé dans `audit_log`.

### Conséquences
- Tant que Resend n'est pas configuré, la production refuse d'envoyer : les e-mails restent en attente puis échouent après 5 tentatives, et les gestionnaires ne voient les demandes que dans l'espace client.
- Le responsable d'un service (fiche sans compte en MVP) reçoit l'e-mail, mais le lien « Voir la demande » demande un compte de gestionnaire.
- Dans l'export, le numéro WhatsApp est écrit `226 70 11 22 33` (sans « + », qui serait pris pour une formule par le tableur).

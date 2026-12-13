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

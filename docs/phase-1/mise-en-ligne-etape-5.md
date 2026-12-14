# Mise en ligne de l'étape 5 sur le site de test

Site : **https://bethel-card.vercel.app**, base Supabase « bethel card dev ». Ce n'est pas encore le lancement public (nom de domaine, projet Supabase de production).

## Où en est-on (2026-12-14)

| Élément | État |
|---|---|
| Base de données | **déjà à jour** : les migrations des étapes 5a, 5b et 5c sont appliquées. Le site actuel (code de l'étape 4c) fonctionne avec : les changements sont des ajouts. |
| Site en ligne | code de l'**étape 4c** (branche `etape-2-page-publique`, branche de production de Vercel) |
| Branche `etape-5-demandes` | étapes 2 à 5 complètes, tests et CI au vert |
| Branche `main` | encore à l'étape 1 |
| Tâche horaire Supabase | active ; elle relance et efface déjà les demandes et calcule les agrégats. Elle n'appelle pas encore le site (secrets du coffre absents). |

## Ce que la mise en ligne change pour AGM Énergie

- Le compte AGM n'a pas d'adresse confirmée : le formulaire reste **fermé**, « Demander un devis » ouvre toujours WhatsApp. La page ne change pas pour les visiteurs.
- Les **statistiques** commencent à se remplir dès la mise en ligne (page Statistiques de l'espace client).
- La **boîte de réception** et l'export apparaissent dans l'espace client (vides tant qu'aucune demande n'arrive).

## Mise en ligne faite le 2026-12-14

Branche `etape-2-page-publique` avancée à l'étape 5 (commit `14eda1c`), déployée par Vercel. Vérifié en ligne :
- page AGM, fiche de Moussa Ouédraogo, vCard : 200 ; adresse inconnue : 404 ;
- `/c/TESTB3` et `/c/TESTB3?n=1` : redirection 307 avec le support ;
- formulaire fermé (adresse AGM non confirmée) : WhatsApp et Appel ; boutons de devis vers WhatsApp ;
- page publique : aucun domaine tiers (seulement le site et `wa.me`) ;
- espace client : renvoi vers la connexion sans compte ;
- `/api/taches/notifications` : 401 sans secret ou avec un faux secret ;
- navigateur réel, via `/c/TESTB3?n=1` : 1 consultation NFC et 1 clic WhatsApp rattachés à la carte, adresse nettoyée ; agents WhatsApp et Facebook : rien de compté ;
- mesures de ces vérifications supprimées ensuite.

Reste : les secrets de l'étape 1a (la tâche horaire n'appelle pas encore le site), l'e-mail réel (1b), le scénario B, la fusion dans `main`.

## 1. Ce que tu fais (comptes et clés : toi seul)

Ne colle aucune de ces valeurs dans la conversation.

### a. Secret des tâches planifiées (obligatoire)

Crée une valeur aléatoire de 48 caractères :

```powershell
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ })
```

Mets cette **même valeur** à deux endroits :
1. **Vercel** › bethel-card › Settings › Environment Variables : `CRON_SECRET`, environnement **Production**, case **Sensitive**.
2. **Supabase** › bethel card dev › SQL Editor, deux commandes, en remplaçant le texte entre guillemets :
   ```sql
   select vault.create_secret('https://bethel-card.vercel.app', 'bethel_app_url');
   select vault.create_secret('COLLER_ICI_LA_VALEUR', 'bethel_cron_secret');
   ```

### b. Envoi réel des e-mails (au choix)

Sans fournisseur d'e-mail, rien n'est perdu : une demande est enregistrée et visible dans la boîte de réception et la cloche de l'espace client. Mais **personne n'est prévenu par e-mail** et la relance à 24 h ne part pas par e-mail. Les e-mails attendent puis passent en « échec » après 5 tentatives. Ils ne sont jamais présentés comme envoyés.

- **Option 1 (recommandée avant tout vrai client)** : acheter `bethelcard.com` (non acheté à ce jour), créer le compte **Resend**, y ajouter le domaine et poser chez le registraire les enregistrements DNS que Resend indique. Une fois le domaine « Verified », ajouter sur Vercel (Production) :
  - `RESEND_API_KEY` (Sensitive) ;
  - `EMAIL_FROM` (facultatif) : `Bethel Card <demandes@bethelcard.com>` par défaut.
- **Option 2 (en attendant)** : mettre en ligne sans e-mails, pour la démonstration et le scénario B des statistiques.

Si la clé Resend est posée avant que le domaine soit vérifié, Resend refuse les envois (sauf vers l'adresse du compte Resend). Les demandes restent dans la boîte de réception.

### c. Déjà fait

- Clés Turnstile sur Vercel (Production).
- Adresses de retour Supabase Auth (`https://bethel-card.vercel.app/**`) : à vérifier si la connexion au site de test pose problème.

## 2. Ce que je fais ensuite (sur ton feu vert)

1. Avancer la branche de production `etape-2-page-publique` jusqu'à l'étape 5 et l'envoyer. Vercel déploie tout seul (2 à 3 minutes).
2. Vérifier en ligne :
   - la page AGM, une fiche, `/c/{code}`, la vCard ;
   - le formulaire fermé (WhatsApp et Appel) ;
   - une consultation comptée depuis un vrai navigateur ;
   - rien de compté pour un agent WhatsApp ou Facebook ;
   - `/api/taches/notifications` refuse un appel sans secret ;
   - après l'étape 1a : la tâche horaire appelle bien le site (`delivery_called: true`) ;
   - aucune requête vers un domaine tiers sur la page publique.
3. Supprimer les mesures de mes vérifications, pour que les statistiques d'AGM partent de zéro.

## 3. Ensuite, toi : scénario B des statistiques

Voir `protocole-tests-statistiques.md` : un iPhone, un Android, un QR imprimé, une vraie carte NFC. Note ce que tu fais et je compare avec les chiffres de la base.

## 4. Fusion dans `main`

`main` est resté à l'étape 1. La branche `etape-5-demandes` contient les étapes 2 à 5 (36 commits). Proposition :

1. Ouvrir une demande de fusion (pull request) `etape-5-demandes` → `main` sur GitHub :
   https://github.com/boudatheophile241-sys/bethel-card/compare/main...etape-5-demandes
2. La fusionner **après** le scénario B, si tout est conforme.
3. Remettre `main` comme branche de production sur Vercel (Settings › Environments › Production › Branch Tracking).

## Risques

- **Statistiques mêlées à tes essais** : tes propres visites comptent comme celles d'un visiteur. Pour le scénario B, je compare des écarts avant/après, pas des totaux.
- **Pas d'e-mail sans l'option 1** : à ne pas présenter à un client comme « vous serez prévenu par e-mail » tant que le domaine n'est pas vérifié.
- **Une seule base pour le site de test et le développement** : mes essais locaux écrivent dans la même base que le site en ligne. Je nettoie après chaque essai.

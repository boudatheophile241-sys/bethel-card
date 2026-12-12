# ADR 0012 — Vérification de l'adresse e-mail par nos propres jetons

- Date : 2026-12-12
- Statut : Acceptée
- Lié à : ADR 0008, ADR 0009

## Contexte
La page d'une entreprise est en ligne dès l'inscription (ADR 0009). La confirmation Supabase (`enable_confirmations`) bloque la connexion tant que l'adresse n'est pas confirmée : elle empêcherait la mise en ligne immédiate.

## Décision
- `enable_confirmations` reste **désactivé** dans Supabase Auth.
- Bethel Card vérifie l'adresse avec ses propres jetons :
  - 32 octets aléatoires envoyés dans le lien `/verifier-email/{jeton}` ;
  - seule l'empreinte SHA-256 est stockée (table `email_verifications`, inaccessible aux clients) ;
  - validité de 24 heures, usage unique, 3 envois par heure au maximum ;
  - le jeton n'est valable que si l'adresse du compte n'a pas changé depuis l'envoi.
- La fonction `consume_email_verification` (clé secrète uniquement) marque `user_accounts.email_verified_at`. Aucun utilisateur ne peut modifier cette colonne lui-même (droits par colonne).
- Effets de la confirmation : sécurisation du compte et **réception des demandes de clients**. Sans confirmation, le formulaire de devis est remplacé par WhatsApp et Appel (étape 5).
- L'e-mail passe par la couche « canal de notification » (ADR 0001). En développement, il est **écrit dans le terminal et non envoyé**, ce qui est signalé dans le message. En production, l'application refuse de démarrer l'envoi tant qu'aucun fournisseur (Resend ou équivalent) n'est branché.

## Conséquences
- Un compte peut exister avec une adresse qui n'est pas la sienne. Il ne reçoit alors aucune demande, et la modération a posteriori reste nécessaire.
- La récupération du mot de passe passe toujours par Supabase Auth (lien envoyé par Supabase) : il faut configurer le fournisseur SMTP de Supabase avant la mise en ligne.

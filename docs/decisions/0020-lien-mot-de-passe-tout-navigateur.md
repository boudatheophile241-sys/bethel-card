# ADR 0020 — Lien « mot de passe oublié » valable dans n'importe quel navigateur

- Date : 2026-12-18
- Statut : Acceptée
- Lié à : ADR 0008 (sécurité des comptes)

## Contexte
Le fondateur recevait le lien de réinitialisation mais, en moins d'une minute, la page affichait « Ce lien a expiré ». Cause : le lien utilisait le flux PKCE de Supabase, qui exige d'être ouvert dans le navigateur qui a fait la demande (une clé y est gardée). Ouvert depuis l'application Gmail sur iPhone, ou depuis un autre navigateur, la clé manquait. La plupart des clients ouvriront ce lien depuis leur messagerie sur téléphone.

## Décision
- La demande de lien utilise le flux « implicite » de Supabase : le lien porte la session de récupération dans la partie « # » de l'adresse, que le navigateur n'envoie jamais aux serveurs.
- La page `/reinitialiser-mot-de-passe` lit cette partie, l'efface aussitôt de l'adresse, puis la transmet à une action serveur qui la fait vérifier par Supabase et la place dans les cookies du site. Le formulaire du nouveau mot de passe ne change pas.
- Lien expiré ou déjà utilisé : message clair et bouton « Recevoir un nouveau lien ».
- Si Supabase renvoie vers l'adresse par défaut du projet, l'accueil et la connexion font suivre le lien vers la bonne page.
- Aucun réglage à faire dans Supabase (modèle d'e-mail inchangé).

## Conséquences
- Le lien marche dans tout navigateur ; il reste à usage unique et valable une heure (règles de Supabase).
- La session de récupération passe par l'adresse « # » : elle n'apparaît ni dans les journaux des serveurs ni dans l'historique (effacée à l'ouverture).
- `/auth/callback` reste pour les autres retours de Supabase.

## Vérification
- 2026-12-18 : essai réel du fondateur sur iPhone (lien ouvert depuis l'application Gmail) réussi sur le site de test.

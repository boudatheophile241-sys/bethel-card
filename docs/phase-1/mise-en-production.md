# Mise en production : ce qu'il faut pour de vrais clients

Rédigé le 2026-12-31. Rien de cette liste n'est fait : le site actuel (`bethel-card.vercel.app`) reste un site de **test**, avec la base de test.

## 1. À fournir ou à décider par le fondateur

- [ ] Informations légales de Bethel Digital : forme juridique, RCCM, IFU, adresse, téléphone, e-mail. À mettre dans `src/lib/legal/company.ts`.
- [ ] Numéro WhatsApp de Bethel Digital (`BETHEL_WHATSAPP` sur Vercel, format `+226…`).
- [ ] Relecture des trois pages légales par un juriste.
- [ ] Déclaration à la CIL.
- [ ] Achat de `bethelcard.com`.
- [ ] Projet Supabase de production. Vérifier avant l'ouverture les tarifs et les sauvegardes incluses : la formule gratuite n'en garantit pas.
- [ ] Offre Vercel adaptée à un usage commercial (à vérifier dans leurs conditions).

## 2. Installation (dans cet ordre)

1. Créer le projet Supabase de production, dans la même région que la base de test (Irlande, à côté des fonctions Vercel).
2. Appliquer toutes les migrations, puis lancer les tests de base **avant** d'y mettre un client.
3. Régler les adresses de retour de l'authentification et le modèle d'e-mail (ADR 0020).
4. Relier `bethelcard.com` à Vercel et poser les clés de production dans l'environnement « Production » seulement. L'environnement « Preview » garde la base de test.
5. Resend : vérifier le domaine, poser la clé.
6. Tâches planifiées : `CRON_SECRET` sur Vercel, `bethel_app_url` et `bethel_cron_secret` dans Vault (commandes dans `mise-en-ligne-etape-5.md`).
7. Fusionner l'étape 6 dans `main`, puis remettre `main` comme branche de production sur Vercel.
8. Créer le compte de l'équipe avec la double authentification.

## 3. À vérifier avant le premier client

- [ ] **Restauration** : sauvegarder la base, la restaurer dans un projet vide, comparer le nombre de lignes par table. Une sauvegarde jamais restaurée ne compte pas.
- [ ] Sauvegarde des fichiers (photos, RCCM) : elle est distincte de celle de la base.
- [ ] Demande de devis de bout en bout, avec e-mail reçu.
- [ ] Suppression d'un compte d'essai jusqu'au retrait de ses fichiers.
- [ ] Scénario B des statistiques, vCard sur Android, carte NFC réelle.
- [ ] Aucun support imprimé avec une autre adresse que `bethelcard.com`.

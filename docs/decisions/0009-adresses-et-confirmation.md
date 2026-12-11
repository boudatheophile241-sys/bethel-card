# ADR 0009 — Adresses, domaines, confirmation de l'e-mail, vitrine

- Date : 2026-12-12
- Statut : Acceptée
- Questions de phase 0 : Q 24, Q 25, Q 26, Q 27

## Contexte
Les pages d'entreprise occupent la racine du domaine (`bethelcard.com/{entreprise}`), à côté des routes de l'application. La décision « page en ligne immédiatement » était contredite par l'e-mail de bienvenue de la maquette (« Confirmez votre adresse pour publier »).

## Décision
- **Espace client :** `bethelcard.com/espace`. Organisation courante mémorisée, avec un sélecteur si l'utilisateur en a plusieurs.
- **Console :** `admin.bethelcard.com` (cookies séparés), double authentification obligatoire.
- **Slugs réservés** au premier niveau (liste dans `docs/phase-0/routes.md`) et sous `/{entreprise}/` (`devis`, `realisations`, `signaler`…).
- **Publication immédiate :** la page est en ligne dès la fin de l'inscription guidée. La **confirmation de l'e-mail** sert à sécuriser le compte et à **recevoir les demandes** : tant qu'elle n'est pas faite, le formulaire de devis est remplacé par les boutons WhatsApp et Appel. Le texte de l'e-mail de bienvenue est corrigé dans ce sens.
- **Changement d'adresse :** une fois par 30 jours au maximum ; redirection 307 depuis l'ancienne adresse pendant 90 jours. Les supports ne sont pas concernés : ils pointent vers l'organisation, pas vers le slug.
- **Page suspendue :** réponse 200 + `noindex`, message neutre.
- **Vitrine publique** (`/entreprises`) : uniquement les organisations qui ont donné leur accord explicite (désactivé par défaut).

## Conséquences
- Deux domaines à configurer sur Vercel et dans Supabase Auth (adresses de retour autorisées).
- Toute nouvelle route de premier niveau doit être ajoutée aux slugs réservés **avant** sa mise en ligne, sinon elle peut entrer en conflit avec une entreprise existante.
- Une page en ligne sans e-mail confirmé peut servir à une usurpation : la modération a posteriori et la détection de liens suspects restent indispensables.

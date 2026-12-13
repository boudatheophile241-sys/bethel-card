# Site de test : mode d'emploi

Site : **https://bethel-card.vercel.app**. Il se met à jour tout seul à chaque envoi sur la branche `etape-2-page-publique`.

## Les trois adresses à connaître

| Adresse | Ce que c'est | Qui la voit |
|---|---|---|
| `bethel-card.vercel.app` | Accueil de Bethel Card (provisoire) : « Se connecter », « Créer la page de mon entreprise » | tout le monde |
| `bethel-card.vercel.app/agm-energie` | **La page publique** d'AGM Énergie, celle qu'ouvrira le QR code | les clients d'AGM |
| `bethel-card.vercel.app/espace` | **L'espace de gestion** : on modifie les services, produits, équipe, etc. | l'entreprise, après connexion |

Se connecter mène toujours à l'espace de gestion : c'est normal. Pour voir la page publique depuis l'espace, utiliser le bouton **« Voir ma page publique »** sur l'accueil de l'espace. On peut aussi taper directement l'adresse `/agm-energie`, sans être connecté.

## Les comptes

- **Vercel** : le site est sur le compte `boudatheophile241`. Le compte `contactbetheldigital` n'a aucun projet : ne pas l'utiliser pour Bethel Card.
- **Supabase** : projet « bethel card dev » (base de test).
- **Compte de démonstration AGM** : identifiants dans `contenu-pilote/agm-energie/compte-demo.md`, sur l'ordinateur seulement, jamais dans Git.

## Ce qui reste à régler

1. Vercel › bethel-card › Settings › Environment Variables : `SUPABASE_SECRET_KEY` doit contenir la vraie clé `sb_secret_…`. Elle sert à la vérification d'e-mail.
2. Supabase › Authentication › URL Configuration › Redirect URLs : ajouter `https://bethel-card.vercel.app/**`.

## Avant de montrer la page à un vrai prospect

L'équipe et les chiffres d'AGM sont inventés. La page affiche un bandeau « Page de démonstration » et n'apparaît pas sur Google, mais toute personne qui a le lien peut la voir.

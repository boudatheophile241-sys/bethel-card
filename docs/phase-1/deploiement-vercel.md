# Mise en ligne de test sur Vercel (étape 2c)

Objectif : une adresse `*.vercel.app` **protégée** pour montrer la page d'AGM Énergie, la mesurer en 3G et tester la vCard sur de vrais téléphones. Ce n'est pas encore la mise en ligne publique (nom de domaine, projet Supabase de production).

## Ce que tu fais (toi seul : comptes et clés)

1. **Créer le compte Vercel** sur vercel.com avec « Continue with GitHub », offre **Hobby** (gratuite).
2. **Importer le dépôt** : *Add New… › Project*, choisir `bethel-card`.
   - *Framework Preset* : Next.js (détecté automatiquement). Ne rien changer aux commandes.
3. **Variables d'environnement**, avant le premier déploiement (*Environment Variables*, cocher **Production et Preview**) :

   | Nom | Valeur | Remarque |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | adresse du projet Supabase **dev** | même valeur que dans `.env.local` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | clé `sb_publishable_…` | même valeur que dans `.env.local` |
   | `SUPABASE_SECRET_KEY` | clé `sb_secret_…` | cocher **Sensitive** |

   `NEXT_PUBLIC_SITE_URL` peut rester vide : l'adresse de la branche est prise automatiquement. Ne colle jamais ces valeurs dans la conversation.
4. **Déployer la branche `etape-2-page-publique`** (pas `main`, qui n'a que l'étape 1) : *Settings › Git › Production Branch* = `etape-2-page-publique` pour la durée du test. On remettra `main` après la fusion.
5. **Protéger le site** tant que la page contient l'équipe et les chiffres inventés : *Settings › Deployment Protection* › **Vercel Authentication** sur « All Deployments » (offre Hobby : « Standard Protection » protège déjà les aperçus). Pour montrer la page à quelqu'un sans compte Vercel, crée un lien de partage (*Share* sur le déploiement).
6. **Supabase › Authentication › URL Configuration** : ajouter l'adresse Vercel (`https://….vercel.app/**`) dans *Redirect URLs*, pour que la connexion et la vérification d'e-mail fonctionnent sur le site de test.

## Ce qui est déjà prêt dans le code

- `vercel.json` : fonctions à **Dublin** (`dub1`), à côté de la base dev (Irlande). Cela réduit le délai de chaque page non encore en cache.
- Pages publiques mises en cache par entreprise et revalidées à chaque modification (ADR 0014).
- Page de démonstration : bandeau et `noindex, nofollow`.

## Ce que je vérifie ensuite (avec l'adresse que tu me donnes)

- Chaque état : page complète, fiche collaborateur, adresse inconnue, vCard.
- Mesure Lighthouse en 3G simulée (objectif : contenu affiché en moins de 3 s).
- Aucune requête vers un domaine tiers sur la page publique.

## Essais sur téléphone (toi)

Sur un **iPhone** et un **Android** : ouvrir la page, toucher « Enregistrer dans mes contacts », vérifier :
- le nom de l'entreprise ;
- les trois numéros ;
- l'e-mail et l'adresse ;
- puis faire de même sur la fiche de Moussa Ouédraogo.

Tester aussi les boutons WhatsApp, Appeler et Demander un devis, ce dernier avec son message prérempli.

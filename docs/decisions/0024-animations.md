# ADR 0024 : hero et animations

- **Statut :** acceptée
- **Date :** 2026-12-31

## Contexte
Le fondateur trouve le site trop statique et demande un hero et des animations sur tout le site. Les pages doivent rester rapides en 3G et accessibles.

## Décisions
- **Hero de l'accueil** sur fond Nuit : une carte est scannée, la page de l'entreprise s'ouvre, une demande arrive. La scène montre le circuit du produit. L'entreprise est fictive ; le QR code est réel et ouvre la page d'exemple.
- **CSS seulement**, sans bibliothèque d'animation : `transform` et `opacity`, chaque animation jouée une fois. Un petit script (`components/reveal.tsx`) gère l'apparition au défilement et lance la scène quand elle devient visible.
- **Le contenu ne dépend jamais du script** : il est visible dans le HTML. Seuls les éléments encore sous l'écran sont masqués avant d'apparaître.
- **Réglage « réduire les animations »** du téléphone respecté : l'état final s'affiche directement.
- **Pages d'entreprise** : ondes de la couverture, entrée de la carte et du logo, sections au défilement. Le Studio garde un aperçu fixe pour les sections. La version minimale reçoit aussi une couverture, sans contenu supplémentaire.
- **Espace client et console** : entrée courte de l'écran et retour au toucher, rien de plus, car ce sont des outils de travail.

## Conséquences
- Une nouvelle section publique reçoit `data-reveal` (composant `Section`), une liste `data-reveal="liste"`.
- Ne pas laisser de `transform` actif en fin d'animation sur un conteneur : il décalerait les barres fixes (d'où `backwards`).

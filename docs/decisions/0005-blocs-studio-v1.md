# ADR 0005 — Blocs du Studio v1 et thèmes

- Date : 2026-12-12
- Statut : Acceptée
- Questions de phase 0 : Q 9, Q 10, Q 11, Q 23

## Contexte
La bibliothèque de la maquette Studio contenait des blocs hors vision (Témoignages, Prise de rendez-vous), un bloc Produits qui recoupe la boutique de phase 2, et il lui manquait le bloc Équipe. Les modèles de l'inscription guidée étaient présentés comme « conçus pour votre secteur », alors que les modèles par secteur sont prévus en phase 2.

## Décision
- **Blocs v1 (15) :** En-tête et Barre d'actions (fixes), Présentation, Services, Réalisations, Équipe, Demande de devis, Infos pratiques, Galerie, Vidéo, Réseaux sociaux, Documents, Texte et bouton, **Produits** (sans panier : devis ou WhatsApp), **Rendez-vous** (bouton vers un outil externe, sans intégration).
- **Témoignages :** phase 2, sous forme d'avis clients vérifiés ; non affiché d'ici là. **Formulaire de contact :** fusionné avec la demande de devis.
- **Répartition par offre :** blocs essentiels en Starter (En-tête, Actions, Présentation, Services, Réalisations, Demande de devis, Infos pratiques, Réseaux sociaux) ; tous les blocs en Business ; + modèle d'équipe en Enterprise.
- **Thème :** 5 couleurs prédéfinies en Starter ; couleur libre, 3 polices, fonds, arrondis et densité en Business ; charte complète (couleur secondaire, polices élargies, sans police téléversée en v1) en Enterprise. Contraste vérifié automatiquement.
- **Localisation :** pas de carte intégrée, bouton « Itinéraire ».
- **Vidéo :** façade (image + bouton), lecteur tiers chargé seulement au clic.
- **Modèles de départ :** trois modèles génériques (services, vitrine, contact express), sans la mention « conçus pour votre secteur ». Couleur principale proposée à partir du logo.
- Détail des champs et options : `docs/phase-0/studio-v1.md`.

## Conséquences
- Aucune intégration tierce chargée par défaut : page légère en 3G et pas de traceur.
- Le bloc Rendez-vous accepte n'importe quel domaine `https` : il passe par la détection de liens suspects.
- Les produits ont leur table (`products`), ce qui prépare une boutique éventuelle sans la promettre.

# ADR 0013 — Contenu de la page : images, quotas et produits

- Date : 2026-12-12
- Statut : Acceptée
- Lié à : ADR 0002, ADR 0004, ADR 0011

## Contexte
L'étape 2a ajoute la saisie du contenu de la page entreprise : services, produits, équipe, réalisations, logo et photos. Ce contenu est public, envoyé depuis des téléphones et soumis aux limites de chaque offre. Le premier client pilote (solaire et forage) vend surtout des kits avec un prix affiché.

## Décision
- **Produits dès l'étape 2** (et non à l'étape 4), validé par le fondateur le 2026-12-12 : table `products`, saisie dans l'espace client, inclus à partir de Business. Pas de panier ni de paiement.
- **Images** : toute image est décodée puis réencodée en WebP côté serveur (sharp), orientation appliquée, **métadonnées retirées (position GPS comprise)**, taille bornée (logo 512 px, portrait 800 px, photo 2 000 px). SVG refusé. Le bucket `public-media` n'accepte **que** le WebP, 5 Mo au maximum, et seulement dans `org/{organisation}/` pour le propriétaire ou un administrateur : aucune image ne peut l'atteindre sans passer par le traitement.
- **Quotas contrôlés par la base** au moment de publier (déclencheur), et non seulement dans l'interface. Au-delà de la limite, on refuse de publier ; on peut toujours enregistrer en brouillon. Les éléments déjà publiés au-delà d'une limite réduite restent stockés (règle de visibilité de l'ADR 0002, appliquée à l'affichage en 2b).
- **Références entre contenus par clé composite** `(id, organization_id)` : un service ne peut pas désigner l'image ou le collaborateur d'une autre entreprise, même par une écriture directe à l'API.
- **Suppression douce** (`deleted_at`) pour le contenu ; suppression réelle seulement pour les départements et les liens photo–réalisation.
- **Liens** : site web et itinéraire en `https://` uniquement ; les liens `tel:`, `mailto:` et `wa.me` sont fabriqués par l'application à partir de numéros et d'adresses validés.
- **Formulaires** : l'action serveur reste déclarée sur le formulaire, si bien qu'un envoi avant l'hydratation (téléphone lent) part en POST et jamais en GET. Les données ne finissent pas dans l'adresse, l'historique ou les journaux.
- **Droits par défaut** des nouvelles tables retirés (projet hébergé) ; chaque table déclare ses droits (complément de l'ADR 0011).
- **Démonstration** : colonne `organizations.is_demo`, réglée par Bethel Digital seulement. Elle affichera un bandeau et rendra la page non indexée (2b).

## Conséquences
- Les photos publiées sont légères (un logo de 40 Ko devient 7,5 Ko) et ne révèlent pas où elles ont été prises.
- Un client ne peut pas contourner sa limite d'offre, même sans passer par l'interface.
- Le contenu de démonstration (équipe et chiffres inventés pour AGM Énergie) n'est jamais publié en production. Il doit être remplacé avant toute mise en ligne publique.
- Test automatique : 110 assertions pgTAP (isolation, rôles, quotas, stockage) et des tests unitaires sur le traitement d'image (retrait des données GPS vérifié).

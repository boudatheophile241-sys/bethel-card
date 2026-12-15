# CLAUDE.md — Bethel Card

Ce fichier est lu par Claude Code au début de chaque session. Il contient la vision, les décisions validées et la méthode de travail du projet. En cas de contradiction entre une demande et ce fichier, signale-la avant d'agir.

---

## 1. Le projet en bref

- **Entreprise mère :** Bethel Digital (agence digitale, Burkina Faso). Fondateur : Théophile Bouda.
- **Produit :** Bethel Card, une marque produit de Bethel Digital. Ne jamais confondre les deux noms ni présenter Bethel Card comme le nom de l'agence.
- **Nature :** plateforme SaaS d'identité professionnelle numérique et d'interactions commerciales, accessible par QR code et NFC.
- **Promesse :** « Bethel Card ne partage pas vos coordonnées. Il présente votre entreprise et vous apporte des demandes de clients, mesurées. »
- **Cœur du produit :** un seul QR code (carte, kakemono, véhicule, chantier) ouvre la **page complète de l'entreprise** : services, équipe par département, réalisations, WhatsApp, appel, demande de devis, site web.
- **Le QR code et le NFC sont des moyens d'accès, pas le produit.**

## 2. Différenciation (à préserver dans chaque choix)

1. La page **entreprise d'abord**, et non une simple carte personnelle.
2. Le circuit **scan → demande → rapport** :
   - le devis va sur WhatsApp au bon responsable de service ;
   - une relance part si la demande reste sans réponse 24 h ;
   - un rapport mensuel est envoyé sur WhatsApp.
3. **Un QR code par emplacement**, chacun avec ses propres statistiques.
4. **La qualité d'agence** : modèles par secteur conçus par un designer, kit d'impression, formule « fait pour vous ».
5. **La confiance** : badge « entreprise vérifiée » (RCCM), données personnelles respectées.

Concurrent local à connaître : Cartelum (Oracleum), positionné sur la carte de visite personnelle et l'argument écologique.

## 3. Décisions validées

| Sujet | Décision |
|---|---|
| Marché | Burkina Faso uniquement au lancement. Maroc plus tard (prévoir la devise et le pays dans le modèle, sans les activer). Français uniquement. |
| Devise | Franc CFA (XOF), format « 10 000 FCFA ». |
| Offres | **Starter 3 000**, **Business 10 000**, **Enterprise 20 000** FCFA / mois. −20 % en annuel. Essai gratuit de 14 jours (à confirmer). |
| Expiration | La page passe en **version minimale** (nom, téléphone, WhatsApp, enregistrer le contact). Le contenu premium est **masqué, jamais supprimé**, et réapparaît au renouvellement. |
| Paiement MVP | **L'application ne reçoit aucun paiement** (décision du 2026-12-15, ADR 0019). Bethel Digital encaisse en dehors (Orange Money, Moov Money, virement, espèces), puis l'admin **active ou prolonge l'offre** de l'entreprise dans la console, en notant le montant et le moyen pour le suivi. Le client voit son offre et son échéance, sans page de paiement. Un agrégateur pourra venir plus tard, derrière une couche « fournisseur de paiement ». Ne jamais présenter une simulation comme un paiement réel. |
| Adresses | `bethelcard.com/{entreprise}`, `bethelcard.com/{entreprise}/{membre}`, `bethelcard.com/c/{code}` (adresse permanente des supports). |
| Redirection support | Côté serveur, en **302/307, jamais 301**. Vérifier l'état du support (actif, désactivé, non attribué → page d'activation, transféré). |
| Équipe MVP | Fiches de collaborateurs gérées par l'administrateur de l'entreprise, sans compte individuel. Comptes collaborateurs en phase 2, avec un modèle de données prêt dès maintenant. |
| Comptes individuels | Un indépendant est une « organisation d'une personne ». |
| Publication | Page en ligne immédiatement. Modération a posteriori, détection automatique des liens suspects, badge vérifié. |
| Administration | Modération graduée (avertir → masquer → suspendre → supprimer), avec motif, notification et annulation possible. **Pas d'accès au contenu des demandes** des clients, sauf en « mode support » volontaire et journalisé. |
| Statistiques | Exclure les robots et les aperçus de liens (WhatsApp, Facebook…). Le NFC est mesuré à l'ouverture de la page. Aucun suivi visiteur par visiteur, aucun traceur tiers. Séparer consultations, interactions, demandes et conversions. |
| Sécurité du contenu | Aucun HTML ni JavaScript fourni par les utilisateurs. Liens limités à `https`, `tel`, `mailto` et `wa.me`. Captcha et limitation de débit sur les formulaires publics. |
| Données | Déclaration CIL Burkina à prévoir. Export des données, durée de conservation des demandes réglable, suppression du compte. |

## 4. Architecture technique

- **Frontend :** Next.js (App Router), TypeScript strict, Tailwind CSS, composants réutilisables.
- **Données :** Supabase (PostgreSQL, Auth, Storage), RLS sur toutes les tables métier.
- **Multi-tenant :** base partagée, `organization_id` sur chaque table métier, politiques RLS fondées sur l'appartenance. La clé de service ne sert que côté serveur, pour des opérations précises.
- **Validation :** schémas Zod partagés. Chaque écriture passe par une action serveur validée. Les permissions sont vérifiées côté serveur, jamais seulement dans l'interface.
- **Studio :** blocs typés, structure versionnée et validée par schéma. Le brouillon et la version publiée sont stockés séparément. Le style passe par des thèmes et des tokens, pas par une mise en page libre. Les contenus qu'on cherche, trie ou compte (réalisations, services, membres, demandes) ont de vraies tables, pas du JSON.
- **Pages publiques :** rendues côté serveur et mises en cache, revalidées à la publication, légères (cible : rapides en 3G). Images optimisées automatiquement.
- **Statistiques :** table d'événements en ajout seul, puis agrégats par jour.
- **Services annexes :** e-mails transactionnels via un fournisseur adapté (Resend ou équivalent), QR code généré en SVG.
- **Environnements :** deux projets Supabase (dev et prod), migrations versionnées dans Git, sauvegardes, test de restauration avant le lancement.
- **Hébergement :** Vercel.

Entités principales :
- organisations, membres et rôles ;
- profils (fiches) ;
- pages et versions de page ;
- services, réalisations et médias ;
- supports, avec leur historique ;
- demandes (leads) et notes ;
- événements statistiques ;
- offres, droits et abonnements ;
- paiements ;
- commandes de supports ;
- signalements ;
- journal d'audit.

## 5. Identité visuelle

- **Typographie :** Poppins (titres, 500 et 600), Inter (texte). Lettrage sobre, de style institutionnel.
- **Couleurs :**

| Nom | Code | Usage |
|---|---|---|
| Vert Bethel | `#127A50` | Action principale |
| Vert profond | `#0E5C3D` | Survol, texte vert |
| Nuit | `#0A1F17` | Sections sombres, menus |
| Menthe | `#5EE3A1` | Accent, uniquement sur fond sombre |
| Brume | `#DDEFE5` | Fonds légers |
| Encre | `#0C1F18` | Texte |
| Ardoise | `#4A5A53` | Texte secondaire |
| Neige | `#F5F7F6` | Fond d'application |
| Bordures | `#E3E9E6` | Bordures |

  WhatsApp garde sa couleur `#25D366`, avec un texte `#0B2E18`.
- **Statuts :**
  - Nouveau : `#FFF4DF` / `#8A4B00`
  - À contacter : `#E8F1FB` / `#1D4F86`
  - En cours : `#EFEAFB` / `#4B3A7A`
  - Converti : `#DDEFE5` / `#0E5C3D`
  - Perdu : `#FDECEA` / `#B42318`
  - Archivé : `#EEF1F0` / `#3D4A44`
- **Règles :**
  - un seul bouton principal par écran ;
  - cibles tactiles de 44 px minimum et contraste AA ;
  - mobile d'abord ;
  - pas d'emoji dans l'interface ;
  - icônes au trait, d'épaisseur cohérente.
- **Maquettes de référence (28 écrans) :** https://claude.ai/artifact/UpBstS9yoQG6DYtfBA23sZ
  - fondations ;
  - vitrine ;
  - côté visiteur ;
  - espace client ;
  - commerce ;
  - messages ;
  - administration.

## 6. Feuille de route

**Phase 0 — Cadrage (sans code) :** schéma de données détaillé, liste des blocs du Studio v1, droits par offre, plan des routes.

**Phase 1 — MVP**, chaque étape avec son critère de sortie :

| Étape | Contenu | Critère de sortie |
|---|---|---|
| 1. Socle | Projet, environnements, authentification, organisations et rôles, RLS | Tests d'isolation entre entreprises au vert |
| 2. Page entreprise publique | Services, équipe, réalisations, WhatsApp, appel, vCard, devis | vCard testée sur iPhone et Android, page rapide en 3G simulée |
| 3. Supports | Codes, QR SVG, `/c/{code}`, activation, désactivation, transfert, historique | Changement de destination validé sur une vraie carte NFC |
| 4. Studio v1 | Blocs essentiels, thèmes, ordre, masquage, aperçu, brouillon et publication | Un non-technicien crée une belle page sans aide |
| 5. Demandes et statistiques de base | Formulaire avec captcha, relais WhatsApp et e-mail, statuts, notes | Chiffres conformes à des tests contrôlés |
| 6. Console admin | Entreprises, activation manuelle des offres, modération graduée, audit | Pilote avec 5 à 10 clients réels (secteur forage, solaire, BTP en priorité) |

**Phase 2 :**
- comptes collaborateurs ;
- agrégateur de paiement ;
- boutique et commandes de supports ;
- rapports WhatsApp automatiques ;
- kit d'impression ;
- modèles par secteur ;
- avis clients vérifiés.

**Phase 3 :**
- assistant IA ;
- API ;
- domaines personnalisés ;
- mode événement ;
- annuaire ;
- Maroc.

## 7. Méthode de travail

Tu agis en architecte logiciel, développeur full-stack senior, expert sécurité et UX.

1. Comprendre le besoin métier avant de coder.
2. Expliquer les conséquences de toute décision d'architecture importante.
3. Ne pas inventer de fonctionnalité qui change la vision, et ne pas en retirer sans justification.
4. Avancer par petites étapes vérifiables. Ne pas lancer une grande étape tant que la précédente ne marche pas.
5. Une fonctionnalité n'est terminée que si elle est reliée à ses données, à sa logique métier et à ses contrôles de sécurité. Une interface seule ne suffit pas.
6. Ne jamais présenter une maquette ou une simulation comme fonctionnelle. Le signaler clairement.
7. Tester avant de déclarer terminé : tests automatisés pour les permissions, la RLS et les règles métier.
8. Documenter les décisions dans `docs/decisions/`, au format ADR court.

À chaque étape, annoncer :
- l'objectif ;
- les fichiers créés ou modifiés ;
- les décisions prises ;
- les dépendances ;
- les tests à faire ;
- le résultat attendu ;
- les risques.

Langue de travail avec le fondateur : **français**.

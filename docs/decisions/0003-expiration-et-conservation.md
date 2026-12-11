# ADR 0003 — Expiration, délai de grâce, masquage et durées de conservation

- Date : 2026-12-12
- Statut : Acceptée
- Questions de phase 0 : Q 4, Q 5, Q 16, Q 19

## Contexte
CLAUDE.md fixe le principe : à l'expiration, la page passe en version minimale, et le contenu premium est masqué, jamais supprimé. Il restait à préciser le calendrier, le contenu exact de la version minimale, le traitement des quotas lors d'une rétrogradation, et les durées de conservation (déclaration CIL à prévoir).

## Décision
- **Calendrier :** rappels J-7 et J-1 (e-mail et application) ; à l'échéance, **délai de grâce de 7 jours** avec la page complète ; ensuite, version minimale.
- **Version minimale :** nom, **logo**, **badge vérifié** (s'il a été obtenu), ville, WhatsApp, appel, enregistrer le contact, mention Bethel Card. Les fiches collaborateurs passent aussi en version minimale. Le formulaire de devis est masqué.
- **Supports :** `/c/{code}` continue toujours de fonctionner et mène à la version minimale.
- **Masquage par quota :** au-delà du quota, les éléments (fiches, services, réalisations, produits, codes) sont masqués, jamais supprimés. Par défaut, **les plus récents** restent visibles ; le client choisit (`keep_visible`). Les codes hors quota redirigent toujours vers la page entreprise mais ne sont plus modifiables.
- **Masquage calculé à la lecture**, par `get_public_page()` à partir des droits effectifs : aucune donnée n'est modifiée à l'expiration.
- **Statistiques :** événements bruts conservés 13 mois, agrégats quotidiens tant que le compte existe ; la mesure continue pendant l'expiration.
- **Conservation :** demandes 12 mois par défaut (réglable : 6, 12 ou 24), puis anonymisation ; suppression du compte avec 14 jours de rétractation ; compte expiré depuis 24 mois averti puis supprimé ; factures conservées (obligation comptable).

## Conséquences
- Le renouvellement est immédiat après validation du paiement : il suffit de revalider le cache de la page.
- Les tâches planifiées `echeances` et `purge` portent ces règles. Elles doivent être testées (dates simulées).
- Les durées sont à reprendre dans la politique de confidentialité et dans la déclaration CIL.

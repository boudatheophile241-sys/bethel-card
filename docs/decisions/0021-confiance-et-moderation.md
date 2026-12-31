# ADR 0021 — Signalements, modération graduée et badge vérifié

- Date : 2026-12-31
- Statut : Acceptée
- Lié à : ADR 0014 (lecture publique), ADR 0018 (statistiques), cadrage `schema-donnees.md` § 13

## Contexte
Les pages sont en ligne immédiatement : le contrôle se fait après coup. Il faut pouvoir recevoir des signalements, repérer les liens douteux, agir par degrés et tout annuler, sans que l'entreprise signalée sache qui l'a signalée.

## Décision
- **Signalement** : `/{entreprise}/signaler`, avec captcha et limitation de débit. Seul le serveur écrit. Il concerne la page entière. L'entreprise n'en est jamais informée.
- **Détection automatique** : par déclencheur en base sur les contenus publiés (liens raccourcis, domaines sur liste, schémas interdits, formules d'arnaque), et changement de nom d'une entreprise vérifiée. Elle **ne bloque rien** : elle crée une alerte pour l'équipe. Une alerte classée sans suite ne revient pas ; une alerte suivie d'une mesure se rouvre si le contenu revient.
- **Quatre niveaux** : avertir, masquer un contenu, suspendre, supprimer. Motif obligatoire, lu par le client. L'état de l'entreprise est recalculé à partir des mesures en vigueur : on peut les annuler dans n'importe quel ordre.
- **« Supprimer » n'efface rien** : la page devient introuvable et le client garde son espace. L'effacement réel des données relève de la suppression du compte, à traiter à part.
- **Rôles** : `moderator` et `super_admin`, avec double authentification ; `delete` et son annulation réservés à `super_admin`. `support` et `operations` voient les mesures, sans agir.
- **Le masquage de modération s'ajoute à celui des droits**, dans les fonctions de lecture publique : l'application ne peut pas l'oublier.
- **Badge** : demande du propriétaire ou d'un administrateur avec RCCM et document ; décision d'un modérateur. Le document va dans un espace privé, sans accès client ; l'équipe l'ouvre par un lien valable 60 secondes. Les photos sont réencodées. Le numéro RCCM n'est jamais public.
- **Client** : `/espace/verification` montre le badge et les décisions avec leur motif, sans nom d'agent ni mention d'un signalement.

## Conséquences
- La file d'e-mails accepte des messages sans demande de client. Sans domaine vérifié dans Resend, aucun e-mail ne part : le client voit la décision dans son espace seulement.
- Les pages déjà publiées avant cette étape ne sont analysées qu'à leur prochain enregistrement.
- Un fichier masqué disparaît des pages, mais son adresse directe, si quelqu'un l'a gardée, reste lisible dans l'espace public des images.
- La liste des mots et domaines se modifie par migration ; pas d'écran pour l'instant.
- La durée de conservation des justificatifs RCCM reste à fixer avec la déclaration CIL.

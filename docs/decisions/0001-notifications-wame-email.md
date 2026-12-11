# ADR 0001 — Notifications : liens wa.me, e-mail et application, couche « canal »

- Date : 2026-12-12
- Statut : Acceptée
- Questions de phase 0 : Q 3, Q 20

## Contexte
Le circuit **scan → demande → rapport** prévoit que la demande arrive sur WhatsApp chez le bon responsable, qu'une relance parte au bout de 24 h et qu'un rapport mensuel soit envoyé sur WhatsApp. L'envoi automatique de messages WhatsApp exige l'API WhatsApp Business : un compte Meta vérifié (plusieurs semaines), des modèles de message approuvés et un coût par conversation. La vérification Meta est lancée en parallèle par le fondateur.

## Décision
- **MVP :** aucun message WhatsApp automatique. On utilise :
  - les **liens `wa.me`** préremplis : le visiteur peut continuer sur WhatsApp après sa demande, et l'entreprise répond au client d'un clic depuis l'e-mail ou l'espace client ;
  - les **e-mails transactionnels** (Resend ou équivalent) ;
  - les **notifications dans l'application** (table `notifications`, centre de notifications).
- Une **couche « canal de notification »** est construite dès le MVP : le code métier émet un événement (`lead.received`, `lead.reminder_24h`, `subscription.expiring`…), un aiguilleur choisit les canaux, et chaque canal implémente la même interface `NotificationChannel`. Canaux MVP : `email`, `in_app`. Canal futur : `whatsapp_api`, branché sans modifier le code métier.
- **Starter** : formulaire de devis simple, notification par e-mail et dans l'application à l'organisation, lien WhatsApp vers l'entreprise ; pas de statuts, pas de notes, pas de routage.
- **Business et Enterprise** : notification au responsable du service, statuts, notes, relance 24 h (par e-mail et dans l'application en MVP).
- **Rapport mensuel WhatsApp** : phase 2 (Business et Enterprise), non affiché d'ici là. En MVP, un bilan mensuel est consultable dans l'espace client.

## Conséquences
- Le MVP ne dépend pas de Meta : l'étape 5 peut être validée sans le compte WhatsApp Business.
- La promesse « le devis va sur WhatsApp » est tenue en partie seulement en MVP (lien manuel). Les textes commerciaux ne doivent pas promettre d'envoi automatique tant que le canal n'est pas branché.
- La file `notification_outbox` est commune à tous les canaux. Elle contient des données de demandes, donc elle est purgée en même temps que les demandes.
- Les maquettes « Messages » (WhatsApp) représentent l'état cible, pas le MVP.

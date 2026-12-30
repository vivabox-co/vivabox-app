# WhatsApp au bénéficiaire et au prestataire

Textes de référence pour Raoul, seul expéditeur. L'app n'envoie jamais de WhatsApp.
Textes acceptés par Gautier le 30 décembre 2026. Les règles « si une donnée manque » et les heures d'envoi marquées (P) sont des propositions, à confirmer avant toute activation.

## Règles

- Sans ¿ ni ¡, sans emoji ni astérisque. Phrases courtes, tutoiement. Le prénom s'écrit Franko.
- « Hablas con Franko de Vivabox. » se place après le bonjour dans le premier message de chaque réservation, dans « pas de disponibilité » et dans « annulation ». Les rappels restent courts, sans signature.
- Relire la réservation juste avant l'envoi. Si son statut ou sa date a changé, ne pas envoyer.
- Une étape part une seule fois par réservation. Une nouvelle date compte comme une nouvelle étape.
- Ne jamais inventer une donnée. Une variable obligatoire absente : pas d'envoi, Franko est prévenu.
- Le bénéficiaire reçoit des WhatsApp seulement s'il a écrit le premier avec le bouton de l'app, et jamais après un NO. L'email part dans tous les cas.
- Aucun WhatsApp quand la réservation dépend d'un adulte (`guardian_status` différent de `not_required`).

## Variables

| Variable | Valeur | Si elle manque |
|---|---|---|
| `{nombre}` | Prénom du bénéficiaire | « Hola. » seul ; côté prestataire, « la persona » |
| `{proveedor}` | Prénom du contact du lieu | « Hola. » seul |
| `{experiencia}` | Titre de l'expérience | Le message ne part pas |
| `{dia}` | Ex. « sábado 16 de enero » | Le message ne part pas |
| `{hora}` | Ex. « 3:00 p. m. » | La partie « a las {hora} » disparaît ; la veille, Franko est prévenu |
| `{personas}` | « 1 persona » ou « {n} personas » | La phrase disparaît |
| `{lugar}` | Nom et ville | La ligne disparaît |
| `{llegada}` | Consigne d'arrivée | La ligne disparaît |
| `{alergias}` | Allergies déclarées pour cette réservation | La ligne disparaît |
| `{valor}`, `{saldo}` | Montants, ex. « $75.000 » | Le message ne part pas |
| `{link}` | Lien propre à l'étape | Le message ne part pas |

## Bénéficiaire

| Étape | Quand | Texte |
|---|---|---|
| Premier message | La personne envoie le message du bouton : « Hola. Quiero recibir por WhatsApp los avisos de mi reserva: {experiencia}. Referencia XXXXXXXX. » (8 premiers caractères de l'id de la réservation) | Hola {nombre}. Hablas con Franko de Vivabox. Por aquí te aviso apenas el lugar confirme tu {experiencia}. Si prefieres solo correo responde NO. |
| Elle répond NO | Aussitôt | Listo {nombre}. No te escribimos más por aquí. Te avisamos por correo. |
| Confirmation | Réservation confirmée | Hola {nombre}. Tu {experiencia} quedó confirmada.<br><br>{dia} {hora}<br>{lugar}<br><br>Todos los detalles están en tu correo y en la app. |
| Autre date | Date proposée par le lieu | Hola {nombre}. El lugar no puede en tus fechas pero te propone el {dia} a las {hora}. Te sirve?<br><br>Responde aquí: {link} |
| Autre date, relance | 24 h sans réponse, une seule fois | Hola {nombre}. Pudiste ver la nueva fecha para tu {experiencia}? Es el {dia} a las {hora}. Nos cuentas si te sirve?<br><br>{link} |
| Date acceptée | Acceptée dans l'app. Remplace « Confirmation », ne pas envoyer les deux | Listo {nombre}. Tu {experiencia} quedó confirmada para el {dia} a las {hora}. Todos los detalles están en tu correo. |
| Pas de disponibilité | Demande close sans date | Hola {nombre}. Hablas con Franko de Vivabox. No logramos encontrar fecha para tu {experiencia}. Lo siento mucho. Tu código sigue activo y puedes escoger otra experiencia sin costo.<br><br>Quieres que te ayude a encontrar una parecida? |
| Personnes en plus | Confirmation avec un paiement en attente | Hola {nombre}. Para tu {experiencia} falta el pago de {n} persona adicional. Son {valor}. Puedes pagar aquí antes del {limite}:<br><br>{link} |
| La veille | Vers 10 h (P) | Hola {nombre}. Te recordamos que mañana {dia} a las {hora} vives tu {experiencia}.<br><br>Lugar: {lugar}.<br>Cómo llegar: {llegada}.<br><br>Si algo cambió escríbenos por aquí. Nos confirmas con un OK? |
| Annulation | Une réservation confirmée est annulée | Hola {nombre}. Hablas con Franko de Vivabox. Tu {experiencia} del {dia} se canceló. Lo siento mucho. Tu código sigue activo. Te ayudo a encontrar otra fecha? |
| Avis | Les deux emails sont restés sans réponse | Hola {nombre}. Cómo estuvo tu {experiencia}? Tu opinión nos ayuda mucho. Te toma un minuto:<br><br>{link} |

`{limite}` est la date limite du paiement ; sans elle, « antes del {limite} » disparaît. À plusieurs, écrire « {n} personas adicionales ».
L'ancien rappel de 3 jours avant est supprimé pour le bénéficiaire.
Pas de WhatsApp pour : bienvenue, demande reçue, rappel pour réserver, fin de validité. Ce sont des emails.

## Prestataire

Aucun email : uniquement WhatsApp.

| Étape | Quand | Texte |
|---|---|---|
| Nouvelle demande | Demande reçue, adulte confirmé si besoin. Franko valide la réponse avant de confirmer | Hola {proveedor}. Hablas con Franko de Vivabox. Tengo una solicitud para la {experiencia}. Son {personas}.<br><br>1. {dia1} {hora1}<br>2. {dia2} {hora2}<br><br>Cuál te sirve? Si ninguna te sirve dime otra fecha. |
| Demande, relance | 24 h sans réponse, une seule fois. Ensuite Franko est prévenu | Hola {proveedor}. Pudiste ver la solicitud para la {experiencia}? La persona está esperando la fecha. |
| Récapitulatif | Réservation confirmée, aussi quand une autre date est acceptée | Hola {proveedor}. Queda confirmada la {experiencia}.<br><br>{dia} {hora}<br>{nombre}, {personas}<br>Alergias: {alergias}<br><br>Gracias! |
| 3 jours avant | 3 jours avant la date | Hola {proveedor}. Te recordamos la {experiencia} del {dia} a las {hora} con {nombre}. Son {personas}. Todo listo de tu lado? |
| La veille | La veille | Hola {proveedor}. Mañana recibes a {nombre} a las {hora} para la {experiencia}. Son {personas}. Gracias! |
| Changement de date | Une réservation confirmée change de date | Hola {proveedor}. La {experiencia} de {nombre} cambió de fecha. Ahora es el {dia} a las {hora}. Nos confirmas que te sirve? |
| Menus | Menus choisis ou modifiés | Hola {proveedor}. Estos son los menús para la reserva de {nombre} del {dia}:<br><br>{nombre}: {menu}<br>Acompañante: {menu2} |
| Annulation | Une réservation confirmée est annulée | Hola {proveedor}. La reserva de {nombre} del {dia} se canceló. Ya puedes liberar ese horario. Gracias por tu ayuda. |
| Merci | Le soir même, sauf si le message du solde dit déjà merci | Hola {proveedor}. Gracias por recibir a {nombre} hoy. Cómo te fue con la {experiencia}? |

Avec une seule date demandée, remplacer « Cuál te sirve? Si ninguna te sirve dime otra fecha. » par « Te sirve? Si no puedes dime otra fecha. » (P)

## Paiement du prestataire

Le message part quand le paiement est noté dans Raoul, jamais à une date promise.

| Cas | Texte |
|---|---|
| Acompte | Hola {proveedor}. Ya te enviamos el anticipo de {valor} por la {experiencia} del {dia} con {nombre}. Queda un saldo de {saldo}. Nos confirmas que te llegó? |
| Solde, avant ou le jour même | Hola {proveedor}. Ya te enviamos el saldo de {valor} por la {experiencia} de hoy con {nombre}. Con esto queda todo pago. Nos confirmas que te llegó? |
| Solde, après | Hola {proveedor}. Gracias por recibir a {nombre}. Ya te enviamos el saldo de {valor} por la {experiencia}. Con esto queda todo pago. |
| Tout en une fois | Hola {proveedor}. Ya te enviamos el pago completo de {valor} por la {experiencia} del {dia} con {nombre}. Nos confirmas que te llegó? |

Solde payé avant le jour : écrire « del {dia} » au lieu de « de hoy ».
« Con esto queda todo pago » seulement si le reste à payer est vraiment à zéro.

## Notifications à Franko

| Cas | Quand | Texte |
|---|---|---|
| Acompte pas noté | Le soir de la confirmation | Anticipo sin registrar<br>{experiencia} con {proveedor}, confirmada hoy. |
| Solde pas noté | Le jour de l'expérience | Saldo pendiente: {saldo}<br>{experiencia} con {proveedor}, hoy {hora}. |

## Emails de l'app

| Email | Déclencheur |
|---|---|
| Bienvenue, demande reçue | L'app |
| Date acceptée | L'app (PR 84). Raoul ne renvoie pas `confirmed` |
| Confirmation, autre date, pas de disponibilité | Raoul, `POST /api/internal/booking-notify` |
| Annulation d'une réservation confirmée | Raoul, même adresse, `kind: "booking_cancelled"` (PR 84) |
| Rappel pour réserver, 7 jours après l'activation | L'app, chaque matin à 9 h, si `BENEFICIARY_REMINDERS=1` |
| Fin de validité, 30 jours avant | L'app, chaque matin à 9 h, si `BENEFICIARY_REMINDERS=1` |
| Avis et sa relance | L'app |

## Encore à confirmer par Gautier

- Les règles et heures marquées (P), et les cas « si elle manque ».
- Un moyen de noter « pas d'acompte » dans Raoul, pour éviter une alerte inutile à Franko.

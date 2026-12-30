# Horaires des établissements : relevé du 13 décembre 2026

Sources : la base (`experiences.horario_disponible`, 65 expériences publiées) et les fiches Google Maps.
L'application ne lit aujourd'hui aucune des deux : elle propose 08:00 à 20:00 pour tout le catalogue
(`ALL_HOURS`, `app/reservar/fechas/_components/shared.ts`).

Horaires Google = heures d'ouverture affichées sur la fiche, pas les heures auxquelles l'expérience peut commencer.

## Décisions de Gautier (13 décembre 2026)

1. Source : site officiel, puis notre base, puis Google (seulement pour remplir les vides et signaler les écarts).
   Décidé après la contre-vérification ci-dessous ; remplace « Google d'abord ».
2. Expériences sans horaire : plages par type (repas au déjeuner et au dîner, ateliers et soins de 10 h à 18 h).
3. Heures proposées : toutes les 30 minutes, dernière heure = fermeture moins la durée.
4. Jour fermé : grisé dans le calendrier.

Point ouvert : certaines fiches Google donnent des heures d'agence ou de domaine, pas d'activité
(Mundo Extremo 06:00-22:00, Golf La Cima 06:00-18:00, Andanzas 08:00-20:00, Chef Segura 09:00-19:00,
Explora Verde). Les appliquer telles quelles proposerait par exemple un rafting à 6 h.

## Contre-vérification avec les sites officiels (13 décembre 2026)

| Lieu | Site officiel | Base | Google | Verdict |
|---|---|---|---|---|
| SuperKarts Nuestro Bogotá ([source](https://superkartsco.com/sedes-colombia/)) | 12:30-20:00 tous les jours, fériés compris | identique | faux (13:00-21:00, 11:00-21:00) | **base** |
| Polígono Thor Bogotá ([source](https://poligonothor.com/)) | 08:00-16:00 tous les jours | identique | 08:00-17:00 | **base** |
| Polígono Thor Suesca (même source) | week-ends 09:00-16:00 | identique | rien | **base** |
| Salvo Patria ([source](https://salvopatria.com/), affiche en image) | lun, jeu, ven 12:30-15:30 et 18:00-22:30 ; mar, mer 18:00-22:30 ; sam 12:30-22:30 ; dim fermé | identique | identique | confirmé |
| Gravity Tunnel ([source](https://gravitytunnel.co/)) | mer-sam 09:00-20:00 ; dim et fériés 09:00-18:00 | identique | identique | confirmé |
| Gravedad Cero, Calle 134 ([source](https://gravedadcero.com.co/)) | tous les jours sauf le mercredi (heures envoyées à la réservation) | ouvert le mercredi | fermé le mercredi | **base à corriger : mercredi fermé** |
| Club Duchi ([source](https://clubduchi.com/)) | jeu à dim, et lun 08:00-14:00 ; spa et zones humides le week-end seulement ; heures différentes à deux endroits du site | lun-mer fermé, jeu 12:00-21:00 | rien | **à confirmer avec le prestataire** |
| Estudio Rasgo ([source](https://fotoestudiorasgo.com/)) | lun-ven 08:30-13:00 et 14:00-17:00 ; sam 10:30-13:00 et 14:00-16:00 | ferme à 18:00 du lundi au jeudi | ferme à 18:00 du lundi au jeudi | **à confirmer avec le prestataire** |
| Teatro Libre ([source](https://teatrolibre.com/programacion/)) | dépend du spectacle (ex. Ricardo III : ven 20:00, sam 17:00 et 20:00) | jeu-sam 20:00, dim 16:00 | rien | **à confirmer par programme** |

Bilan sur les 7 lieux où le site officiel donne des heures précises (SuperKarts, Thor Bogotá, Thor Suesca, Salvo Patria,
Gravity Tunnel, Gravedad Cero, Estudio Rasgo) : la base concorde 5 fois sur 7 ; Google concorde 3 fois sur 6
(aucune heure pour Thor Suesca). Google a toutefois signalé l'erreur de la base sur le mercredi de Gravedad Cero.
Des articles de presse non datés donnent encore d'autres heures (Valora Analitik pour SuperKarts, Las2orillas pour Thor).

Non vérifiés : Son de los Grillos (site qui ne charge pas), Pista El Reto (le domaine redirige vers un site sans rapport,
à signaler au prestataire), Cacaote, Golf La Cima et Adventure Rivers (site sans horaire), Mundo Extremo,
Lond Studio, Skale et Chef Segura (aucun site relevé sur la fiche Google), les autres lieux (site non cherché).

Fiche Drive « vivabox-provedores-confirmados » : les 3 lignes d'exemple lues reprennent les horaires de la base ;
ce n'est pas une source indépendante.

## État de la base

- 45 expériences sur 65 ont déjà des horaires, 20 sont vides.
- Le champ est du texte libre, avec des formats mélangés (`8:00am-21:00`, `Cerrado`, remarques entre parenthèses,
  nom du lieu en première ligne, heure unique pour le théâtre, arrivée et départ pour les séjours).
- Fautes de recopie à corriger : `Dom 9:00-17:01` à `17:04`, `16:01` à `16:04`, `21:01` à `21:04`, `12:01` à `12:03`.
- La publication depuis VivaSheet (`VivaBox_Portal/supabase/004_vivasheet_publish.sql`) réécrit les colonnes
  des expériences : une correction durable se fait dans la feuille, pas seulement dans la base.

## Fiche Google avec horaires

| Prestataire | Google | Base | Écart à vérifier |
|---|---|---|---|
| Salvo Patria | lun, jeu, ven 12:30-15:30 et 18:00-22:30 ; mar, mer 18:00-22:30 ; sam 12:30-22:30 ; dim fermé | identique | aucun |
| Son de los Grillos | lun 12:00-16:30 ; mar-ven 12:00-16:30 et 18:30-22:00 ; sam 12:00-17:00 et 18:30-22:00 ; dim 12:00-17:00 | 12:00-15:00 et 18:30-20:00 ; lun sans soir ; dim 12:00-15:00 | la base est plus stricte (dernières arrivées ?) |
| Cacaote | tous les jours 10:00-19:00 | 10:30-17:30 | base plus stricte |
| Chef Segura | tous les jours 09:00-19:00 (bureaux) | vide | les ateliers ont leurs propres heures |
| Maki Wok (Pacho) | lun fermé ; mar, dim 12:00-18:00 ; mer 12:00-21:00 ; jeu-sam 12:00-22:00 | vide | à ajouter |
| SuperKarts | lun-ven 13:00-21:00 ; sam, dim 11:00-21:00 | tous les jours 12:30-20:00 | site officiel = base |
| Polígono Thor Bogotá | tous les jours 08:00-17:00 | 08:00-16:00 | site officiel = base |
| Gravity Tunnel | lun, mar fermé ; mer-sam 09:00-20:00 ; dim 09:00-18:00 | identique | aucun |
| Pista El Reto | tous les jours 07:00-18:00 | 07:00-17:00 | base plus stricte |
| Mundo Extremo (Útica) | tous les jours 06:00-22:00 | 09:00-17:00 | base plus stricte |
| Golf La Cima | tous les jours 06:00-18:00 | vide | à ajouter |
| Andanzas Travel | tous les jours 08:00-20:00 (agence) | Neusa : sam, dim 09:00-15:00 ; Montecillo : 09:00-15:00 | garder la base |
| Explora Verde (bureau de Choachí) | lun fermé ; mar-sam 09:00-18:00 ; dim 08:00-14:00 | Ubaque : vide ; refuge : arrivée 15:00, départ 12:00 | heures de l'agence |
| Gravedad Cero | lun, mar, jeu, ven 07:00-22:30 ; mer fermé ; sam, dim 08:30-22:30 | 08:00-21:00 tous les jours, avec des créneaux exclus | mercredi fermé, confirmé par le site officiel |
| Estudio Rasgo | lun-jeu 09:00-13:00 et 14:00-18:00 ; ven 10:00-13:00 et 14:00-18:00 ; sam 10:00-13:00 et 14:00-16:00 ; dim fermé | lun-jeu dès 09:30 ; ven, sam 10:00-17:00 | léger |
| Studiö Bogotá (Lond Studio, même adresse sur la carte) | lun-ven 08:30-17:30 ; sam, dim fermé | 08:00-17:00 | base ouvre 30 min plus tôt |
| Skale Ecolodge | arrivée 15:00, départ 13:00 (à confirmer : la page affichait aussi une annonce) | arrivée 15:00, départ 12:00 | départ |

## Pas d'horaire exploitable sur Google

| Prestataire | Constat | Base |
|---|---|---|
| Aventura Travel (Suesca) | fiche non trouvée | 08:00-16:00 |
| Adventures River (Tobia) | fiche sans horaire | 10:00-17:00 |
| Polígono Thor Suesca | fiche sans horaire | sam, dim 09:00-16:00 |
| Cabalgatas Bonanza | fiche sans horaire | 09:00-17:00 |
| HED Hotel El Dorado | une fiche « Hotel El Dorado » sans horaire, non confirmée | 09:00-17:00 |
| Club Duchi | fiche hôtel, sans horaire | jeu 12:00-21:00 ; ven-dim 08:00-21:00 ; lun-mer fermé |
| Teatro Libre (Centro, Chapinero) | fiches sans horaire | jeu-sam 20:00 ; dim 16:00 |
| Bajo Cero | fiche sans horaire | **vide** |
| Harmony Spa | fiche non trouvée | 11:00-20:00 (à domicile) |
| Liliana Berrocal | fiche non trouvée | **vide** |
| Breaking Borders | « ouvert 24 h/24 » (non fiable) | 09:00-15:00 |
| María Belén Tarot | fiche non trouvée | **vide** |
| Reserva El Bosque | fiche sans horaire | arrivée 15:00, départ 12:00 |
| Tu Terra | fiche sans horaire | arrivée 15:00, départ 12:00 |

## Expériences sans aucun horaire (base et Google)

Bajo Cero (BIE-BOG-002), Liliana Berrocal (BIE-BOG-004, 007, 008), Parrillada Club Duchi (BIE-COR-006),
María Belén Tarot (CUL-CNO-001). Explora Verde Ubaque (AVE-COR-001) n'a que les heures de l'agence.

Chef Segura (GAS-BOG-009 à 022) : seulement les heures de bureau.

## Ce que l'application propose (calculé le 13 décembre 2026)

| Code | Expérience | Durée (min) | Jeudi | Samedi | Jours grisés |
|---|---|---|---|---|---|
| AVE-BOG-001 | Karts indoor en el subsuelo | 30 | 12:30 → 19:30 | 12:30 → 19:30 | aucun |
| AVE-BOG-003 | Iniciación al tiro en polígono (sede Suesca) | 60 | fermé | 09:00 → 15:00 | lun, mar, mer, jeu, ven |
| AVE-BOG-004 | Vuelo en túnel de gravedad | 60 | 09:00 → 19:00 | 09:00 → 19:00 | lun, mar |
| AVE-BOG-005 | Iniciación al tiro en polígono (sede Bogotá) | 60 | 08:00 → 15:00 | 08:00 → 15:00 | aucun |
| AVE-CNO-001 | Tarde de motocross en pista | 45 | 07:00 → 16:00 | 07:00 → 16:00 | aucun |
| AVE-CNO-002 | Escalada en las rocas de Suesca | 120 | 08:00 → 14:00 | 08:00 → 14:00 | aucun |
| AVE-COC-001 | Rafting, circuito aéreo & canopy | 300 | 09:00 → 12:00 | 09:00 → 12:00 | aucun |
| AVE-COC-002 | Cuadrimoto, rápel, circuito aéreo & canopy | 300 | 09:00 → 12:00 | 09:00 → 12:00 | aucun |
| AVE-COC-003 | Canopy Superman & rápel | 300 | 09:00 → 12:00 | 09:00 → 12:00 | aucun |
| AVE-COC-004 | Rafting & cuadrimoto | 300 | 09:00 → 12:00 | 09:00 → 12:00 | aucun |
| AVE-COC-005 | Rafting, rápel & cabalgata | 300 | 09:00 → 12:00 | 09:00 → 12:00 | aucun |
| AVE-COC-006 | 14 kilómetros en karts todoterreno | 120 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| AVE-COC-007 | Rafting & rapel de cascada | 300 | 10:00 → 12:00 | 10:00 → 12:00 | aucun |
| AVE-COC-008 | Rafting & cabalgata por el pueblo | 180 | 10:00 → 14:00 | 10:00 → 14:00 | aucun |
| AVE-COC-009 | Rafting & salto al vacío entre árboles | 210 | 10:00 → 13:30 | 10:00 → 13:30 | aucun |
| AVE-COR-001 | Caminata a la laguna de Ubaque | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| AVE-COR-002 | Cabalgata con parrillada | 120 | 09:00 → 15:00 | 09:00 → 15:00 | aucun |
| AVE-COR-003 | Circuito de aventura con canopy | 240 | 09:00 → 13:00 | 09:00 → 13:00 | aucun |
| AVE-COR-004 | Aventura a caballo y sabor de montaña | 180 | 09:00 → 14:00 | 09:00 → 14:00 | aucun |
| AVE-COR-005 | Kayak & paddle en la laguna de Neusa | 120 | fermé | 09:00 → 13:00 | lun, mar, mer, jeu, ven |
| AVE-COR-006 | Primera clase de golf con profesor | 90 | 10:00 → 16:30 | 10:00 → 16:30 | aucun |
| AVE-COR-007 | Ronda de golf con caddie incluido | 120 | 10:00 → 16:00 | 10:00 → 16:00 | aucun |
| AVE-COR-008 | Caminata al cerro Montecillo, frente a Guatavita | 240 | 09:00 → 11:00 | 09:00 → 11:00 | aucun |
| AVE-COR-009 | Paseo en velero | 60 | 09:00 → 16:00 | 09:00 → 16:00 | aucun |
| BIE-BOG-001 | Flotación en tanque sensorial | 120 | 08:00 → 19:00 | 08:00 → 19:00 | mer |
| BIE-BOG-002 | Baño de hielo | 120 | 10:00 → 16:00 | 10:00 → 16:00 | aucun |
| BIE-BOG-003 | Masaje relajante sin salir de casa | 60 | 11:00 → 19:00 | 11:00 → 19:00 | aucun |
| BIE-BOG-004 | Terapia de Relajación Integral | 50 | 10:00 → 17:00 | 10:00 → 17:00 | aucun |
| BIE-BOG-007 | Hidratación Profunda Sin Agujas | vide | 10:00 → 17:00 | 10:00 → 17:00 | aucun |
| BIE-BOG-008 | Tratamiento Facial Detox – Limpieza Profunda | vide | 10:00 → 17:00 | 10:00 → 17:00 | aucun |
| BIE-COR-001 | Termales, masaje & cóctel | 180 | 12:00 → 18:00 | 08:00 → 18:00 | lun, mar, mer |
| BIE-COR-002 | Termales, hidratación facial & cóctel | vide | 12:00 → 20:00 | 08:00 → 20:00 | lun, mar, mer |
| BIE-COR-003 | Spa & termal natural | vide | 12:00 → 20:00 | 08:00 → 20:00 | lun, mar, mer |
| BIE-COR-004 | Masaje & almuerzo gourmet | vide | 12:00 → 14:00 | 11:00 → 14:00 | lun, mar, mer |
| BIE-COR-005 | Hospedaje, termales nocturnas & desayuno | vide | 15:00 → 19:00 | 15:00 → 19:00 | lun, mar, mer |
| BIE-COR-006 | Parrillada campestre en carpa privada junto al río | vide | 12:00 → 14:00 | 12:00 → 14:00 | lun, mar, mer |
| CUL-BOG-001 | Sesión de fotos profesional para dos | vide | 08:00 → 16:00 | fermé | dim, sam |
| CUL-BOG-002 | Una copa antes del teatro | 120 | 20:00 | 20:00 | lun, mar, mer |
| CUL-BOG-004 | Una copa antes del teatro | 120 | 20:00 | 20:00 | lun, mar, mer |
| CUL-BOG-005 | Tras bambalinas | 180 | 20:00 | 20:00 | lun, mar, mer |
| CUL-BOG-006 | Tras bambalinas con cena & vino | 240 | 20:00 | 20:00 | lun, mar, mer |
| CUL-BOG-007 | Cena, bambalinas & taller de teatro | 240 | 20:00 | 20:00 | lun, mar, mer |
| CUL-BOG-008 | Sesión de fotos en estudio con asesoría de poses | vide | 08:30 → 16:00 | 10:30 → 15:00 | dim |
| CUL-BOG-009 | Recorrido cultural por el barrio Egipto | vide | 09:00 → 14:00 | 09:00 → 14:00 | aucun |
| CUL-CNO-001 | Tarde de tarot con café & torta | 60 | 10:00 → 17:00 | 10:00 → 17:00 | aucun |
| EST-COR-001 | Noche en refugio de montaña | 1440 | 15:00 → 19:00 | 15:00 → 19:00 | aucun |
| EST-COR-002 | Noche en cabaña de montaña | 1440 | 15:00 → 19:00 | 15:00 → 19:00 | aucun |
| EST-COR-003 | Glamping reserva el Bosque | 1440 | 15:00 → 19:00 | 15:00 → 19:00 | aucun |
| EST-COR-004 | Casita de Piedra (Glamping) | 1440 | 15:00 → 19:00 | 15:00 → 19:00 | aucun |
| EST-COR-005 | Cabañita entre Cumbres | 1440 | 15:00 → 19:00 | 15:00 → 19:00 | aucun |
| GAS-BOG-002 | Almuerzo o cena colombiana | 120 | 12:30 → 20:30 | 12:30 → 20:30 | dim |
| GAS-BOG-006 | Cata de chocolate | 90 | 10:30 → 16:00 | 10:30 → 16:00 | aucun |
| GAS-BOG-007 | Taller de chocolate santafereño | 60 | 10:30 → 16:30 | 10:30 → 16:30 | aucun |
| GAS-BOG-008 | Almuerzo o cena tradicional en La Candelaria | vide | 12:00 → 18:30 | 12:00 → 18:30 | aucun |
| GAS-BOG-009 | Taller de tacos mexicanos | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| GAS-BOG-010 | Taller de hamburguesa artesanal | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| GAS-BOG-012 | Taller de pizza artesanal | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| GAS-BOG-013 | Taller de cocina italiana | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| GAS-BOG-014 | Taller de pan de masa madre | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| GAS-BOG-018 | Picnic urbano gourmet en Bogotá | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| GAS-BOG-019 | Chef mexicana a domicilio | 180 | 12:00 → 19:00 | 12:00 → 19:00 | aucun |
| GAS-BOG-020 | Recorrido gastronómico por la plaza de mercado de Paloquemao | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| GAS-BOG-021 | Recorrido gastronómico por La Candelaria | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| GAS-BOG-022 | Recorrido de arquitectura y gastronomía inglesa | 180 | 10:00 → 15:00 | 10:00 → 15:00 | aucun |
| GAS-CNO-001 | Taller de sushi | 120 | 12:00 → 20:00 | 12:00 → 20:00 | lun |

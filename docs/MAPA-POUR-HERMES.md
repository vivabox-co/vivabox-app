# /mapa (appben) — ce que voit le bénéficiaire, pour la section « Aliados » d'Hermès

Document d'analyse, **lecture seule**. Aucune modification de code n'a été faite dans appben.
Rédigé à partir du code d'appben (`vivabox-appben`, branche `dev`) et des SQL versionnés des dépôts
frères (`VivaBox_Portal/supabase/001…004`, `Web Site/vivabox/supabase/schema.sql`).
Aucun secret, jeton ou clé n'est reproduit ici.

> **Limite importante** : je n'ai pas eu accès à la base Supabase réelle. Tout ce qui concerne le schéma et
> les politiques RLS vient des fichiers SQL versionnés. Le schéma réel peut différer (déjà constaté
> ailleurs : tables/colonnes créées à la main, absentes des SQL versionnés). Les requêtes de vérification
> du §6.3 sont à lancer sur la base réelle avant d'appliquer quoi que ce soit.

---

## 0. Vue d'ensemble : comment /mapa obtient ses données

```
Navigateur (/mapa)
  └─ fetchExperiences()                        lib/data/fetchExperiences.ts:176
       └─ GET /api/experiencias                lib/data/fetchExperiences.ts:197
            └─ loadPublishedExperiences()      lib/services/experienceCatalog.ts:9
                 ├─ fetchCatalogRows(supabase, "public")   lib/services/catalog.ts:112   ← source principale
                 │     SELECT … FROM experiences (+ providers) WHERE estado = 'listo para publicar'
                 └─ repli : CSV publié du Google Sheet      lib/data/fetchExperiences.ts:151
```

Points clés :

- **Le navigateur n'interroge jamais Supabase directement.** Tout passe par `/api/experiencias`, qui lit
  Supabase côté serveur avec la clé `service_role` (`lib/services/supabase.ts:10-16`). La RLS n'est donc
  **pas** ce qui filtre ce que voit le bénéficiaire : c'est du code applicatif.
- **/mapa n'a aucune notion de disponibilité par date** (voir §3).
- Aucune table `aliados`, aucune vue, aucune RPC n'est utilisée pour /mapa. Les « aliados » sont la table
  `providers`, jointe à `experiences`.

---

## 1. Données lues par /mapa

### 1.1 Requêtes Supabase (une seule pour /mapa)

| Élément | Fichier:ligne | Détail |
|---|---|---|
| Table `experiences` | `lib/services/catalog.ts:117-122` | `.from('experiences').select(<colonnes>,providers(name,phone,instagram)).eq('estado','listo para publicar').order('codigo_interno')` |
| Table `providers` (jointure embarquée) | `lib/services/catalog.ts:77-81, 115` | via la FK `experiences.provider_id → providers.id` ; champs `name`, `phone`, `instagram` |
| Client Supabase | `lib/services/supabase.ts:10-16` | `service_role`, `persistSession: false` |
| Route HTTP | `app/api/experiencias/route.ts:12-24` | cache mémoire d'instance 5 min (`CACHE_TTL`, ligne 9) |
| Repli CSV | `lib/data/fetchExperiences.ts:19-20, 151-155` ; `experienceCatalog.ts:13-18` | utilisé si Supabase échoue **ou renvoie 0 ligne** |

Autres lectures déclenchées depuis l'écran /mapa, mais **hors catalogue** : `GET /api/favorites`
(table `favorites`, via `UIContext`) — non couverte ici ; `GET /api/reco-dataset` (overlay « quiz »,
même table `experiences`, mêmes colonnes publiques, `app/api/reco-dataset/route.ts:10-14`).
Aucune vue, aucune fonction RPC (`.rpc`) n'est appelée pour le catalogue ; la seule RPC du projet est
`check_rate_limit` (`lib/utils/rateLimit.ts:12`), sans rapport.

### 1.2 Colonnes `experiences` sélectionnées (liste `PUBLIC_COLUMNS`, `catalog.ts:24-64`) et usage réel

Types issus de `VivaBox_Portal/supabase/001_experiences_providers.sql`. « Affiché » = visible par le
bénéficiaire sur la carte, le popup ou la fiche (`ExperienceExploreMeta.tsx`). « Fetché, non affiché » =
transite dans la réponse JSON mais n'est pas rendu.

| Colonne | Type SQL | Rôle | Usage sur /mapa |
|---|---|---|---|
| `codigo_interno` | text, PK, format `GAS-XXX-000` | identifiant | `Experience.id` ; clé des marqueurs ; ligne ignorée si vide (`fetchExperiences.ts:89`) |
| `nombre_experiencia` | text not null | titre | **Affiché** (popup, fiche) |
| `categoria` | text, check ∈ {gastro,bienestar,aventura,cultura,estancias} | catégorie | **Filtre + couleur du pin + badge** ; inconnue → `cultura` (`fetchExperiences.ts:61-68`) |
| `tipo_actividad` | text | clé d'activité (icône SVG) | **Filtre « actividades » + icône du pin** ; normalisée (`normalizeActivityKey`, `fetchExperiences.ts:52-59`) |
| `ciudad` | text | ville | **Affiché** + filtre ville |
| `zona` | text | zone | **Affiché** si `ciudad` vide (`MapView.tsx:288`) |
| `ubicacion_lat` / `ubicacion_lng` | numeric | coordonnées | **Position du pin** (voir §4) |
| `proveedor_direccion` | text | adresse | Fetché, **non affiché** (non mappé dans `mapRow`) |
| `duracion_min` | integer > 0 | durée en minutes | **Affiché** (converti « H:MM » puis `formatDuration`, `catalog.ts:90-97`) |
| `tipo_duracion` | text | corta/media/larga | Fetché, non affiché |
| `formato` | text, check ∈ {solo,duo,solo o duo} | format | **Filtre + affiché** ; vide → `solo` (`fetchExperiences.ts:26,106`) |
| `descripcion_corta` | text | description | **Affiché** (« Así será ») |
| `nota_vivabox` | text | note éditoriale | **Affiché** (« La elegimos porque… ») |
| `incluye` | text, séparateur `·` | inclus | **Affiché** (« Qué incluye ») |
| `actividades_extra` | text | — | Fetché, non utilisé par /mapa |
| `requisitos` | text, séparateur `,` | prérequis | **Affiché** (contraintes dures / « Ten en cuenta ») |
| `ideal_para` | text, séparateur `,` | public cible | **Affiché** (« Ideal si… ») |
| `nivel_esfuerzo` | text bajo/medio/alto | effort | **Affiché** (« Ten en cuenta ») |
| `nota_clima`, `nota_vestimenta` | text | notes | **Affiché** sauf si commence par « No influye » |
| `info_importante` | text, séparateur `,` | infos | **Affiché** |
| `ambiente_animo` | text, séparateur `,` | ambiance | **Filtre ambiance** + chips « Ideal si… » |
| `entorno` | text indoor/outdoor/mixto | environnement | **Filtre indoor/outdoor** |
| `ritmo` | text | — | Fetché, non utilisé par /mapa |
| `imagen` | text | photo principale | **Affiché** (voir §5) |
| `imagenes_adicionales` | text, séparateur `\|` | galerie | **Affiché** |
| `claves_eleccion` | text, séparateur `\|` | badges éditoriaux (max 2 affichés) | **Affiché** |
| `tipo_calma`, `tipo_participacion`, `tipo_sacudida`, `resolucion` | text | moteur de reco | Pas /mapa (overlay quiz uniquement) |
| `requiere_telefono`, `requiere_num_personas` | boolean | logique de réservation | Pas affiché sur /mapa (servent à /reservar) |
| `permite_extra`, `max_personas_extra`, `extra_requiere_aprobacion`, `nota_extra` | bool / int / bool / text | personnes supplémentaires | Pas affiché sur /mapa (servent à /reservar) |
| `estado` | text, check ∈ {borrador, listo para publicar} | **état de publication** | **Règle de visibilité** (§2) |

### 1.3 Colonnes `providers` jointes (`catalog.ts:77-81`)

| Champ | Type | Devient | Usage |
|---|---|---|---|
| `name` | text not null **unique** | `proveedor_nombre` → `providerName` | **Non affiché sur /mapa** (affiché seulement sur la page de réservation confirmée, `app/experiencia/page.tsx:138`). Repli sur `nombre_experiencia` si vide (`fetchExperiences.ts:97`) |
| `phone` | text | `proveedor_telefono` → `providerPhone` | Dans la réponse JSON, **non affiché** (aucun composant ne rend `providerPhone`) |
| `instagram` | text | `proveedor_instagram` | Dans le JSON brut côté serveur, **ignoré** par `mapRow` (absent du JSON envoyé au navigateur) |

### 1.4 Ce que /mapa **n'affiche pas** (colonnes de `experiences` exclues du profil « public »)

`precio_publico_referencia`, `tarifa_neta_vivabox` (**confidentiel**), `canal_reserva`,
`anticipacion_minima`, `saldo_cuando_pagar`, `tiempo_respuesta_maximo`, `horario_disponible`,
`politica_cancelacion`, `politica_no_show`, `metodo_redencion`, `momento_redencion`, `extras_permitidos`,
`fecha_firma`, `provider_id`, `created_at`, `updated_at`. Côté `providers` : `contact`, `email`,
`supplier_id`. Table `provider_bank_documents` : jamais lue par appben.

---

## 2. Règle de visibilité

### 2.1 Une seule condition de fond : `estado = 'listo para publicar'`

Côté **serveur** (c'est la requête SQL réelle) — `lib/services/catalog.ts:21,117-120` :

```ts
export const PUBLISHED_ESTADO = 'listo para publicar'
...
const { data, error } = await sb
  .from('experiences')
  .select(select)
  .eq('estado', PUBLISHED_ESTADO)
  .order('codigo_interno')
```

Côté **client/serveur, 2ᵉ passe** — `lib/data/fetchExperiences.ts:24,143-149` (appliquée aussi bien aux
lignes Supabase qu'aux lignes du CSV de repli) :

```ts
const PUBLISHED_STATUS = "listo para publicar"
export function experiencesFromRows(rows) {
  const data = rows
    .filter((row) => clean(row.estado).toLowerCase() === PUBLISHED_STATUS)
    .map(mapRow)
  return data.filter(isExperience)
}
```

Puis `mapRow` écarte une ligne si `codigo_interno` est vide ou si lat/lng sont `NaN`
(`fetchExperiences.ts:89-92`) — **mais voir l'anomalie §4.3 : des coordonnées vides ne sont pas `NaN`.**

### 2.2 Ce qui n'est PAS une condition de visibilité

Recherché dans le code, **absent** : `active`, `published_at`, `deleted_at`, date de disponibilité, capacité,
géolocalisation obligatoire (en pratique, voir §4.3), appartenance à une ville/zone, type de bénéficiaire,
niveau de box, langue. Aucun filtre par bénéficiaire : tous les bénéficiaires voient **le même** catalogue.

### 2.3 Filtres appliqués ensuite, par l'utilisateur (`lib/product/filterExperiences.ts:45-79`)

Ce sont des filtres **d'affichage choisis par la personne**, pas des règles de visibilité. Valeurs par
défaut au chargement (`app/mapa/page.tsx:32-38, 58-67`) : toutes les catégories ; formats
`["solo","duo"]` ; villes, ambiances, activités : aucun filtre ; indoor/outdoor : `any`.

| Filtre | Règle (extrait) |
|---|---|
| Catégorie | `categories.includes(exp.category)` |
| Format | une expérience `solo o duo` passe si `solo` **ou** `duo` est actif ; sinon `formats.includes(exp.format)` |
| Ville | si des villes sont choisies : `exp.city` doit être dans la liste (**une expérience sans `ciudad` est masquée**) |
| Ambiance | si choisie : `exp.ambiance` doit en contenir une |
| Indoor/outdoor | si ≠ `any` et `exp.environment` renseigné : doit être égal (`mixto` est donc masqué dès qu'on choisit indoor **ou** outdoor ; une valeur vide passe) |
| Activité | restreint **seulement** dans les catégories où au moins une activité est sélectionnée |

Ensuite `MapView.tsx:232-238` ne dessine que les catégories présentes dans `categoryColors` (5
catégories), et `MapView.tsx:251-253` saute les pins dont `Number(lat/lng)` est `NaN`.

### 2.4 Accès à la page (qui peut voir /mapa)

- `/mapa` est **protégée par le middleware** (cookie `vb_session`, session validée via
  `/api/codigo/context`) — `middleware.ts`.
- État de la session : `Activada` → /mapa autorisé (`middleware.ts:282`) ; `Reservada`/`Confirmada`/
  `Rechazada` → **redirigé** vers le suivi (`middleware.ts:304`) ; autre état → déconnexion
  (`middleware.ts:317`).
- **En revanche l'API qui fournit le catalogue, `/api/experiencias`, est publique** (pas de session) :
  `middleware.ts:64`. Voir risque R1.

### 2.5 Côté base : RLS / vues

- `experiences`, `providers`, `provider_bank_documents` : RLS **activée, sans aucune policy**
  (`001_experiences_providers.sql:111-114`, commentaire ligne 4 : « solo service_role accede »).
- Aucune vue ne reproduit la règle. La règle « publié » n'existe **qu'en code applicatif** (deux
  endroits) — **pas dans la base**.
- `004_vivasheet_publish.sql` : la RPC `vs_publish_catalog` (security definer) écrit dans `experiences`/
  `providers` ; une expérience retirée de la feuille repasse en `borrador` (jamais supprimée,
  lignes 212-213). C'est donc `estado` qui matérialise « publié / retiré ».

---

## 3. Disponibilité

**Sur /mapa, « disponible » n'existe pas.** Il n'y a ni date, ni capacité, ni jointure avec `bookings`,
ni statut de disponibilité dans le catalogue. Une expérience `listo para publicar` est affichée en
permanence, qu'elle soit réservée, pleine ou indisponible.

Preuves :

- `app/reservar/fechas/page.tsx:18-25` : « Pas encore de source de disponibilité par prestador/fecha (voir
  `lib/data/types.ts::Experience` — aucun champ horario) » ; les heures sont le tableau générique
  `ALL_HOURS` (08:00 → 20:00) identique pour tout le catalogue.
- `app/reservar/fechas/page.tsx:329` : le texte prévient que le prestataire peut ne pas avoir de
  disponibilité et qu'on confirmera ensuite.
- `app/api/booking/route.ts:68-76` : l'insertion dans `bookings` ne vérifie ni la capacité, ni les
  réservations existantes pour l'expérience, ni même que `experience_code` est une expérience publiée.
  Seule contrainte : une réservation active par code d'activation (index `bookings_one_active_per_code`,
  `Web Site/vivabox/supabase/schema.sql:319`).
- La confirmation est **manuelle** (Operativo / prestataire), après la demande du bénéficiaire.

Conséquence pour Hermès : la vue ne peut **pas** exposer de « disponible à la date X » ; la section
Aliados doit présenter « publié sur la carte », pas « disponible ». Les colonnes `horario_disponible` et
`anticipacion_minima` existent en base (texte libre) mais appben **ne les lit pas**.

---

## 4. Géolocalisation

### 4.1 Stockage

- `experiences.ubicacion_lat` et `ubicacion_lng` : deux colonnes `numeric` séparées, **degrés décimaux
  WGS84** (`001_…sql`). **Pas de PostGIS**, pas de `geography`/`geometry`, pas de texte « lat,lng ».
- Convertis en chaîne par `toCell` (`catalog.ts:94-99`), puis en nombre par `mapRow` :
  `Number(clean(row.ubicacion_lat).replace(",", "."))` (`fetchExperiences.ts:85-87`).
- Tuiles : Stadia Maps (`MapView.tsx:199`) ; centre initial `[4.85, -73.97]`, zoom 10 (`MapView.tsx:189-190`).
  Les coordonnées sont celles de l'**expérience** (lieu d'activité), pas du siège du prestataire.

### 4.2 Quand elles manquent

- Texte non numérique (ex. « abc ») → `NaN` → ligne **ignorée** (`fetchExperiences.ts:89-92`).
- Colonne `NULL`/vide → `toCell` renvoie `''` → `Number('')` vaut **0** (vérifié), donc **pas `NaN`** →
  la ligne est **conservée avec lat = 0, lng = 0** (voir §4.3).

### 4.3 Anomalie à connaître

Une expérience publiée **sans coordonnées** n'est pas écartée : elle est comptée dans les compteurs et
les listes de filtres (villes, activités, ambiances) et son pin se place à (0, 0), dans le golfe de Guinée,
hors de la zone visible. Le commentaire du code (« Ligne ignorée (id ou coordonnées invalides) ») laisse
croire le contraire. Dans l'instantané local `VivaBox_Portal/data/experiences.json` (59 lignes, n'est pas
la base réelle), 4 lignes n'ont pas de coordonnées. À confirmer sur la base réelle.

---

## 5. Médias et textes des fiches

| Contenu | Colonne | Stockage / format | URL publique ou signée ? |
|---|---|---|---|
| Photo principale | `experiences.imagen` | chemin texte, ex. `/images/experiencias-reales/<slug>/<slug>-1.webp` | **Publique**, non signée |
| Galerie | `experiences.imagenes_adicionales` | chemins séparés par `\|` | **Publique**, non signée |
| Noms / descriptions | `nombre_experiencia`, `descripcion_corta`, `nota_vivabox`, `incluye`, `ideal_para`… | texte, **espagnol uniquement** | — |
| Prix | — | **non affiché sur /mapa ni sur la fiche** ; `precio_publico_referencia` n'est même pas sélectionnée | — |
| Langues | — | **aucune colonne de langue** ; l'interface est écrite en dur en espagnol | — |

Détails :

- **Aucun bucket Supabase Storage.** Les images sont des **fichiers statiques du dépôt appben** :
  `public/image/experiencias-reales/<slug>/…` (56 dossiers dans le dépôt actuel). Servies depuis le
  domaine de l'app. Une recherche de `storage`, `createSignedUrl`, `getPublicUrl` dans `app/`, `lib/`,
  `components/` ne trouve rien.
- **Réécriture de chemin** : la base/le Sheet contient `/images/...`, le dossier réel est `/image/...`
  (singulier). `toAssetPath` fait `^/images/ → /image/` (`fetchExperiences.ts:77-80`). Hermès, qui lit la
  base brute, devra faire la même réécriture **et** préfixer le domaine de l'app pour afficher une photo.
- **Image absente** : repli sur `/images/placeholder.jpg` (`fetchExperiences.ts:107`). Ce fichier **n'existe
  pas** dans `public/` (pas de dossier `public/images`), et ce repli n'est pas réécrit par `toAssetPath` :
  l'image de repli est donc probablement cassée. À confirmer en production.
- `next.config.ts` n'autorise que `images.pexels.com` / `www.pexels.com` pour `next/image` — hérité de
  l'ancien jeu de données.
- Dédoublonnage des photos : `lib/data/getExperiencePhotos.ts` (image + galerie, sans doublons).

---

## 6. Politiques RLS actuelles et ce que verrait `hermes_ro`

### 6.1 État documenté dans les SQL versionnés

| Table | RLS | Policies | GRANT |
|---|---|---|---|
| `experiences` | activée | **aucune** (`001:112`) | `service_role` uniquement (bloc GRANTS de `schema.sql:515-525`) |
| `providers` | activée | **aucune** (`001:113`) | idem |
| `provider_bank_documents` | activée | **aucune** (`001:114`) | idem |

Le commentaire de `001` annonçait des policies « par rôle du portail » en migration 002 ; le fichier
`002_vivasheet.sql` ne contient **aucune** policy sur `experiences`/`providers` (seulement sur les tables
`vs_*` et `portal_users`).

### 6.2 Conséquence pour `hermes_ro`

- Rôle non-`BYPASSRLS` + RLS activée sans policy ⇒ **0 ligne** sur `experiences` et `providers`.
- Il n'a, de toute façon, **aucun GRANT** sur ces tables (la proposition de `OPERATIVO-POUR-HERMES.md` §3.3
  accorde `ventas`, `activation_codes`, `bookings`, `suppliers`… mais **ni `experiences` ni `providers`**).
- Tel quel, `hermes_ro` ne voit donc **rien** du catalogue. Ce n'est pas une anomalie : c'est ce qui rend
  possible l'approche « une vue + un GRANT sur la vue » du §7.

### 6.3 À vérifier sur la base réelle (lecture seule)

```sql
-- Policies existantes sur les tables concernées
select schemaname, tablename, policyname, roles, cmd, qual
from pg_policies
where tablename in ('experiences','providers','provider_bank_documents');

-- RLS réellement activée / forcée
select relname, relrowsecurity, relforcerowsecurity
from pg_class
where relname in ('experiences','providers','provider_bank_documents');

-- Droits colonne/table de hermes_ro et des rôles API
select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_name in ('experiences','providers','provider_bank_documents')
  and grantee in ('hermes_ro','anon','authenticated','public');

-- Colonnes réelles (comparer avec §1.2)
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name in ('experiences','providers')
order by table_name, ordinal_position;

-- Le rôle existe-t-il déjà, avec quels attributs ?
select rolname, rolbypassrls, rolcanlogin from pg_roles where rolname = 'hermes_ro';
```

---

## 7. Proposition SQL — **à relire, NE PAS exécuter**

Principe :

- **Aucune policy à ajouter sur les tables de base** et **aucun GRANT sur `experiences`/`providers`**.
  La vue s'exécute avec les droits de son propriétaire (le propriétaire des tables contourne la RLS) ;
  `hermes_ro` ne voit que ce que la vue expose.
- La **liste de colonnes est explicite** (jamais `select *`) : une colonne ajoutée plus tard à
  `experiences` ne fuit pas automatiquement.
- La règle de visibilité reprend celle du §2 : `estado = 'listo para publicar'`.
- Les transformations d'affichage qui comptent (chemin d'image, format par défaut) sont reprises ; les
  séparateurs de listes sont laissés tels quels (voir commentaires).

```sql
-- PROPOSITION — vue hermes_mapa_view. Ne pas exécuter sans validation.
-- Reproduit le catalogue visible sur /mapa d'appben (règle : estado = 'listo para publicar').
-- Source de vérité du code : lib/services/catalog.ts (PUBLIC_COLUMNS + PUBLISHED_ESTADO).
-- À consigner d'abord dans le dépôt qui possède le schéma (site vitrine), voir CLAUDE.md.

begin;

create or replace view public.hermes_mapa_view
with (security_invoker = off)     -- droits du propriétaire : hermes_ro n'a aucun droit sur les tables de base
as
select
  -- identité
  e.codigo_interno                                   as id,
  e.nombre_experiencia                               as titulo,

  -- aliado (prestataire) : le nom n'est PAS affiché sur /mapa mais sert la section « Aliados »
  coalesce(nullif(btrim(p.name), ''), e.nombre_experiencia) as aliado_nombre,

  -- classification / filtres
  e.categoria                                        as categoria,
  e.tipo_actividad                                   as tipo_actividad,
  coalesce(nullif(btrim(e.formato), ''), 'solo')     as formato,
  e.entorno                                          as entorno,
  e.ambiente_animo                                   as ambiente_animo,      -- texte, séparateur ','
  e.ciudad                                           as ciudad,
  e.zona                                             as zona,

  -- géolocalisation (le front fait Number('') = 0 quand c'est vide ; ici on laisse NULL et on le signale)
  e.ubicacion_lat                                    as lat,
  e.ubicacion_lng                                    as lng,
  (e.ubicacion_lat is not null and e.ubicacion_lng is not null) as tiene_coordenadas,

  -- fiche
  e.duracion_min                                     as duracion_min,        -- minutes
  e.tipo_duracion                                    as tipo_duracion,
  e.descripcion_corta                                as descripcion_corta,
  e.nota_vivabox                                     as nota_vivabox,
  e.incluye                                          as incluye,             -- séparateur '·'
  e.requisitos                                       as requisitos,          -- séparateur ','
  e.ideal_para                                       as ideal_para,          -- séparateur ','
  e.nivel_esfuerzo                                   as nivel_esfuerzo,
  e.nota_clima                                       as nota_clima,
  e.nota_vestimenta                                  as nota_vestimenta,
  e.info_importante                                  as info_importante,     -- séparateur ','
  e.claves_eleccion                                  as claves_eleccion,     -- séparateur '|'

  -- médias : chemins relatifs au domaine de l'app, '/images/' réécrit en '/image/' comme toAssetPath()
  regexp_replace(btrim(coalesce(e.imagen, '')), '^/images/', '/image/')      as imagen_path,
  array(
    select regexp_replace(btrim(x), '^/images/', '/image/')
    from unnest(string_to_array(coalesce(e.imagenes_adicionales, ''), '|')) as x
    where btrim(x) <> ''
  )                                                  as imagenes_adicionales_paths
from public.experiences e
left join public.providers p on p.id = e.provider_id
where e.estado = 'listo para publicar';

-- Le propriétaire/Supabase peut donner des droits par défaut à anon/authenticated sur les nouveaux objets :
-- on les retire explicitement, la vue ne doit être lisible que par hermes_ro.
revoke all on public.hermes_mapa_view from public, anon, authenticated;

-- Le rôle hermes_ro est supposé exister déjà (voir OPERATIVO-POUR-HERMES.md §3.3).
grant usage on schema public to hermes_ro;
grant select on public.hermes_mapa_view to hermes_ro;

commit;

-- Contrôles après coup (lecture seule) :
--   select count(*) from public.hermes_mapa_view;
--   select count(*) from public.experiences where estado = 'listo para publicar';  -- doit être égal
--   select * from public.hermes_mapa_view where not tiene_coordenadas;             -- les pins « fantômes » (0,0)
```

Écarts volontaires avec l'écran du bénéficiaire (à valider) :

1. **`aliado_nombre`** est ajouté : le bénéficiaire ne voit pas le nom du prestataire sur /mapa, mais la
   section « Aliados » en a besoin. Retirer la ligne si on veut une copie strictement visuelle.
2. **Pas de téléphone, Instagram, e-mail, contact, adresse, prix** : certains transitent dans le JSON de
   `/api/experiencias` (voir R1) mais ne sont pas affichés. Ils ne sont pas exposés à Hermès par défaut.
3. **Coordonnées NULL** : la vue garde `NULL` + `tiene_coordenadas` au lieu de reproduire le (0,0) de
   l'écran (voir §4.3).
4. **Placeholder image** : la vue renvoie `''` quand `imagen` est vide ; le front met `/images/placeholder.jpg`
   (probablement cassé, §5).
5. **Fraîcheur** : la vue est en temps réel ; l'écran du bénéficiaire peut retarder jusqu'à ~7 minutes
   (cache serveur 5 min + cache client 2 min, `route.ts:9`, `fetchExperiences.ts:166`).
6. **Pas de reproduction du repli CSV** (§8, R3) : la vue montre ce que contient la base, pas le Sheet.
7. **Pas de transformation `duracion_min → "H:MM" → "1 h 30"`**, ni `categoria` inconnue → `cultura` :
   la contrainte `check` empêche normalement les valeurs inconnues.

---

## 8. Risques et ambiguïtés

| # | Sujet | Détail | Gravité |
|---|---|---|---|
| R1 | **Catalogue public sans session** | `/api/experiencias` est dans `publicRoutes` (`middleware.ts:64`) : n'importe qui peut l'appeler. Sa réponse contient `providerName` et **`providerPhone`** (téléphone des prestataires), non affichés dans l'UI mais présents dans le JSON. Aucune donnée « nette »/bancaire n'y figure. | Moyenne |
| R2 | **Règle de visibilité en code, pas en base** | « Publié » = `estado` filtré dans deux fichiers TS. La base n'a ni vue ni policy qui le garantit. Un autre client de la base (Hermès, Operativo) peut ne pas appliquer la même règle. | Moyenne |
| R3 | **Repli sur le Google Sheet** | Si Supabase échoue ou renvoie 0 ligne, le bénéficiaire voit le CSV publié (`experienceCatalog.ts:13-18`), potentiellement différent de la base. La vue ne peut pas refléter ça. | Moyenne |
| R4 | **Coordonnées vides acceptées** | `Number('') === 0` ⇒ pin à (0,0) et expérience comptée dans les filtres (§4.3). | Faible |
| R5 | **Pas de disponibilité** | Aucune date/capacité côté carte ni côté réservation ; créneaux horaires génériques. `bookings` n'est pas contrôlé à l'insertion. Hermès ne peut pas afficher « disponible ». | Info |
| R6 | **Données sensibles dans `experiences`** | `tarifa_neta_vivabox` (confidentiel), `saldo_cuando_pagar`, politiques d'annulation ; `providers.email/contact` ; `provider_bank_documents` (comptes bancaires). **Ne jamais** accorder SELECT sur les tables de base à `hermes_ro` : passer par la vue et sa liste de colonnes explicite. | Haute si mal appliqué |
| R7 | **Droits par défaut de Supabase** | Selon la config du projet, les nouveaux objets de `public` peuvent être accessibles à `anon`/`authenticated`. D'où le `revoke … from public, anon, authenticated` du §7 ; à confirmer avec la requête du §6.3. | Moyenne |
| R8 | **Schéma réel non vérifié** | Cette analyse repose sur `001…004` et `schema.sql`. Des colonnes/tables peuvent exister en base sans être versionnées (déjà noté dans l'audit pour `favorites`, `booking_reviews`). | Moyenne |
| R9 | **Duplication de `catalog.ts`** | Le fichier est copié dans 3 dépôts (en-tête de `catalog.ts:6-10`). Si `PUBLIC_COLUMNS` ou la règle `estado` change dans un seul, la vue Hermès diverge. | Faible |
| R10 | **Image de repli cassée** | `/images/placeholder.jpg` n'existe pas dans `public/` (§5). | Faible |
| R11 | **Mélange `providers.name` unique / repli sur le titre** | Une expérience sans `provider_id` est quand même publiée ; `aliado_nombre` retombe alors sur le titre de l'expérience, ce qui peut faire apparaître des « aliados » fantômes dans Hermès. | Faible |
| R12 | **Séparateurs hétérogènes** | `incluye` utilise `·`, `claves_eleccion` et `imagenes_adicionales` utilisent `\|`, les autres listes `,` (certains éléments contiennent eux-mêmes des virgules). La vue ne les découpe pas, sauf les images. | Info |
| R13 | **Doute non levé : `/lista`** | Ce document ne couvre que /mapa. La page /lista lit le même catalogue via `fetchExperiences()` ; je n'ai pas vérifié si elle ajoute des règles propres. | Info |
| R14 | **Colonne `estado` `'borrador'` vs absente** | Le check SQL n'autorise que `borrador`/`listo para publicar`/`NULL`. Une ligne avec `estado` NULL n'est pas publiée (cohérent avec la vue). | Info |

---

## Résumé (10 lignes)

1. /mapa lit **une seule requête** : `experiences` ⟕ `providers`, via `/api/experiencias` avec la `service_role` (`catalog.ts:117`).
2. **Seule règle de visibilité** : `estado = 'listo para publicar'`, codée en TS (serveur + client), pas en base.
3. Les autres critères (catégorie, format, ville, ambiance…) sont des filtres choisis par la personne.
4. **Aucune notion de disponibilité** sur /mapa ni à la réservation (créneaux génériques, pas de capacité).
5. Coordonnées en `numeric` lat/lng, sans PostGIS ; vides ⇒ pin à (0,0) au lieu d'être écarté (anomalie).
6. Photos = fichiers statiques de l'app (`public/image/…`), URL publiques, pas de Storage ; aucun prix ni langue.
7. RLS activée **sans policy** sur `experiences`/`providers` : `hermes_ro` voit aujourd'hui 0 ligne et n'a aucun GRANT.
8. Proposition : vue `hermes_mapa_view` à colonnes explicites + `GRANT SELECT` à `hermes_ro` seulement, sans toucher aux tables.
9. Risques principaux : `/api/experiencias` public (avec téléphone prestataire), repli Google Sheet, schéma réel non vérifié.
10. À faire avant tout : lancer les requêtes du §6.3 sur la base réelle, relire le §7, ne rien exécuter à l'aveugle.

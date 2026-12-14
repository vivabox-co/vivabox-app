-- Menus à choisir à la réservation (un par personne). Voir lib/constants/menus.ts.
-- NON EXÉCUTÉ : à lancer à la main dans Supabase, après accord.

-- 1. La colonne. Sans elle, l'application fonctionne comme avant (aucun choix).
alter table public.experiences add column if not exists menus jsonb;

-- 2. Salvo Patria (GAS-BOG-002), carte reçue le 11/12/2026.
-- À lancer seulement quand le restaurant a confirmé : chaque personne choisit
-- son menu, et le nombre de boissons par personne (colonne incluye à ajuster).
update public.experiences set menus = $json$[
  {"id": "vegetariano", "label": "Vegetariano", "icon": "champinon", "courses": [
    {"label": "Entrada", "text": "Palmito glaseado, chontaduro y macambo"},
    {"label": "Fuerte", "text": "Cebada y hongos"},
    {"label": "Postre", "text": "Milhoja de la patria"},
    {"label": "Bebida", "text": "Gaseosa de temporada"}]},
  {"id": "pollo", "label": "Pollo", "icon": "pilon", "courses": [
    {"label": "Entrada", "text": "Paté de cubios y hormiga"},
    {"label": "Fuerte", "text": "Curry de pierna de pollo, chuguas asadas y calabacín"},
    {"label": "Postre", "text": "Un dos tres leches"},
    {"label": "Bebida", "text": "Gaseosa de temporada"}]},
  {"id": "cordero", "label": "Cordero", "icon": "chuleta", "courses": [
    {"label": "Entrada", "text": "Longaniza hecha en casa y papitas saladas"},
    {"label": "Fuerte", "text": "Ñoquis de yuca y arracacha con ragú de cordero"},
    {"label": "Postre", "text": "Milhoja de la patria"},
    {"label": "Bebida", "text": "Gaseosa de temporada"}]},
  {"id": "res", "label": "Res", "icon": "tajada", "courses": [
    {"label": "Entrada", "text": "Pan de masa madre con mantequilla"},
    {"label": "Fuerte", "text": "Pecho y puré de mute"},
    {"label": "Postre", "text": "Un dos tres leches"},
    {"label": "Bebida", "text": "Gaseosa de temporada"}]}
]$json$::jsonb
where codigo_interno = 'GAS-BOG-002';

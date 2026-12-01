-- Avis du bénéficiaire après son expérience (flux « ¿Cómo te fue? »).
--
-- La table booking_reviews existait déjà en production sans SQL versionné.
-- Structure relevée le 2026-11-30 dans Supabase (projet vivabox-co-web) :
--   id uuid pk (gen_random_uuid()), booking_id uuid not null,
--   activation_code_id uuid not null, rating smallint not null,
--   comment text, created_at timestamptz not null default now().
--
-- Cette migration est ADDITIVE et IDEMPOTENTE : elle ajoute seulement les
-- colonnes manquantes, sans modifier ni supprimer l'existant. Les lignes déjà
-- présentes reçoivent les valeurs par défaut (aucun motif, pas de contact).
--
-- A EXECUTER DANS SUPABASE *AVANT* de déployer la nouvelle route d'avis : sans
-- ces colonnes, la lecture et l'écriture des avis échouent.
--
-- Non touché volontairement : RLS et contraintes existantes (unicité de
-- booking_id, plage de rating). A vérifier à part si besoin.

alter table public.booking_reviews
  -- Motifs choisis à l'étape 2 : atencion, lugar, actividad, organizacion.
  add column if not exists reasons text[] not null default array[]::text[],
  -- Étape 3 : « ¿Qué tan fácil fue reservar con Vivabox ? ».
  add column if not exists vivabox_ease text
    check (vivabox_ease is null or vivabox_ease in ('easy', 'regular', 'hard')),
  -- Case « Quiero que alguien de Vivabox me escriba » (note basse).
  add column if not exists wants_contact boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists booking_reviews_created_at_idx
  on public.booking_reviews (created_at desc);

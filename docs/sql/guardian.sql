-- Adulte responsable pour les bénéficiaires mineurs (activation + réservation).
-- Migration additive : aucune colonne existante n'est modifiée ni supprimée.

-- 1. Activation : date de naissance + adulte référent + preuve du consentement.
alter table public.activation_codes
  add column if not exists birth_date date,
  add column if not exists guardian_required boolean not null default false,
  add column if not exists guardian_name text,
  add column if not exists guardian_email text,
  add column if not exists guardian_consent_at timestamptz,
  add column if not exists guardian_consent_ip text;

-- 2. Réservation : confirmation de l'adulte, à chaque réservation d'un mineur.
alter table public.bookings
  add column if not exists guardian_status text not null default 'not_required',
  add column if not exists guardian_token_hash text,
  add column if not exists guardian_requested_at timestamptz,
  add column if not exists guardian_expires_at timestamptz,
  add column if not exists guardian_decided_at timestamptz,
  add column if not exists guardian_decided_ip text,
  add column if not exists guardian_last_sent_at timestamptz;

alter table public.bookings drop constraint if exists bookings_guardian_status_check;
alter table public.bookings add constraint bookings_guardian_status_check
  check (guardian_status in ('not_required', 'pending', 'approved', 'declined', 'expired'));

-- 3. Nouveau statut "pending_guardian" : réservation créée mais pas encore
--    visible/traitable par l'équipe tant que l'adulte n'a pas confirmé.
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status = any (array['requested','alternative_proposed','confirmed','completed','cancelled','cancelled_seen','pending_guardian']));

-- Une seule réservation active par code, y compris en attente de l'adulte.
drop index if exists public.bookings_one_active_per_code;
create unique index bookings_one_active_per_code on public.bookings (activation_code_id)
  where status = any (array['requested','alternative_proposed','confirmed','pending_guardian']);

-- 4. Notification équipe quand l'adulte confirme (appliqué à la main sur Supabase,
--    même webhook que notify_bookings_insert — URL et en-tête Authorization
--    identiques, non versionnés ici car secrets) :
--
--   create trigger notify_bookings_guardian_approved
--   after update on public.bookings for each row
--   when (old.status = 'pending_guardian' and new.status = 'requested')
--   execute function supabase_functions.http_request(<url>, 'POST', <headers>, '{}', '5000');
--
-- Côté vivabox-operativo : src/app/api/push/notify/route.ts ignore l'INSERT
-- d'une réservation 'pending_guardian' et notifie sur cet UPDATE.

create index if not exists bookings_guardian_token_idx on public.bookings (guardian_token_hash)
  where guardian_token_hash is not null;

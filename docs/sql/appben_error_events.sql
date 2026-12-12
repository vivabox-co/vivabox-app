-- Blocages vus par les bénéficiaires. Voir lib/services/errorAlert.ts.
-- Une ligne par occurrence ; l'email, lui, est dédoublonné (15 min).
-- resolved_at / resolution : remplis depuis la liste dans Raoul.
create table if not exists public.appben_error_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  occurred_at timestamptz not null default now(),
  source text not null check (source in ('client', 'server')),
  location text not null,
  code text not null,
  detail text,
  page text,
  booking_id uuid,
  activation_code_id uuid,
  user_agent text,
  resolved_at timestamptz,
  resolution text
);

create index if not exists appben_error_events_created_at_idx on public.appben_error_events (created_at desc);

-- Accès réservé au serveur (service role) : RLS activé, aucune policy.
alter table public.appben_error_events enable row level security;

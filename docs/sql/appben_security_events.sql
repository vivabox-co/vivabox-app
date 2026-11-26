-- NB : le projet Supabase est partagé avec le site vitrine, qui a déjà sa propre table
-- public.security_events (colonnes kind/detail) : celle-ci porte un autre nom pour ne pas entrer en collision.
-- Journal des pièges de sécurité (honeytokens). Voir lib/services/securityAlert.ts.
-- Une ligne par déclenchement ; l'email, lui, est dédoublonné (1 par type et IP / 15 min).
create table if not exists public.appben_security_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  ip text,
  user_agent text,
  path text,
  method text,
  target text,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists appben_security_events_created_at_idx on public.appben_security_events (created_at desc);
create index if not exists appben_security_events_ip_idx on public.appben_security_events (ip);

-- Accès réservé au serveur (service role) : RLS activé, aucune policy.
alter table public.appben_security_events enable row level security;

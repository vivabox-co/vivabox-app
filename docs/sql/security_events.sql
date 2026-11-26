-- Journal des pièges de sécurité (honeytokens). Voir lib/services/securityAlert.ts.
-- Une ligne par déclenchement ; l'email, lui, est dédoublonné (1 par type et IP / 15 min).
create table if not exists public.security_events (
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

create index if not exists security_events_created_at_idx on public.security_events (created_at desc);
create index if not exists security_events_ip_idx on public.security_events (ip);

-- Accès réservé au serveur (service role) : RLS activé, aucune policy.
alter table public.security_events enable row level security;

-- Liens cadeau courts (app.vivabox.com.co/r/<id>). Voir app/r/[id] et scripts/crear-regalo.mjs.
create table if not exists public.regalos (
  id text primary key check (id ~ '^[a-hj-km-np-z2-9]{8}$'),
  code_normalized text not null,
  recipient_name text not null,
  sender_name text not null,
  quantity integer not null default 1,
  view_count integer not null default 0,
  last_viewed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- Accès réservé au serveur (service role) : RLS activé, aucune policy.
alter table public.regalos enable row level security;

create or replace function public.regalo_record_view(regalo_id text)
returns void language sql security definer set search_path = public as $$
  update public.regalos set view_count = view_count + 1, last_viewed_at = now() where id = regalo_id;
$$;
revoke all on function public.regalo_record_view(text) from public, anon, authenticated;

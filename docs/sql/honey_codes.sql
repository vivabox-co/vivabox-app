-- Faux codes d'activation (pièges honeytoken). Voir lib/services/honeyCodes.ts
-- et scripts/crear-honey-codes.mjs.
--
-- Volontairement SÉPARÉS de activation_codes : un faux code "unused" y serait
-- activable et fausserait le stock vu par vivabox-operativo. Ici, ils ne
-- servent qu'à reconnaître une tentative et déclencher une alerte.
create table if not exists public.honey_codes (
  code_normalized text primary key,
  created_at timestamptz not null default now()
);

-- Accès réservé au serveur (service role) : RLS activé, aucune policy.
alter table public.honey_codes enable row level security;

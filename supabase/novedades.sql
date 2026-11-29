-- Fenêtre « Nuevas experiencias » : date à laquelle le bénéficiaire a fermé la
-- fenêtre pour la dernière fois. NULL = jamais vue (on part de activated_at).
-- À exécuter à la main dans le SQL editor de Supabase.
alter table activation_codes
  add column if not exists last_seen_catalog_at timestamptz;

-- Annonce d'une expérience : NULL = publiée discrètement (aucune fenêtre).
-- Pour annoncer : update experiences set announced_at = now() where codigo_interno in ('XXX-000-001', ...);
alter table experiences
  add column if not exists announced_at timestamptz;

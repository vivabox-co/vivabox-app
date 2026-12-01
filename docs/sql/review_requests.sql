-- Suivi de l'envoi du lien d'avis (email « ¿Cómo te fue? » + relance).
--
-- Le cron /api/cron/review-requests (14 h UTC = 9 h Bogotá) écrit ici la date
-- d'envoi AVANT d'envoyer (UPDATE ... WHERE colonne IS NULL), pour qu'aucun
-- email ne parte deux fois, même si deux exécutions se croisent.
--
-- Migration ADDITIVE et IDEMPOTENTE : deux colonnes nullables, rien d'autre.
-- A EXECUTER DANS SUPABASE *AVANT* de déployer le cron.

alter table public.bookings
  add column if not exists review_email_sent_at timestamptz,
  add column if not exists review_reminder_sent_at timestamptz;

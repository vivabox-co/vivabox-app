-- Codes de test permanents (parcours bénéficiaire de A à Z). Un code is_test
-- peut être remis à zéro depuis vivabox-operativo (Códigos), n'est jamais
-- rattaché à une vente et ne crée pas de paiement prestataire.
-- Les codes eux-mêmes ne sont pas écrits ici (ils donnent accès à l'app) :
-- marquer à la main avec
--   update public.activation_codes set is_test = true, test_owner = '...'
--   where code_normalized = '...' and venta_id is null;

alter table public.activation_codes add column if not exists is_test boolean not null default false;
alter table public.activation_codes add column if not exists test_owner text;

-- Garde-fou : un code vendu ne peut pas devenir un code de test (la remise à
-- zéro effacerait les données d'un vrai client), ni l'inverse.
alter table public.activation_codes drop constraint if exists activation_codes_test_without_sale;
alter table public.activation_codes add constraint activation_codes_test_without_sale
  check (not is_test or venta_id is null);

-- Datos del huésped pedidos al reservar según la categoría (documento y
-- acompañante en estancias, peso/estatura/salud en aventura y bienestar,
-- intolerancias en gastro). Ver lib/constants/bookingFields.ts.
--
-- A EJECUTAR EN SUPABASE *ANTES* de desplegar: sin esta columna, el insert de
-- una reserva con estos datos falla.
--
-- Contiene datos personales (documento, salud): la tabla ya es de acceso
-- solo-servidor (service role). Hay que leerla desde vivabox-operativo para
-- que el lugar reciba los datos.
alter table public.bookings
  add column if not exists guest_details jsonb;

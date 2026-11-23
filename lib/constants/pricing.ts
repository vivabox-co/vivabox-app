// Tarifa fija por persona adicional a una reserva — global por ahora, no por
// experiencia (podría moverse a Supabase el día que varíe por prestador).
// Snapshoteada en bookings.extra_people_unit_price al crear la reserva (ver
// POST /api/booking) para que cambiar este valor no afecte reservas ya
// solicitadas.
export const EXTRA_PERSON_PRICE_COP = 175000

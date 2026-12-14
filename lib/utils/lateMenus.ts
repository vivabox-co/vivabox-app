// Choix des menus APRÈS la confirmation : réservations faites avant que
// l'expérience ne propose des menus. Une seule fois, jusqu'à midi (Bogotá) le
// jour de l'expérience, pour laisser le temps de prévenir le lieu.

export type LateMenus = { people: number; date: string }

export type LateMenusBooking = {
  status: string
  requested_date: string | null
  message: string | null
  guest_details: unknown
}

export function lateMenus(booking: LateMenusBooking, hasMenus: boolean, now = Date.now()): LateMenus | null {
  if (!hasMenus || booking.status !== "confirmed" || !booking.requested_date) return null
  if ((booking.guest_details as { menus?: unknown[] } | null)?.menus?.length) return null
  // Colombie : UTC-5 toute l'année.
  const cutoff = Date.parse(`${booking.requested_date}T12:00:00-05:00`)
  if (!(now < cutoff)) return null
  const people = Number(booking.message?.match(/Personas:\s*(\d+)/)?.[1] ?? 0)
  if (people < 1 || people > 20) return null
  return { people, date: booking.requested_date }
}

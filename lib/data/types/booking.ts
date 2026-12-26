import { BookingStatus } from "@/components/ui/BookingTimeline"
import type { Experience } from "@/lib/data/types"
import type { Place } from "@/lib/utils/arrivalInfo"
import type { StoredMenuChoice } from "@/lib/constants/menus"
import type { LateMenus } from "@/lib/utils/lateMenus"

export type Booking = {
  id: string
  experienceId: string
  date: string
  time: string
  status: BookingStatus
  createdAt: string

  // Renseignés seulement pour une réservation confirmée ou terminée.
  place?: Place | null
  beneficiaryFirstName?: string

  // Horodatage serveur de la 1ère fois où /reservar/seguimiento a chargé
  // cette réservation alors qu'elle était "requested" — sert uniquement à
  // ancrer la mise en scène "Disponibilidad con el lugar" (voir
  // seguimiento/[bookingId]/page.tsx) sur un instant réel plutôt que sur le
  // temps passé en continu sur la page. null si jamais vue en "requested"
  // (ex: déjà "confirmed" à la 1ère ouverture).
  requestedSeenAt: string | null

  // Jusqu'à 3 dates préférées, classées par priorité (la première est celle
  // utilisée comme `date` ci-dessus) — un seul dossier de réservation, pas
  // trois réservations indépendantes.
  requestedDates: string[] | null

  // Renseignés uniquement quand status === "alternative_proposed" — la date
  // et le créneau que le lugar a proposés à la place de la demande initiale.
  proposedDate: string | null
  proposedMoment: string | null
  proposedHour: string | null

  // Trace de chaque "Solicitar cambio" fait depuis /ayuda (voir
  // POST /api/booking/[bookingId]/reschedule), la plus ancienne en premier.
  // Vide tant que le bénéficiaire n'a jamais reprogrammé sa réservation.
  rescheduleHistory: {
    previousDate: string | null
    previousTimeLabel: string | null
    newDate: string
    newTimeLabel: string
    changedAt: string
  }[]

  // Bénéficiaire mineur : chaque réservation attend la confirmation de
  // l'adulte responsable ('pending' → 'approved' | 'declined' | 'expired').
  // 'not_required' pour un bénéficiaire majeur. guardian = nom + email masqué.
  guardianStatus: "not_required" | "pending" | "approved" | "declined" | "expired"
  guardianExpiresAt: string | null
  guardianLastSentAt: string | null
  guardian: { name: string; emailMasked: string } | null

  // Un choix de menu par personne (null si l'expérience n'en propose pas).
  menus: StoredMenuChoice[] | null
  menusEditable: boolean
  // Réservation confirmée sans menus, encore à temps de les choisir.
  menusLate: LateMenus | null

  // Fiche complète, même retirée du catalogue public.
  experience?: Experience | null

  experienceSnapshot: {
    id: string
    title: string
    image: string
    zone: string
    category: string
    providerName: string
  }

  // Personas adicionales al cupo incluido en el regalo — ver
  // /reservar/fechas y POST /api/booking. extraAmount/extraUnitPrice son el
  // snapshot tomado a la creación de la reserva (COP), no el precio actual.
  extraPeople: number
  extraUnitPrice: number | null
  extraAmount: number | null
  // 'not_required' (sin personas extra), 'pending' (reserva confirmada,
  // pago pendiente) o 'paid'. Pasa a 'pending' desde vivabox-operativo al
  // confirmar la reserva — nunca antes.
  extraPaymentStatus: "not_required" | "pending" | "paid"
  // false mientras el pago en línea no esté configurado: en vez del botón se
  // avisa que el equipo se pondrá en contacto.
  extraPaymentUrl: string | null
}

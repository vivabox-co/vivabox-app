import { createHmac } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"
import { parseCompanionInput, type GuestDetails } from "@/lib/constants/bookingFields"
import { safeEqualSecret } from "@/lib/utils/secretCompare"
import { loadPublishedExperiences } from "./experienceCatalog"
import { APP_URL } from "@/lib/constants/site"

// Lien « completa tu documento » envoyé au bénéficiaire (rappel J-1) pour qu'il
// le passe à son accompagnant. Sans session : le jeton EST l'autorisation, et
// il ne donne accès qu'à UNE réservation, uniquement pour renseigner
// l'accompagnant. Jeton sans état (HMAC de l'id de réservation, clé dérivée de
// CRON_SECRET) → aucune colonne ni migration ; sans secret configuré, tout est
// refusé.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function sign(bookingId: string): string | null {
  const secret = process.env.CRON_SECRET
  if (!secret) return null
  return createHmac("sha256", `companion-link:${secret}`).update(bookingId).digest("base64url")
}

export function makeCompanionToken(bookingId: string): string | null {
  const sig = sign(bookingId)
  return sig ? `${bookingId}.${sig}` : null
}

export function companionLinkUrl(bookingId: string): string | null {
  const token = makeCompanionToken(bookingId)
  return token ? `${APP_URL}/acompanante/${token}` : null
}

export function verifyCompanionToken(token: string): string | null {
  if (!token || token.length > 120) return null
  const dot = token.indexOf(".")
  if (dot < 0) return null
  const bookingId = token.slice(0, dot)
  if (!UUID.test(bookingId)) return null
  const expected = sign(bookingId)
  return safeEqualSecret(token.slice(dot + 1), expected) ? bookingId : null
}

const OPEN_STATUSES = ["requested", "confirmed"]

type BookingRow = {
  id: string
  experience_code: string
  requested_date: string | null
  status: string
  guest_details: GuestDetails | null
}

export type CompanionLookup =
  | { found: false }
  | {
      found: true
      closed: boolean // activité passée ou réservation annulée
      experienceTitle: string
      date: string | null
      hasDocument: boolean
      nombre: string
      apellido: string
    }

async function loadBooking(supabase: SupabaseClient, token: string): Promise<BookingRow | null> {
  const bookingId = verifyCompanionToken(token)
  if (!bookingId) return null
  const { data, error } = await supabase
    .from("bookings")
    .select("id, experience_code, requested_date, status, guest_details")
    .eq("id", bookingId)
    .maybeSingle<BookingRow>()
  if (error) {
    console.error("COMPANION LOOKUP ERROR:", error)
    return null
  }
  // Seules les réservations qui ont demandé un accompagnant (activité à 2+).
  if (!data || !data.guest_details?.companion) return null
  return data
}

function isClosed(b: BookingRow): boolean {
  if (!OPEN_STATUSES.includes(b.status)) return true
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" })
  return !!b.requested_date && b.requested_date < today
}

export async function lookupCompanionToken(supabase: SupabaseClient, token: string): Promise<CompanionLookup> {
  const booking = await loadBooking(supabase, token)
  if (!booking) return { found: false }

  let experienceTitle = booking.experience_code
  try {
    const match = (await loadPublishedExperiences()).find((e) => e.id === booking.experience_code)
    if (match) experienceTitle = match.title
  } catch (snapshotError) {
    console.error("COMPANION LOOKUP EXPERIENCE ERROR:", snapshotError)
  }

  const c = booking.guest_details?.companion ?? {}
  return {
    found: true,
    closed: isClosed(booking),
    experienceTitle,
    date: booking.requested_date,
    hasDocument: !!c.document,
    // Jamais le numéro : seulement ce que le titulaire a déjà indiqué.
    nombre: c.nombre ?? "",
    apellido: c.apellido ?? "",
  }
}

export type SaveCompanionResult =
  | { ok: true }
  | { ok: false; error: "INVALID_LINK" | "CLOSED" | "INVALID_INPUT" | "SERVER_ERROR" }

export async function saveCompanion(
  supabase: SupabaseClient,
  token: string,
  input: { consent?: unknown; companion?: unknown },
): Promise<SaveCompanionResult> {
  const booking = await loadBooking(supabase, token)
  if (!booking) return { ok: false, error: "INVALID_LINK" }
  if (isClosed(booking)) return { ok: false, error: "CLOSED" }

  // Ici le document est le but de la page : on l'exige (le nom, lui, reste
  // celui du titulaire si on n'en reçoit pas). Le format reste non bloquant.
  const parsed = parseCompanionInput(input.companion)
  if (input.consent !== true || !parsed.document) return { ok: false, error: "INVALID_INPUT" }

  const current = booking.guest_details?.companion ?? {}
  const merged = { ...current, ...parsed }
  const { error } = await supabase
    .from("bookings")
    .update({ guest_details: { ...booking.guest_details, companion: merged } })
    .eq("id", booking.id)
    .in("status", OPEN_STATUSES)
  if (error) {
    console.error("COMPANION SAVE ERROR:", error)
    return { ok: false, error: "SERVER_ERROR" }
  }
  return { ok: true }
}

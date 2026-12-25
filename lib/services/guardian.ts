import type { SupabaseClient } from "@supabase/supabase-js"
import { generateSessionToken, hashSessionToken } from "@/lib/utils/sessionToken"
import { GUARDIAN_LINK_HOURS, GUARDIAN_RESEND_COOLDOWN_MINUTES, type GuardianStatus } from "@/lib/constants/guardian"
import { sendGuardianDecisionEmail } from "./guardianEmail"
import { loadExperiencesForBookings } from "./experienceCatalog"

// Cycle de confirmation de l'adulte responsable pour une réservation de
// bénéficiaire mineur :
//   bookings.status = 'pending_guardian' + guardian_status = 'pending'
//     → approuvé : status 'requested' (visible par l'équipe) + 'approved'
//     → refusé   : status 'cancelled' + 'declined'
//     → expiré   : status 'cancelled' + 'expired'
// Un statut 'pending_guardian' n'est jamais vu par l'équipe (vivabox-operativo)
// tant que l'adulte n'a pas confirmé.

export function newGuardianLink() {
  const token = generateSessionToken()
  return {
    token,
    tokenHash: hashSessionToken(token),
    expiresAt: new Date(Date.now() + GUARDIAN_LINK_HOURS * 3_600_000).toISOString(),
  }
}

// Passe en 'expired' (et annule) les demandes dont le lien est périmé, puis
// prévient le bénéficiaire. Appelé de façon paresseuse (contexte de session,
// lecture d'une réservation, page de l'adulte) et par le cron. L'UPDATE est
// atomique : chaque réservation n'est expirée — et notifiée — qu'une fois.
export async function expireStaleGuardianBookings(
  supabase: SupabaseClient,
  activationCodeId?: string
): Promise<string[]> {
  let query = supabase
    .from("bookings")
    .update({
      status: "cancelled",
      guardian_status: "expired",
      guardian_decided_at: new Date().toISOString(),
    })
    .eq("status", "pending_guardian")
    .eq("guardian_status", "pending")
    .lt("guardian_expires_at", new Date().toISOString())

  if (activationCodeId) query = query.eq("activation_code_id", activationCodeId)

  const { data, error } = await query.select("id")
  if (error) {
    console.error("GUARDIAN EXPIRE ERROR:", error)
    return []
  }

  const ids = (data ?? []).map((row: { id: string }) => row.id)
  await Promise.all(ids.map((id) => sendGuardianDecisionEmail(supabase, id, "expired")))
  return ids
}

export type GuardianLookup =
  | { found: false }
  | {
      found: true
      bookingId: string
      state: GuardianStatus
      beneficiaryName: string
      experienceTitle: string
      requestedDates: string[]
      extraPeople: number
      expiresAt: string | null
    }

export async function lookupGuardianToken(supabase: SupabaseClient, token: string): Promise<GuardianLookup> {
  if (!token || token.length < 20 || token.length > 100) return { found: false }

  await expireStaleGuardianBookings(supabase)

  const { data: booking, error } = await supabase
    .from("bookings")
    .select(
      "id, activation_code_id, experience_code, requested_date, requested_dates, extra_people, guardian_status, guardian_expires_at"
    )
    .eq("guardian_token_hash", hashSessionToken(token))
    .maybeSingle()

  if (error) {
    console.error("GUARDIAN LOOKUP ERROR:", error)
    return { found: false }
  }
  if (!booking) return { found: false }

  const { data: code } = await supabase
    .from("activation_codes")
    .select("beneficiary_name")
    .eq("id", booking.activation_code_id)
    .maybeSingle<{ beneficiary_name: string | null }>()

  let experienceTitle = booking.experience_code as string
  try {
    const experiences = await loadExperiencesForBookings()
    const match = experiences.find((e) => e.id === booking.experience_code)
    if (match) experienceTitle = match.title
  } catch (snapshotError) {
    console.error("GUARDIAN LOOKUP EXPERIENCE ERROR:", snapshotError)
  }

  const dates: string[] = (booking.requested_dates as string[] | null)?.length
    ? (booking.requested_dates as string[])
    : booking.requested_date
      ? [booking.requested_date as string]
      : []

  return {
    found: true,
    bookingId: booking.id,
    state: booking.guardian_status as GuardianStatus,
    beneficiaryName: code?.beneficiary_name ?? "",
    experienceTitle,
    requestedDates: dates,
    extraPeople: booking.extra_people ?? 0,
    expiresAt: booking.guardian_expires_at ?? null,
  }
}

export type GuardianDecisionResult =
  | { ok: true; bookingId: string }
  | { ok: false; error: "INVALID_LINK" | "ALREADY_DECIDED" | "EXPIRED" | "SERVER_ERROR" }

// Enregistre la décision de l'adulte. UPDATE conditionnel atomique : un
// double clic, un lien rejoué ou une expiration concurrente ne peuvent jamais
// produire deux décisions.
export async function decideGuardianBooking(
  supabase: SupabaseClient,
  token: string,
  decision: "approved" | "declined",
  ip: string
): Promise<GuardianDecisionResult> {
  const lookup = await lookupGuardianToken(supabase, token)
  if (!lookup.found) return { ok: false, error: "INVALID_LINK" }
  if (lookup.state === "expired") return { ok: false, error: "EXPIRED" }
  if (lookup.state !== "pending") return { ok: false, error: "ALREADY_DECIDED" }

  const { data, error } = await supabase
    .from("bookings")
    .update({
      status: decision === "approved" ? "requested" : "cancelled",
      guardian_status: decision,
      guardian_decided_at: new Date().toISOString(),
      guardian_decided_ip: ip,
    })
    .eq("guardian_token_hash", hashSessionToken(token))
    .eq("status", "pending_guardian")
    .eq("guardian_status", "pending")
    .gt("guardian_expires_at", new Date().toISOString())
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("GUARDIAN DECISION ERROR:", error)
    return { ok: false, error: "SERVER_ERROR" }
  }
  if (!data) return { ok: false, error: "ALREADY_DECIDED" }

  await sendGuardianDecisionEmail(supabase, data.id, decision)
  return { ok: true, bookingId: data.id }
}

export type ResendResult =
  | { ok: true; token: string; nonce: string }
  | { ok: false; error: "NOT_PENDING" | "TOO_SOON" | "SERVER_ERROR" }

// Régénère le lien (l'ancien cesse d'être valide) et repousse l'échéance.
// Limité par GUARDIAN_RESEND_COOLDOWN_MINUTES pour éviter d'arroser l'adulte.
export async function regenerateGuardianLink(
  supabase: SupabaseClient,
  bookingId: string,
  activationCodeId: string
): Promise<ResendResult> {
  const { data: current, error: readError } = await supabase
    .from("bookings")
    .select("status, guardian_status, guardian_last_sent_at")
    .eq("id", bookingId)
    .eq("activation_code_id", activationCodeId)
    .maybeSingle()

  if (readError) {
    console.error("GUARDIAN RESEND READ ERROR:", readError)
    return { ok: false, error: "SERVER_ERROR" }
  }
  if (!current || current.status !== "pending_guardian" || current.guardian_status !== "pending") {
    return { ok: false, error: "NOT_PENDING" }
  }

  const last = current.guardian_last_sent_at ? new Date(current.guardian_last_sent_at).getTime() : 0
  if (Date.now() - last < GUARDIAN_RESEND_COOLDOWN_MINUTES * 60_000) {
    return { ok: false, error: "TOO_SOON" }
  }

  const link = newGuardianLink()
  const { data, error } = await supabase
    .from("bookings")
    .update({
      guardian_token_hash: link.tokenHash,
      guardian_expires_at: link.expiresAt,
      guardian_last_sent_at: new Date().toISOString(),
    })
    .eq("id", bookingId)
    .eq("status", "pending_guardian")
    .eq("guardian_status", "pending")
    .select("id")
    .maybeSingle()

  if (error || !data) {
    if (error) console.error("GUARDIAN RESEND UPDATE ERROR:", error)
    return { ok: false, error: "SERVER_ERROR" }
  }
  return { ok: true, token: link.token, nonce: link.tokenHash.slice(0, 12) }
}

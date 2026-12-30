import type { SupabaseClient } from "@supabase/supabase-js"
import { firstName, type Content } from "./beneficiaryEmail"
import { sendContentEmail } from "./guardianEmail"
import { shiftDate, todayBogota } from "./reviewRequest"
import { addCalendarMonths, VIGENCIA_MONTHS } from "@/lib/utils/vigencia"
import { formatDateEs } from "@/lib/utils/formatDateEs"
import { APP_URL } from "@/lib/constants/site"

// Deux emails au bénéficiaire qui a activé son code sans avoir réservé :
// 7 jours après l'activation, puis 30 jours avant la fin de validité.
//
// Pas de colonne « envoyé le » : chaque code ne remplit chaque condition qu'un
// seul jour, et la clé d'idempotence couvre un second passage le même jour. Un
// passage manqué n'est donc pas rattrapé, et la mise en service n'écrit à
// personne pour des activations anciennes.
//
// Rien ne part tant que BENEFICIARY_REMINDERS ne vaut pas 1.

export const FIRST_REMINDER_DAYS = 7
export const EXPIRY_REMINDER_DAYS = 30

export type ReminderKind = "book" | "expiry"

type CodeRow = {
  id: string
  beneficiary_name: string | null
  beneficiary_email: string | null
  created_at: string
}

// Minuit à Bogotá (UTC-5 toute l'année).
const startOfDay = (isoDate: string) => `${isoDate}T00:00:00-05:00`

// Fin de validité (YYYY-MM-DD), même règle que l'app : 6 mois après l'achat.
export function expiryDate(createdAt: string): string {
  const [y, m, d] = todayBogota(new Date(createdAt)).split("-").map(Number)
  const end = addCalendarMonths(new Date(y, m - 1, d), VIGENCIA_MONTHS)
  return [end.getFullYear(), String(end.getMonth() + 1).padStart(2, "0"), String(end.getDate()).padStart(2, "0")].join("-")
}

export function buildReminderContent(kind: ReminderKind, expiresOn: string): Content {
  if (kind === "book") {
    return {
      subject: "Tu experiencia te espera",
      title: "Tu experiencia te espera",
      paragraphs: [
        "Tu Vivabox está activada y aún no has escogido tu experiencia.",
        "Mira las opciones y propón hasta 3 fechas. Nosotros nos encargamos de la reserva.",
      ],
      rows: [],
      cta: { label: "Escoger mi experiencia", url: `${APP_URL}/mapa` },
    }
  }
  return {
    subject: "Te queda un mes para usar tu Vivabox",
    title: "Te queda un mes para usar tu Vivabox",
    paragraphs: [`Tu Vivabox vence el ${formatDateEs(expiresOn)}.`, "Reserva ahora para encontrar buenas fechas."],
    rows: [],
    cta: { label: "Reservar", url: `${APP_URL}/mapa` },
  }
}

// Ne lève jamais : partage le passage de 9 h avec les demandes d'avis.
export async function sendBookingReminders(supabase: SupabaseClient, now = new Date()): Promise<number> {
  if (process.env.BENEFICIARY_REMINDERS !== "1") return 0
  try {
    // La fin de validité d'abord : le même jour, elle remplace l'autre rappel.
    const expiry = await dueForExpiry(supabase, now)
    const urgent = new Set(expiry.map((c) => c.id))
    const book = (await dueForFirstReminder(supabase, now)).filter((c) => !urgent.has(c.id))
    return (await send(supabase, "expiry", expiry)) + (await send(supabase, "book", book))
  } catch (error) {
    console.error("BOOKING REMINDERS ERROR:", error)
    return 0
  }
}

function activatedCodes(supabase: SupabaseClient) {
  return supabase
    .from("activation_codes")
    .select("id, beneficiary_name, beneficiary_email, created_at")
    .eq("status", "activated")
    .eq("is_test", false)
}

async function dueForFirstReminder(supabase: SupabaseClient, now: Date): Promise<CodeRow[]> {
  const day = shiftDate(todayBogota(now), -FIRST_REMINDER_DAYS)
  const { data, error } = await activatedCodes(supabase)
    .gte("activated_at", startOfDay(day))
    .lt("activated_at", startOfDay(shiftDate(day, 1)))
    .returns<CodeRow[]>()
  if (error) throw error
  return data ?? []
}

async function dueForExpiry(supabase: SupabaseClient, now: Date): Promise<CodeRow[]> {
  const today = todayBogota(now)
  const target = shiftDate(today, EXPIRY_REMINDER_DAYS)
  // 6 mois font 181 à 184 jours : fenêtre large, puis calcul exact.
  const { data, error } = await activatedCodes(supabase)
    .gte("created_at", startOfDay(shiftDate(target, -186)))
    .lt("created_at", startOfDay(shiftDate(target, -178)))
    .returns<CodeRow[]>()
  if (error) throw error
  return (data ?? []).filter((c) => expiryDate(c.created_at) === target)
}

async function send(supabase: SupabaseClient, kind: ReminderKind, codes: CodeRow[]): Promise<number> {
  if (!codes.length) return 0
  const { data: bookings, error } = await supabase
    .from("bookings")
    .select("activation_code_id, status")
    .in("activation_code_id", codes.map((c) => c.id))
    .returns<{ activation_code_id: string; status: string }[]>()
  if (error) throw error

  // « Aún no has escogido » serait faux après une demande, même annulée. La fin
  // de validité, elle, concerne aussi une réservation annulée.
  const blocked = new Set(
    (bookings ?? [])
      .filter((b) => kind === "book" || !["cancelled", "cancelled_seen"].includes(b.status))
      .map((b) => b.activation_code_id)
  )

  let sent = 0
  for (const code of codes) {
    if (blocked.has(code.id) || !code.beneficiary_email) continue
    const first = firstName(code.beneficiary_name || "")
    const ok = await sendContentEmail({
      to: code.beneficiary_email,
      greeting: first ? `Hola ${first},` : "Hola,",
      content: buildReminderContent(kind, expiryDate(code.created_at)),
      idempotencyKey: `reminder-${kind}-${code.id}`,
      logLabel: `BOOKING REMINDER ${kind.toUpperCase()}`,
    })
    if (ok) sent++
  }
  return sent
}

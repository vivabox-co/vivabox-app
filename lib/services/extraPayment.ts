import { createHmac } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"
import { APP_URL } from "@/lib/constants/site"
import { getExtraPersonPrice } from "@/lib/constants/pricing"
import { safeEqualSecret } from "@/lib/utils/secretCompare"
import { formatDateEs } from "@/lib/utils/formatDateEs"
import { formatDeadline } from "@/lib/utils/formatDeadline"
import { formatPrice } from "@/lib/utils/formatPrice"
import { findBookedExperience } from "./experienceCatalog"
import { firstName, type Content } from "./beneficiaryEmail"
import { sendContentEmail } from "./guardianEmail"

// Paiement des personnes en plus d'une réservation confirmée. Les règles
// (montant restant, délai de 48 h, passage à « payé ») vivent dans les
// fonctions SQL extra_payment_* (dépôt raoul, migration 20270122000000),
// partagées avec le webhook Wompi du site et avec Raoul. Ici : le lien de
// paiement, ce que la page affiche, et les e-mails.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Lien sans session (la personne en plus peut payer elle-même) : même principe
// que companionLink.ts, un jeton HMAC qui n'ouvre QUE le paiement d'UNE réservation.
function sign(bookingId: string): string | null {
  const secret = process.env.CRON_SECRET
  if (!secret) return null
  return createHmac("sha256", `extra-payment-link:${secret}`).update(bookingId).digest("base64url")
}

export function extraPaymentToken(bookingId: string): string | null {
  const sig = sign(bookingId)
  return sig ? `${bookingId}.${sig}` : null
}

export function extraPaymentUrl(bookingId: string): string | null {
  const token = extraPaymentToken(bookingId)
  return token ? `${APP_URL}/pago-extra/${token}` : null
}

export function verifyExtraPaymentToken(token: string): string | null {
  if (!token || token.length > 120) return null
  const dot = token.indexOf(".")
  if (dot < 0) return null
  const bookingId = token.slice(0, dot)
  if (!UUID.test(bookingId)) return null
  return safeEqualSecret(token.slice(dot + 1), sign(bookingId)) ? bookingId : null
}

export type ExtraPaymentRequest = {
  id: string
  booking_id: string
  people: number
  amount: number
  status: "pending" | "reported" | "paid" | "cancelled"
  due_at: string
  rejected_at: string | null
}

export function paymentReference(requestId: string): string {
  return `EX-${requestId.slice(0, 6).toUpperCase()}`
}

/** Demande ouverte, créée si besoin. null : rien à payer. Lève en cas d'erreur de base. */
export async function syncExtraPayment(supabase: SupabaseClient, bookingId: string, refresh = false): Promise<ExtraPaymentRequest | null> {
  const { data, error } = await supabase.rpc("extra_payment_sync", { p_booking: bookingId, p_refresh: refresh })
  if (error) throw new Error(`extra_payment_sync: ${error.message}`)
  // Une fonction SQL qui renvoie une ligne vide arrive comme un objet plein de null.
  const row = (Array.isArray(data) ? data[0] : data) as ExtraPaymentRequest | null
  return row?.id ? row : null
}

type BookingRow = {
  id: string
  activation_code_id: string
  experience_code: string
  requested_date: string | null
  status: string
}

async function loadContext(supabase: SupabaseClient, bookingId: string) {
  const { data: booking, error } = await supabase
    .from("bookings")
    .select("id, activation_code_id, experience_code, requested_date, status")
    .eq("id", bookingId)
    .maybeSingle<BookingRow>()
  if (error) throw new Error(`booking: ${error.message}`)
  if (!booking) return null

  const [{ data: code }, experience] = await Promise.all([
    supabase
      .from("activation_codes")
      .select("beneficiary_name, beneficiary_email")
      .eq("id", booking.activation_code_id)
      .maybeSingle<{ beneficiary_name: string | null; beneficiary_email: string | null }>(),
    findBookedExperience(booking.experience_code).catch(() => null),
  ])
  return {
    booking,
    experience,
    title: experience?.title ?? booking.experience_code,
    name: firstName(code?.beneficiary_name ?? ""),
    email: code?.beneficiary_email ?? "",
  }
}

export type ExtraPaymentView = {
  state: "pending" | "reported" | "paid" | "closed"
  experienceTitle: string
  date: string | null
  name: string
  people: number
  amount: number
  reference: string | null
  dueAt: string | null
  rejected: boolean
}

export async function loadExtraPaymentView(
  supabase: SupabaseClient,
  bookingId: string,
): Promise<{ view: ExtraPaymentView; request: ExtraPaymentRequest | null } | null> {
  const ctx = await loadContext(supabase, bookingId)
  if (!ctx) return null
  const base = { experienceTitle: ctx.title, date: ctx.booking.requested_date, name: ctx.name }
  const closed: ExtraPaymentView = { ...base, state: "closed", people: 0, amount: 0, reference: null, dueAt: null, rejected: false }

  const request = ctx.booking.status === "confirmed" ? await syncExtraPayment(supabase, bookingId) : null
  if (request) {
    return {
      request,
      view: {
        ...base,
        state: request.status === "reported" ? "reported" : "pending",
        people: request.people,
        amount: request.amount,
        reference: paymentReference(request.id),
        dueAt: request.due_at,
        rejected: !!request.rejected_at,
      },
    }
  }

  const { data: paid, error } = await supabase
    .from("booking_extra_payments")
    .select("people, amount")
    .eq("booking_id", bookingId)
    .eq("status", "paid")
    .returns<{ people: number; amount: number }[]>()
  if (error) throw new Error(`booking_extra_payments: ${error.message}`)
  if (!paid?.length) return { view: closed, request: null }
  return {
    request: null,
    view: {
      ...closed,
      state: "paid",
      people: paid.reduce((n, p) => n + p.people, 0),
      amount: paid.reduce((n, p) => n + p.amount, 0),
    },
  }
}

// ---------------------------------------------------------------- e-mails

export type ExtraPaymentEmailKind = "request" | "reminder" | "rejected" | "paid"

const persons = (n: number) => `${n} persona${n > 1 ? "s" : ""} extra`

export function buildExtraPaymentContent(
  kind: ExtraPaymentEmailKind,
  p: { title: string; date: string | null; people: number; amount: number; dueAt: string | null; url: string },
): Content {
  const amount = `$${formatPrice(p.amount)}`
  const rows: [string, string][] = [
    ["Experiencia", p.title],
    ...(p.date ? ([["Fecha", formatDateEs(p.date)]] as [string, string][]) : []),
    ["Personas extra", String(p.people)],
    ["Valor", amount],
    ...(kind !== "paid" && p.dueAt ? ([["Paga antes de", formatDeadline(p.dueAt)]] as [string, string][]) : []),
  ]

  if (kind === "paid") {
    return {
      subject: `Recibimos tu pago — ${p.title}`,
      title: "¡Pago recibido!",
      paragraphs: [`Confirmamos el pago de ${amount} por ${persons(p.people)}. Todo listo: solo preséntense en la fecha confirmada.`],
      rows,
      cta: null,
    }
  }

  const text = {
    request: {
      subject: `Completa el pago de tu reserva — ${p.title}`,
      title: "Falta el pago de las personas extra",
      paragraph: `Tu reserva incluye ${persons(p.people)}. Completa el pago de ${amount} para asegurar el cupo.`,
    },
    reminder: {
      subject: `Recordatorio: falta el pago de ${persons(p.people)}`,
      title: "Aún falta un pago",
      paragraph: `Tu reserva está confirmada, pero todavía no recibimos el pago de ${amount} por ${persons(p.people)}.`,
    },
    rejected: {
      subject: `No encontramos tu transferencia — ${p.title}`,
      title: "No encontramos tu transferencia",
      paragraph: `Nos avisaste que pagaste ${amount} por ${persons(p.people)}, pero el dinero no aparece en nuestra cuenta. Revisa en tu banco si salió. Si ya pagaste, responde este correo con el comprobante.`,
    },
  }[kind]

  return {
    subject: text.subject,
    title: text.title,
    paragraphs: [text.paragraph, "Puedes pagar por QR o Bre-B, o con tarjeta, Nequi o PSE. También puedes reenviar el enlace a quien va a pagar."],
    rows,
    cta: { label: "Completar pago", url: p.url },
  }
}

/** E-mail au bénéficiaire. `paid` : montant et personnes de la demande qui vient d'être réglée. */
export async function sendExtraPaymentEmail(
  supabase: SupabaseClient,
  kind: ExtraPaymentEmailKind,
  request: ExtraPaymentRequest,
  nonce: string,
): Promise<boolean> {
  try {
    const url = extraPaymentUrl(request.booking_id)
    const ctx = await loadContext(supabase, request.booking_id)
    if (!url || !ctx || ctx.booking.status !== "confirmed") return false
    return await sendContentEmail({
      to: ctx.email,
      greeting: ctx.name ? `Hola ${ctx.name},` : "Hola,",
      content: buildExtraPaymentContent(kind, {
        title: ctx.title,
        date: ctx.booking.requested_date,
        people: request.people,
        amount: request.amount,
        dueAt: request.due_at,
        url,
      }),
      idempotencyKey: `extra-payment-${kind}-${request.id}-${nonce}`,
      logLabel: "EXTRA PAYMENT EMAIL",
    })
  } catch (error) {
    console.error("EXTRA PAYMENT EMAIL ERROR:", error)
    return false
  }
}

// Rappel unique, à 9 h (cron quotidien) : avec un délai de 48 h, ce passage
// tombe toujours au moins une fois avant l'échéance. Pas dans les 6 premières
// heures, pour ne pas doubler l'e-mail de confirmation.
export async function sendExtraPaymentReminders(supabase: SupabaseClient, now = new Date()): Promise<number> {
  const { data, error } = await supabase
    .from("booking_extra_payments")
    .select("id, booking_id, people, amount, status, due_at, rejected_at, bookings!inner(status)")
    .eq("status", "pending")
    .eq("bookings.status", "confirmed")
    .is("reminder_sent_at", null)
    .gt("due_at", now.toISOString())
    .lt("created_at", new Date(now.getTime() - 6 * 3_600_000).toISOString())
    .limit(100)
    .returns<ExtraPaymentRequest[]>()
  if (error) {
    console.error("EXTRA PAYMENT REMINDER QUERY ERROR:", error)
    return 0
  }
  let sent = 0
  for (const request of data ?? []) {
    if (!(await sendExtraPaymentEmail(supabase, "reminder", request, request.due_at))) continue
    sent++
    await supabase.from("booking_extra_payments").update({ reminder_sent_at: now.toISOString() }).eq("id", request.id)
  }
  return sent
}

// ---------------------------------------------------------------- actions de l'équipe (Raoul)

export type TeamAction = "link" | "confirm" | "reject" | "extend" | "remind" | "set_people"
export type TeamResult = { ok: boolean; error?: string; email?: "sent" | "failed" | null; url?: string | null; amount?: number; people?: number; dueAt?: string }

async function openRequest(supabase: SupabaseClient, bookingId: string): Promise<ExtraPaymentRequest | null> {
  const { data, error } = await supabase
    .from("booking_extra_payments")
    .select("id, booking_id, people, amount, status, due_at, rejected_at")
    .eq("booking_id", bookingId)
    .in("status", ["pending", "reported"])
    .maybeSingle<ExtraPaymentRequest>()
  if (error) throw new Error(`booking_extra_payments: ${error.message}`)
  return data
}

export async function runTeamAction(supabase: SupabaseClient, bookingId: string, action: TeamAction, people?: number): Promise<TeamResult> {
  const mail = async (kind: ExtraPaymentEmailKind, r: ExtraPaymentRequest) =>
    (await sendExtraPaymentEmail(supabase, kind, r, String(Date.now()))) ? ("sent" as const) : ("failed" as const)
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const { data, error } = await supabase.rpc(fn, args)
    if (error) throw new Error(`${fn}: ${error.message}`)
    return data as unknown
  }

  if (action === "set_people") {
    if (typeof people !== "number" || !Number.isInteger(people) || people < 0 || people > 20) return { ok: false, error: "nombre_invalide" }
    const ctx = await loadContext(supabase, bookingId)
    if (!ctx) return { ok: false, error: "reserva_introuvable" }
    const before = await openRequest(supabase, bookingId)
    // Le prix déjà fixé sur la réservation est gardé par la fonction SQL.
    const unit = ctx.experience ? getExtraPersonPrice(ctx.experience) : null
    const result = await rpc("extra_payment_set_people", { p_booking: bookingId, p_people: people, p_unit: unit })
    if (result !== "ok") {
      const errors: Record<string, string> = { not_found: "reserva_introuvable", closed: "etat_change", reported: "virement_a_verifier", paid: "deja_paye", price_missing: "prix_inconnu" }
      return { ok: false, error: errors[String(result)] ?? "echec" }
    }
    // Avant confirmation, rien n'est dû : l'e-mail de confirmation portera la demande.
    const after = await openRequest(supabase, bookingId)
    if (!after || after.id === before?.id) return { ok: true, email: null }
    return { ok: true, email: await mail("request", after), amount: after.amount, people: after.people, dueAt: after.due_at }
  }

  const request = action === "link" ? await syncExtraPayment(supabase, bookingId) : await openRequest(supabase, bookingId)
  if (!request) return { ok: false, error: "rien_a_payer" }

  if (action === "link") {
    return { ok: true, url: extraPaymentUrl(bookingId), amount: request.amount, people: request.people, dueAt: request.due_at }
  }
  if (action === "confirm") {
    const result = await rpc("extra_payment_settle", { p_id: request.id, p_method: "bre_b" })
    if (result !== "ok") return { ok: false, error: result === "already" ? "deja_paye" : "etat_change" }
    return { ok: true, email: await mail("paid", request) }
  }
  if (action === "reject") {
    if ((await rpc("extra_payment_reject", { p_id: request.id })) !== true) return { ok: false, error: "etat_change" }
    return { ok: true, email: await mail("rejected", (await openRequest(supabase, bookingId)) ?? request) }
  }
  if (request.status !== "pending") return { ok: false, error: "virement_a_verifier" }
  if (action === "extend") {
    if ((await rpc("extra_payment_extend", { p_id: request.id })) !== true) return { ok: false, error: "etat_change" }
    return { ok: true, email: await mail("reminder", (await openRequest(supabase, bookingId)) ?? request) }
  }
  return { ok: true, email: await mail("reminder", request) }
}

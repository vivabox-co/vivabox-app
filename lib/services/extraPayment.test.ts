import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { buildContent, renderText, type BookingRow } from "./beneficiaryEmail"
import { buildExtraPaymentContent, extraPaymentToken, extraPaymentUrl, paymentReference, runTeamAction, verifyExtraPaymentToken } from "./extraPayment"
import { makeCompanionToken } from "./companionLink"
import { formatDeadline } from "@/lib/utils/formatDeadline"

const ID = "570adaf3-7134-45f5-8734-d9b13af88e4f"
const OTHER = "570adaf3-7134-45f5-8734-d9b13af88e40"

beforeEach(() => vi.stubEnv("CRON_SECRET", "s3cret"))
afterEach(() => vi.unstubAllEnvs())

describe("lien de paiement", () => {
  it("ouvre seulement la réservation signée", () => {
    const token = extraPaymentToken(ID)!
    expect(verifyExtraPaymentToken(token)).toBe(ID)
    expect(verifyExtraPaymentToken(token.replace(ID, OTHER))).toBeNull()
    expect(verifyExtraPaymentToken(`${ID}.x`)).toBeNull()
    expect(verifyExtraPaymentToken("")).toBeNull()
  })
  it("refuse le jeton d'un autre usage (accompagnant)", () => {
    expect(verifyExtraPaymentToken(makeCompanionToken(ID)!)).toBeNull()
  })
  it("sans secret configuré, aucun lien et tout est refusé", () => {
    const token = extraPaymentToken(ID)!
    vi.stubEnv("CRON_SECRET", "")
    expect(extraPaymentUrl(ID)).toBeNull()
    expect(verifyExtraPaymentToken(token)).toBeNull()
  })
})

describe("e-mails", () => {
  const p = { title: "Polígono", date: "2027-01-02", people: 1, amount: 175000, dueAt: "2026-12-28T21:30:00Z", url: "https://x.co/p" }
  it("annonce le montant, la date limite et le lien", () => {
    const text = renderText("Hola,", buildExtraPaymentContent("reminder", p))
    expect(text).toContain("$175.000")
    expect(text).toContain("https://x.co/p")
    expect(text).toContain("lunes 28 de diciembre")
  })
  it("« pago recibido » n'a plus de bouton de paiement", () => {
    expect(buildExtraPaymentContent("paid", p).cta).toBeNull()
  })
  it("l'e-mail de confirmation mène au paiement, ou annonce un contact si le lien manque", () => {
    const booking = {
      id: ID, activation_code_id: "x", experience_code: "AVE-BOG-005", requested_date: "2027-01-02", requested_dates: null, message: null,
      status: "confirmed", proposed_date: null, proposed_moment: null, proposed_hour: null, extra_people: 1, extra_payment_status: "pending",
    } satisfies BookingRow
    const extras = { address: null, firstName: "Ana" }
    const withLink = buildContent("confirmed", booking, "Polígono", "Club", { ...extras, payment: { url: p.url, amount: p.amount, dueAt: p.dueAt } })
    expect(withLink.cta).toEqual({ label: "Completar pago", url: p.url })
    expect(withLink.paragraphs[1]).toContain("$175.000")
    const without = buildContent("confirmed", booking, "Polígono", "Club", extras)
    expect(without.cta?.label).toBe("Ver detalles")
    expect(without.paragraphs[1]).toContain("te contactaremos")
  })
  it("affiche l'heure de Bogotá", () => {
    expect(formatDeadline("2026-12-29T03:00:00Z")).toContain("28 de diciembre")
  })
})

describe("actions de l'équipe", () => {
  const request = { id: OTHER, booking_id: ID, people: 1, amount: 175000, status: "pending", due_at: "2026-12-28T21:30:00Z", rejected_at: null }
  const db = (open: unknown, rpc: (fn: string) => unknown) => {
    const q: Record<string, unknown> = {}
    for (const m of ["select", "eq", "in"]) q[m] = () => q
    q.maybeSingle = async () => ({ data: open, error: null })
    return { from: () => q, rpc: vi.fn(async (fn: string) => ({ data: rpc(fn), error: null })) } as never
  }
  it("rien à payer : refus clair", async () => {
    expect(await runTeamAction(db(null, () => null), ID, "confirm")).toEqual({ ok: false, error: "rien_a_payer" })
  })
  it("un paiement déjà reçu n'est pas confirmé deux fois", async () => {
    expect(await runTeamAction(db(request, () => "already"), ID, "confirm")).toEqual({ ok: false, error: "deja_paye" })
  })
  it("pas de rappel ni de délai pendant la vérification d'un virement", async () => {
    const reported = { ...request, status: "reported" }
    expect(await runTeamAction(db(reported, () => true), ID, "remind")).toEqual({ ok: false, error: "virement_a_verifier" })
    expect(await runTeamAction(db(reported, () => true), ID, "extend")).toEqual({ ok: false, error: "virement_a_verifier" })
  })
  it("refuse un nombre de personnes absurde", async () => {
    for (const n of [-1, 1.5, 21, undefined]) {
      expect(await runTeamAction(db(request, () => "ok"), ID, "set_people", n)).toEqual({ ok: false, error: "nombre_invalide" })
    }
  })
  it("donne le lien et la référence", async () => {
    const r = await runTeamAction(db(request, () => request), ID, "link")
    expect(r).toMatchObject({ ok: true, url: extraPaymentUrl(ID), amount: 175000 })
    expect(paymentReference(OTHER)).toBe("EX-570ADA")
  })
})

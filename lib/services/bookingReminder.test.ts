import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

type Code = {
  id: string; status: string; is_test: boolean; beneficiary_name: string | null
  beneficiary_email: string | null; created_at: string; activated_at: string
}
const state = vi.hoisted(() => ({
  codes: [] as Code[],
  bookings: [] as { activation_code_id: string; status: string }[],
  failOn: "" as string,
}))
type Mail = { to: string; idempotencyKey: string; content: { subject: string; paragraphs: string[] } }
const sendMock = vi.hoisted(() => vi.fn(async (mail: unknown) => mail !== null))
vi.mock("./guardianEmail", () => ({ sendContentEmail: sendMock }))

const db = {
  from(table: string) {
    const tests: ((r: Record<string, unknown>) => boolean)[] = []
    const time = (v: unknown) => new Date(v as string).getTime()
    const b = {
      select: () => b,
      returns: () => b,
      eq: (c: string, v: unknown) => (tests.push((r) => r[c] === v), b),
      gte: (c: string, v: string) => (tests.push((r) => time(r[c]) >= time(v)), b),
      lt: (c: string, v: string) => (tests.push((r) => time(r[c]) < time(v)), b),
      in: (c: string, v: unknown[]) => (tests.push((r) => v.includes(r[c])), b),
      then(resolve: (v: unknown) => void) {
        if (state.failOn === table) return resolve({ data: null, error: { message: "down" } })
        const rows: Record<string, unknown>[] = table === "bookings" ? state.bookings : state.codes
        resolve({ data: rows.filter((r) => tests.every((t) => t(r))), error: null })
      },
    }
    return b
  },
}

import { expiryDate, sendBookingReminders } from "./bookingReminder"

const NOW = new Date("2026-12-30T14:00:00Z") // 9 h à Bogotá
const run = (now = NOW) => sendBookingReminders(db as never, now)
const mails = () => sendMock.mock.calls.map((c) => c[0] as Mail)
const code = (extra: Partial<Code> = {}): Code => ({
  id: "c1", status: "activated", is_test: false, beneficiary_name: "Ana María",
  beneficiary_email: "ana@example.com", created_at: "2026-12-20T15:00:00Z", activated_at: "2026-12-23T15:00:00Z", ...extra,
})
// Achat le 29 juillet 2026 : validité jusqu'au 29 janvier 2027, 30 jours après NOW.
const expiring = (extra: Partial<Code> = {}) =>
  code({ created_at: "2026-07-29T15:00:00Z", activated_at: "2026-08-10T15:00:00Z", ...extra })

beforeEach(() => {
  vi.stubEnv("BENEFICIARY_REMINDERS", "1")
  state.codes = []
  state.bookings = []
  state.failOn = ""
  sendMock.mockClear()
})
afterEach(() => vi.unstubAllEnvs())

describe("rappels de réservation", () => {
  it("n'envoie rien sans le réglage", async () => {
    vi.stubEnv("BENEFICIARY_REMINDERS", "")
    state.codes = [code(), expiring({ id: "c2" })]
    expect(await run()).toBe(0)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it("écrit 7 jours après l'activation, un seul jour", async () => {
    state.codes = [code()]
    expect(await run(new Date("2026-12-29T14:00:00Z"))).toBe(0)
    expect(await run()).toBe(1)
    expect(await run(new Date("2026-12-31T14:00:00Z"))).toBe(0)
    expect(mails()[0]).toMatchObject({ to: "ana@example.com", idempotencyKey: "reminder-book-c1" })
  })

  it("compte les jours à l'heure de Bogotá", async () => {
    state.codes = [
      code({ id: "soir", activated_at: "2026-12-24T03:00:00Z" }), // le 23 à 22 h
      code({ id: "lendemain", activated_at: "2026-12-24T06:00:00Z" }), // le 24 à 1 h
    ]
    await run()
    expect(mails().map((m) => m.idempotencyKey)).toEqual(["reminder-book-soir"])
  })

  it("écrit 30 jours avant la fin de validité, avec la date", async () => {
    state.codes = [expiring()]
    expect(await run()).toBe(1)
    expect(mails()[0].idempotencyKey).toBe("reminder-expiry-c1")
    expect(mails()[0].content.paragraphs[0]).toContain("29 de enero de 2027")
  })

  it("ne dérange pas quelqu'un qui a réservé, ni un code de test ou sans email", async () => {
    state.codes = [
      code({ id: "a" }), expiring({ id: "b" }), code({ id: "t", is_test: true }),
      code({ id: "u", status: "unused" }), code({ id: "e", beneficiary_email: null }),
    ]
    state.bookings = [
      { activation_code_id: "a", status: "cancelled_seen" },
      { activation_code_id: "b", status: "completed" },
    ]
    expect(await run()).toBe(0)
  })

  it("prévient de la fin de validité même après une annulation", async () => {
    state.codes = [expiring()]
    state.bookings = [{ activation_code_id: "c1", status: "cancelled_seen" }]
    expect(await run()).toBe(1)
  })

  it("n'envoie qu'un email si les deux tombent le même jour", async () => {
    state.codes = [expiring({ activated_at: "2026-12-23T15:00:00Z" })]
    expect(await run()).toBe(1)
    expect(mails()[0].idempotencyKey).toBe("reminder-expiry-c1")
  })

  it.each(["activation_codes", "bookings"])("n'écrit à personne si la lecture de %s échoue", async (table) => {
    state.codes = [code()]
    state.failOn = table
    expect(await run()).toBe(0)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it("prend le dernier jour d'un mois plus court", () => {
    expect(expiryDate("2026-08-31T15:00:00Z")).toBe("2027-02-28")
  })
})

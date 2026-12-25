import { beforeEach, describe, expect, it, vi } from "vitest"

// Cron « ¿Cómo te fue? » avec base simulée : fenêtre de dates, absence
// d'avis, réservation atomique (jamais deux fois), relance unique.

type Booking = {
  id: string
  activation_code_id: string
  experience_code: string
  requested_date: string
  review_email_sent_at: string | null
  review_reminder_sent_at: string | null
}

const state = vi.hoisted(() => ({
  bookings: [] as Booking[],
  reviews: [] as { booking_id: string }[],
  filters: [] as { col: string; op: string; val: unknown }[],
}))

const sendMock = vi.hoisted(() => vi.fn(async (arg: unknown) => arg !== null))
vi.mock("./guardianEmail", () => ({ sendContentEmail: sendMock }))
vi.mock("./experienceCatalog", () => ({
  loadExperiencesForBookings: async () => [{ id: "BIE-1", title: "Spa", image: "/image/inconnue.webp" }],
}))

function makeDb() {
  return {
    from(table: string) {
      const filters: { col: string; op: string; val: unknown }[] = []
      let updatePayload: Record<string, unknown> | null = null
      const matches = (row: Record<string, unknown>) =>
        filters.every((f) => {
          const v = row[f.col] as string | null
          if (f.op === "eq") return v === f.val
          if (f.op === "is") return v === null
          if (f.op === "notnull") return v !== null
          if (f.op === "gte") return v !== null && v >= (f.val as string)
          if (f.op === "lte") return v !== null && v <= (f.val as string)
          if (f.op === "in") return (f.val as string[]).includes(v as string)
          return true
        })
      const b: Record<string, unknown> = {
        select: () => b,
        returns: () => b,
        eq: (col: string, val: unknown) => (filters.push({ col, op: "eq", val }), b),
        gte: (col: string, val: unknown) => (filters.push({ col, op: "gte", val }), b),
        lte: (col: string, val: unknown) => (filters.push({ col, op: "lte", val }), b),
        in: (col: string, val: unknown) => (filters.push({ col, op: "in", val }), b),
        is: (col: string) => (filters.push({ col, op: "is", val: null }), b),
        not: (col: string) => (filters.push({ col, op: "notnull", val: null }), b),
        update: (p: Record<string, unknown>) => ((updatePayload = p), b),
        then(resolve: (v: unknown) => void) {
          if (table === "bookings" && updatePayload) {
            const rows = state.bookings.filter((r) => matches(r as unknown as Record<string, unknown>))
            rows.forEach((r) => Object.assign(r, updatePayload))
            return resolve({ data: rows.map((r) => ({ id: r.id })), error: null })
          }
          if (table === "bookings") {
            const rows = state.bookings.filter(
              (r) => (r as unknown as Record<string, unknown>) && matches({ ...r, status: "completed" })
            )
            return resolve({ data: rows, error: null })
          }
          if (table === "booking_reviews") return resolve({ data: state.reviews.filter((r) => matches(r)), error: null })
          if (table === "activation_codes")
            return resolve({
              data: [{ id: "c1", beneficiary_name: "Ana María", beneficiary_email: "ana@example.com" }],
              error: null,
            })
          return resolve({ data: [], error: null })
        },
      }
      return b
    },
  }
}

import { sendReviewRequestNow, sendReviewRequests, shiftDate } from "./reviewRequest"

const NOW = new Date("2026-12-10T14:00:00Z") // 9 h à Bogotá, le 10
const mk = (id: string, date: string, extra: Partial<Booking> = {}): Booking => ({
  id,
  activation_code_id: "c1",
  experience_code: "BIE-1",
  requested_date: date,
  review_email_sent_at: null,
  review_reminder_sent_at: null,
  ...extra,
})

beforeEach(() => {
  process.env.REVIEW_LINK_SECRET = "test-secret"
  state.bookings = []
  state.reviews = []
  sendMock.mockClear()
  sendMock.mockResolvedValue(true)
})

describe("sendReviewRequests", () => {
  it("shiftDate décale une date ISO", () => {
    expect(shiftDate("2026-12-01", -1)).toBe("2026-11-30")
  })

  it("envoie le lendemain de l'expérience, et pas avant ni trop tard", async () => {
    state.bookings = [
      mk("11111111-1111-4111-8111-111111111111", "2026-12-09"), // hier → oui
      mk("22222222-2222-4222-8222-222222222222", "2026-12-10"), // aujourd'hui → non
      mk("33333333-3333-4333-8333-333333333333", "2026-12-01"), // trop ancien → non
    ]
    const res = await sendReviewRequests(makeDb() as never, NOW)
    expect(res).toEqual({ sent: 1, reminders: 0 })
    expect(sendMock).toHaveBeenCalledTimes(1)
    const arg = sendMock.mock.calls[0][0] as { idempotencyKey: string; content: { cta: { url: string } } }
    expect(arg.idempotencyKey).toBe("opinion-11111111-1111-4111-8111-111111111111")
    expect(arg.content.cta.url).toContain("/opinion/11111111-1111-4111-8111-111111111111.")
    expect(state.bookings[0].review_email_sent_at).toBe(NOW.toISOString())
  })

  it("n'envoie jamais deux fois (second passage du cron)", async () => {
    state.bookings = [mk("11111111-1111-4111-8111-111111111111", "2026-12-09")]
    await sendReviewRequests(makeDb() as never, NOW)
    await sendReviewRequests(makeDb() as never, new Date(NOW.getTime() + 60_000))
    expect(sendMock).toHaveBeenCalledTimes(1)
  })

  it("n'écrit pas à quelqu'un qui a déjà laissé un avis", async () => {
    state.bookings = [mk("11111111-1111-4111-8111-111111111111", "2026-12-09")]
    state.reviews = [{ booking_id: "11111111-1111-4111-8111-111111111111" }]
    expect(await sendReviewRequests(makeDb() as never, NOW)).toEqual({ sent: 0, reminders: 0 })
    expect(sendMock).not.toHaveBeenCalled()
  })

  it("relance une seule fois, 2 jours après, si toujours pas d'avis", async () => {
    const id = "11111111-1111-4111-8111-111111111111"
    state.bookings = [mk(id, "2026-12-08", { review_email_sent_at: "2026-12-08T14:00:05Z" })]
    // 1 jour après : trop tôt
    expect(await sendReviewRequests(makeDb() as never, new Date("2026-12-09T14:00:00Z"))).toEqual({ sent: 0, reminders: 0 })
    // 2 jours après (cron un peu plus tôt que l'envoi initial) : relance
    const later = new Date("2026-12-10T14:00:00Z")
    expect(await sendReviewRequests(makeDb() as never, later)).toEqual({ sent: 0, reminders: 1 })
    expect((sendMock.mock.calls[0][0] as { idempotencyKey: string }).idempotencyKey).toBe(`opinion-reminder-${id}`)
    // Pas de seconde relance
    expect(await sendReviewRequests(makeDb() as never, new Date("2026-12-11T14:00:00Z"))).toEqual({ sent: 0, reminders: 0 })
    expect(sendMock).toHaveBeenCalledTimes(1)
  })

  it("libère la réservation si l'envoi échoue (nouvel essai au prochain passage)", async () => {
    state.bookings = [mk("11111111-1111-4111-8111-111111111111", "2026-12-09")]
    sendMock.mockResolvedValueOnce(false)
    expect(await sendReviewRequests(makeDb() as never, NOW)).toEqual({ sent: 0, reminders: 0 })
    expect(state.bookings[0].review_email_sent_at).toBeNull()
    expect(await sendReviewRequests(makeDb() as never, NOW)).toEqual({ sent: 1, reminders: 0 })
  })

  it("n'envoie rien sans secret de signature", async () => {
    delete process.env.REVIEW_LINK_SECRET
    delete process.env.CRON_SECRET
    state.bookings = [mk("11111111-1111-4111-8111-111111111111", "2026-12-09")]
    expect(await sendReviewRequests(makeDb() as never, NOW)).toEqual({ sent: 0, reminders: 0 })
    expect(sendMock).not.toHaveBeenCalled()
  })
})

describe("sendReviewRequestNow", () => {
  const id = "11111111-1111-4111-8111-111111111111"

  it("envoie tout de suite, même si la date n'est pas encore passée, puis le cron ne renvoie rien", async () => {
    state.bookings = [mk(id, "2026-12-16")]
    expect(await sendReviewRequestNow(makeDb() as never, id, NOW)).toBe("sent")
    expect(await sendReviewRequestNow(makeDb() as never, id, NOW)).toBe("already")
    await sendReviewRequests(makeDb() as never, new Date("2026-12-17T14:00:00Z"))
    const requests = sendMock.mock.calls.filter((c) => (c[0] as { idempotencyKey: string }).idempotencyKey === `opinion-${id}`)
    expect(requests).toHaveLength(1)
  })

  it("pas de relance avant le jour de l'expérience", async () => {
    state.bookings = [mk(id, "2026-12-16")]
    await sendReviewRequestNow(makeDb() as never, id, NOW)
    expect(await sendReviewRequests(makeDb() as never, new Date("2026-12-13T14:00:00Z"))).toEqual({ sent: 0, reminders: 0 })
  })

  it("n'écrit pas pour une expérience ancienne", async () => {
    state.bookings = [mk(id, "2026-11-15")]
    expect(await sendReviewRequestNow(makeDb() as never, id, NOW)).toBe("failed")
    expect(sendMock).not.toHaveBeenCalled()
  })

  it("n'écrit pas si un avis existe déjà", async () => {
    state.bookings = [mk(id, "2026-12-09")]
    state.reviews = [{ booking_id: id }]
    expect(await sendReviewRequestNow(makeDb() as never, id, NOW)).toBe("already")
    expect(sendMock).not.toHaveBeenCalled()
  })

  it("signale l'échec et libère la ligne pour un nouvel essai", async () => {
    state.bookings = [mk(id, "2026-12-09")]
    sendMock.mockResolvedValueOnce(false)
    expect(await sendReviewRequestNow(makeDb() as never, id, NOW)).toBe("failed")
    expect(state.bookings[0].review_email_sent_at).toBeNull()
  })
})

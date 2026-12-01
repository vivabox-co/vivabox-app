import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

// Test de la route /api/booking/[bookingId]/review avec une base simulée :
// session, propriétaire de la réservation, statut, création de l'avis par la
// note, compléments par étapes, doublons et alertes internes.

type Call = { table: string; op: "insert" | "update"; payload: Record<string, unknown> }

const state = vi.hoisted(() => ({
  session: null as null | { activation_code_id: string; expires_at: string; revoked_at: string | null },
  booking: null as null | { id: string; activation_code_id: string; status: string; experience_code: string },
  existing: null as null | { rating: number; wants_contact: boolean },
  insertError: null as null | { code: string },
  calls: [] as Call[],
}))

const alertMock = vi.hoisted(() => vi.fn(async (...args: [Record<string, unknown>]) => args.length > 0))

vi.mock("@/lib/services/reviewAlertEmail", () => ({ sendReviewAlertEmail: alertMock }))

vi.mock("@/lib/services/supabase", () => ({
  getSupabase: () => ({
    from(table: string) {
      let op: "select" | "insert" | "update" = "select"
      let payload: Record<string, unknown> = {}
      const b = {
        select: () => b,
        eq: () => b,
        insert(p: Record<string, unknown>) {
          op = "insert"
          payload = p
          state.calls.push({ table, op: "insert", payload: p })
          return b
        },
        update(p: Record<string, unknown>) {
          op = "update"
          payload = p
          state.calls.push({ table, op: "update", payload: p })
          return b
        },
        async maybeSingle() {
          if (table === "activation_sessions") return { data: state.session, error: null }
          if (table === "bookings") return { data: state.booking, error: null }
          if (table === "booking_reviews") return { data: state.existing, error: null }
          return { data: null, error: null }
        },
        async single() {
          if (op === "insert" && state.insertError) return { data: null, error: state.insertError }
          return {
            data: {
              rating: (payload.rating as number) ?? state.existing?.rating ?? 0,
              comment: (payload.comment as string | null) ?? null,
              reasons: (payload.reasons as string[]) ?? [],
              vivabox_ease: (payload.vivabox_ease as string | null) ?? null,
              wants_contact: (payload.wants_contact as boolean) ?? false,
              created_at: "2026-12-01T00:00:00Z",
            },
            error: null,
          }
        },
      }
      return b
    },
  }),
}))

import { POST } from "@/app/api/booking/[bookingId]/review/route"

function post(body: unknown, withCookie = true) {
  return POST(
    new NextRequest("http://localhost/api/booking/b1/review", {
      method: "POST",
      headers: { "content-type": "application/json", ...(withCookie ? { cookie: "vb_session=tok" } : {}) },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ bookingId: "b1" }) }
  )
}

beforeEach(() => {
  state.session = { activation_code_id: "c1", expires_at: "2999-01-01T00:00:00Z", revoked_at: null }
  state.booking = { id: "b1", activation_code_id: "c1", status: "completed", experience_code: "BIE-1" }
  state.existing = null
  state.insertError = null
  state.calls = []
  alertMock.mockClear()
})

describe("POST /api/booking/[bookingId]/review", () => {
  it("refuse sans session", async () => {
    const res = await post({ rating: 5 }, false)
    expect(res.status).toBe(401)
    expect(state.calls).toHaveLength(0)
  })

  it("refuse une session expirée ou révoquée", async () => {
    state.session = { activation_code_id: "c1", expires_at: "2000-01-01T00:00:00Z", revoked_at: null }
    expect((await (await post({ rating: 5 })).json()).error).toBe("INVALID_SESSION")
    state.session = { activation_code_id: "c1", expires_at: "2999-01-01T00:00:00Z", revoked_at: "2026-01-01T00:00:00Z" }
    expect((await (await post({ rating: 5 })).json()).error).toBe("INVALID_SESSION")
  })

  it("refuse la réservation d'un autre bénéficiaire", async () => {
    state.booking = { id: "b1", activation_code_id: "AUTRE", status: "completed", experience_code: "BIE-1" }
    expect((await (await post({ rating: 5 })).json()).error).toBe("BOOKING_NOT_FOUND")
    expect(state.calls).toHaveLength(0)
  })

  it("refuse tant que l'expérience n'est pas terminée", async () => {
    state.booking = { id: "b1", activation_code_id: "c1", status: "confirmed", experience_code: "BIE-1" }
    expect((await (await post({ rating: 5 })).json()).error).toBe("INVALID_STATUS")
    expect(state.calls).toHaveLength(0)
  })

  it("refuse un corps invalide", async () => {
    const res = await post({ rating: 9 })
    expect(res.status).toBe(400)
    expect(state.calls).toHaveLength(0)
  })

  it("crée l'avis avec la note et rien d'autre à l'étape 1, sans alerte à 5", async () => {
    const json = await (await post({ rating: 5 })).json()
    expect(json.success).toBe(true)
    expect(state.calls).toEqual([
      {
        table: "booking_reviews",
        op: "insert",
        payload: {
          booking_id: "b1",
          activation_code_id: "c1",
          rating: 5,
          comment: null,
          reasons: [],
          vivabox_ease: null,
          wants_contact: false,
        },
      },
    ])
    expect(alertMock).not.toHaveBeenCalled()
  })

  it("alerte l'équipe pour une note de 1 ou 2", async () => {
    await post({ rating: 2 })
    expect(alertMock).toHaveBeenCalledTimes(1)
    expect(alertMock.mock.calls[0][0]).toMatchObject({ reason: "low_rating", rating: 2, bookingId: "b1" })
  })

  it("exige une note pour créer l'avis", async () => {
    const res = await post({ reasons: ["lugar"] })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe("RATING_REQUIRED")
    expect(state.calls).toHaveLength(0)
  })

  it("complète l'avis existant sans toucher à la note", async () => {
    state.existing = { rating: 4, wants_contact: false }
    const json = await (await post({ reasons: ["lugar", "atencion"], vivaboxEase: "easy", comment: "Genial" })).json()
    expect(json.success).toBe(true)
    expect(state.calls).toHaveLength(1)
    expect(state.calls[0].op).toBe("update")
    expect(state.calls[0].payload).toMatchObject({
      reasons: ["lugar", "atencion"],
      vivabox_ease: "easy",
      comment: "Genial",
    })
    expect(state.calls[0].payload).not.toHaveProperty("rating")
    expect(alertMock).not.toHaveBeenCalled()
  })

  it("refuse de réécrire la note d'un avis existant", async () => {
    state.existing = { rating: 4, wants_contact: false }
    const json = await (await post({ rating: 1 })).json()
    expect(json.error).toBe("ALREADY_REVIEWED")
    expect(state.calls).toHaveLength(0)
  })

  it("répond ALREADY_REVIEWED si deux créations se croisent", async () => {
    state.insertError = { code: "23505" }
    expect((await (await post({ rating: 5 })).json()).error).toBe("ALREADY_REVIEWED")
  })

  it("alerte une seule fois quand « me escriban » est coché plus tard", async () => {
    state.existing = { rating: 2, wants_contact: false }
    await post({ wantsContact: true })
    expect(alertMock).toHaveBeenCalledTimes(1)
    expect(alertMock.mock.calls[0][0]).toMatchObject({ reason: "wants_contact", rating: 2 })

    alertMock.mockClear()
    state.existing = { rating: 2, wants_contact: true }
    await post({ wantsContact: true })
    expect(alertMock).not.toHaveBeenCalled()
  })
})

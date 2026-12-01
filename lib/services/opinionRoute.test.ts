import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { signReviewToken } from "@/lib/utils/reviewToken"

// Route publique /api/opinion/[token] avec base simulée : jeton, expiration,
// statut, écriture par la logique partagée, et isolation entre réservations.

const ID = "6f1c2f0e-0c5b-4a43-9a43-0b6d2a8f1e11"

type Call = { table: string; op: "insert" | "update"; payload: Record<string, unknown> }
const state = vi.hoisted(() => ({
  booking: null as null | Record<string, unknown>,
  existing: null as null | { rating: number; wants_contact: boolean },
  calls: [] as Call[],
  bookingQueriedId: null as string | null,
}))

vi.mock("@/lib/services/reviewAlertEmail", () => ({ sendReviewAlertEmail: vi.fn(async () => true) }))
vi.mock("@/lib/services/experienceCatalog", () => ({
  loadPublishedExperiences: async () => [{ id: "BIE-1", title: "Spa" }],
}))
vi.mock("@/lib/utils/rateLimit", () => ({
  checkRateLimit: async () => true,
  getClientIp: () => "1.1.1.1",
}))
vi.mock("@/lib/services/supabase", () => ({
  getSupabase: () => ({
    from(table: string) {
      let payload: Record<string, unknown> = {}
      const b = {
        select: () => b,
        eq(col: string, val: string) {
          if (table === "bookings" && col === "id") state.bookingQueriedId = val
          return b
        },
        insert(p: Record<string, unknown>) {
          payload = p
          state.calls.push({ table, op: "insert", payload: p })
          return b
        },
        update(p: Record<string, unknown>) {
          payload = p
          state.calls.push({ table, op: "update", payload: p })
          return b
        },
        async maybeSingle() {
          if (table === "bookings") return { data: state.booking, error: null }
          if (table === "booking_reviews") return { data: state.existing, error: null }
          if (table === "activation_codes") return { data: { beneficiary_name: "Ana María" }, error: null }
          return { data: null, error: null }
        },
        async single() {
          return { data: { rating: payload.rating ?? 0 }, error: null }
        },
      }
      return b
    },
  }),
}))

import { GET, POST } from "@/app/api/opinion/[token]/route"

const req = (method: string, body?: unknown) =>
  new NextRequest("http://localhost/api/opinion/x", {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
const ctx = (token: string) => ({ params: Promise.resolve({ token }) })
const validToken = () => signReviewToken(ID, "test-secret")!

const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" })

beforeEach(() => {
  process.env.REVIEW_LINK_SECRET = "test-secret"
  state.booking = {
    id: ID,
    activation_code_id: "c1",
    status: "completed",
    experience_code: "BIE-1",
    requested_date: today,
  }
  state.existing = null
  state.calls = []
  state.bookingQueriedId = null
})

describe("/api/opinion/[token]", () => {
  it("refuse un jeton invalide sans toucher à la base", async () => {
    const res = await POST(req("POST", { rating: 5 }), ctx("n-importe-quoi"))
    expect(res.status).toBe(404)
    expect(state.calls).toHaveLength(0)
    expect(state.bookingQueriedId).toBeNull()
  })

  it("refuse un jeton signé avec un autre secret", async () => {
    const res = await GET(req("GET"), ctx(signReviewToken(ID, "autre-secret")!))
    expect(res.status).toBe(404)
  })

  it("lit le contexte avec un jeton valide, sans rien révéler d'autre", async () => {
    const json = await (await GET(req("GET"), ctx(validToken()))).json()
    expect(json).toEqual({ success: true, data: { experienceTitle: "Spa", firstName: "Ana", reviewed: false } })
    expect(state.bookingQueriedId).toBe(ID)
  })

  it("indique qu'un avis existe déjà", async () => {
    state.existing = { rating: 5, wants_contact: false }
    const json = await (await GET(req("GET"), ctx(validToken()))).json()
    expect(json.data.reviewed).toBe(true)
  })

  it("refuse un lien expiré (45 jours après l'expérience)", async () => {
    state.booking!.requested_date = "2020-01-01"
    expect((await GET(req("GET"), ctx(validToken()))).status).toBe(410)
    expect((await POST(req("POST", { rating: 5 }), ctx(validToken()))).status).toBe(410)
    expect(state.calls).toHaveLength(0)
  })

  it("répond NOT_READY tant que l'expérience n'est pas terminée", async () => {
    state.booking!.status = "confirmed"
    expect((await GET(req("GET"), ctx(validToken()))).status).toBe(409)
  })

  it("enregistre l'avis via la logique partagée (la note crée la ligne)", async () => {
    const json = await (await POST(req("POST", { rating: 5 }), ctx(validToken()))).json()
    expect(json.success).toBe(true)
    expect(state.calls).toHaveLength(1)
    expect(state.calls[0]).toMatchObject({ table: "booking_reviews", op: "insert" })
    expect(state.calls[0].payload).toMatchObject({ booking_id: ID, activation_code_id: "c1", rating: 5 })
  })

  it("ne réécrit pas la note d'un avis existant", async () => {
    state.existing = { rating: 4, wants_contact: false }
    const json = await (await POST(req("POST", { rating: 1 }), ctx(validToken()))).json()
    expect(json.error).toBe("ALREADY_REVIEWED")
    expect(state.calls).toHaveLength(0)
  })

  it("refuse l'écriture si la réservation n'est pas terminée", async () => {
    state.booking!.status = "confirmed"
    const json = await (await POST(req("POST", { rating: 5 }), ctx(validToken()))).json()
    expect(json.error).toBe("INVALID_STATUS")
    expect(state.calls).toHaveLength(0)
  })
})

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

// POST /api/booking/[bookingId]/respond-alternative : la confirmation part quand
// la date proposée est acceptée, et seulement dans ce cas.

const state = vi.hoisted(() => ({
  status: "alternative_proposed",
  updateError: null as null | { message: string },
  updates: [] as Record<string, unknown>[],
}))
const emailMock = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => true))
const pending = vi.hoisted(() => [] as (() => Promise<void>)[])

vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => Promise<void>) => void pending.push(task),
}))
vi.mock("@/lib/services/beneficiaryEmail", () => ({ sendBeneficiaryBookingEmail: emailMock }))
vi.mock("@/lib/services/errorAlert", () => ({ reportServerError: vi.fn() }))
vi.mock("@/lib/services/supabase", () => ({
  getSupabase: () => ({
    from(table: string) {
      let update: Record<string, unknown> | null = null
      const b = {
        select: () => b,
        eq: () => b,
        update(p: Record<string, unknown>) {
          update = p
          state.updates.push(p)
          return b
        },
        async maybeSingle() {
          if (update) return { data: state.updateError ? null : { id: "b1", ...update }, error: state.updateError }
          if (table === "activation_sessions") {
            return { data: { activation_code_id: "c1", expires_at: "2999-01-01T00:00:00Z", revoked_at: null }, error: null }
          }
          return {
            data: {
              id: "b1", activation_code_id: "c1", status: state.status, message: "Horario: 11:00 · Personas: 2",
              proposed_date: "2027-01-23", proposed_moment: "tarde", proposed_hour: "15:00",
            },
            error: null,
          }
        },
      }
      return b
    },
  }),
}))

import { POST } from "@/app/api/booking/[bookingId]/respond-alternative/route"

async function respond(action: string) {
  const req = new NextRequest("http://localhost/api/booking/b1/respond-alternative", {
    method: "POST",
    headers: { authorization: "Bearer t" },
    body: JSON.stringify({ action }),
  })
  const res = await POST(req, { params: Promise.resolve({ bookingId: "b1" }) })
  for (const task of pending) await task()
  return res.json()
}

beforeEach(() => {
  state.status = "alternative_proposed"
  state.updateError = null
  state.updates = []
  pending.length = 0
  emailMock.mockClear()
})

describe("réponse à une date alternative", () => {
  it("accepter confirme la date proposée et envoie la confirmation", async () => {
    expect((await respond("accept")).success).toBe(true)
    expect(state.updates[0]).toMatchObject({ status: "confirmed", requested_date: "2027-01-23" })
    expect(emailMock).toHaveBeenCalledTimes(1)
    expect(emailMock.mock.calls[0].slice(1)).toEqual(["b1", "confirmed"])
  })

  it.each(["keep_searching", "cancel"])("%s n'envoie pas de confirmation", async (action) => {
    expect((await respond(action)).success).toBe(true)
    expect(emailMock).not.toHaveBeenCalled()
  })

  it("n'envoie rien si la réservation n'attend plus de réponse", async () => {
    state.status = "confirmed"
    expect(await respond("accept")).toEqual({ success: false, error: "INVALID_STATUS" })
    expect(emailMock).not.toHaveBeenCalled()
  })

  it("n'envoie rien si l'enregistrement échoue", async () => {
    state.updateError = { message: "down" }
    expect((await respond("accept")).success).toBe(false)
    expect(emailMock).not.toHaveBeenCalled()
  })
})

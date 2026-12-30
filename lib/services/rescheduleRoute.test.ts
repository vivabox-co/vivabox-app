import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

// Route POST /api/booking/[bookingId]/reschedule avec base simulée : ce qui est
// écrit dans bookings.message et dans l'historique selon l'heure envoyée.

const state = vi.hoisted(() => ({
  update: null as null | Record<string, unknown>,
  history: null as null | Record<string, unknown>,
}))

vi.mock("@/lib/services/errorAlert", () => ({ reportServerError: vi.fn() }))
vi.mock("@/lib/services/supabase", () => ({
  getSupabase: () => ({
    from(table: string) {
      const b = {
        select: () => b,
        eq: () => b,
        update(p: Record<string, unknown>) {
          state.update = p
          return b
        },
        async insert(p: Record<string, unknown>) {
          state.history = p
          return { error: null }
        },
        async maybeSingle() {
          if (table === "activation_sessions") {
            return { data: { activation_code_id: "c1", expires_at: "2999-01-01", revoked_at: null }, error: null }
          }
          if (state.update) return { data: state.update, error: null }
          return {
            data: {
              activation_code_id: "c1",
              status: "requested",
              requested_date: "2026-12-18",
              message: "Horario: Vie 18 dic.: 11:00; Sáb 19 dic.: 17:00 · Personas: 2",
            },
            error: null,
          }
        },
      }
      return b
    },
  }),
}))

import { POST } from "@/app/api/booking/[bookingId]/reschedule/route"

const send = async (body: unknown) => {
  const res = await POST(
    new NextRequest("http://localhost/api/booking/b1/reschedule", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer x" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ bookingId: "b1" }) }
  )
  return { status: res.status, json: await res.json() }
}

beforeEach(() => {
  state.update = null
  state.history = null
})

describe("POST /api/booking/[bookingId]/reschedule", () => {
  it("escribe la hora exacta como en la primera solicitud", async () => {
    await send({ date: "2027-01-02", hour: "15:30" })
    // Le point après le mois dépend de la version ICU de Node.
    expect(state.update?.message).toMatch(/^Horario: Sáb 2 ene\.?: 15:30 · Personas: 2$/)
    expect(state.history).toMatchObject({ previous_time_label: "11:00 a. m.", new_time_label: "3:30 p. m." })
  })

  it("acepta una fecha sin hora", async () => {
    await send({ date: "2027-01-02", hour: "" })
    expect(state.update?.message).toBe("Horario: Sin hora preferida (flexible) · Personas: 2")
    expect(state.history?.new_time_label).toBe("Sin hora preferida")
  })

  it("sigue aceptando el momento de una app en caché", async () => {
    await send({ date: "2027-01-02", moment: "afternoon" })
    expect(state.update?.message).toBe("Horario: Tarde · Personas: 2")
  })

  it("rechaza una fecha o una hora mal formadas", async () => {
    for (const body of [{ date: "mañana" }, { date: "2027-01-02", hour: "25:00" }, { date: "2027-01-02", moment: "x" }]) {
      expect((await send(body)).status).toBe(400)
    }
    expect(state.update).toBeNull()
  })
})

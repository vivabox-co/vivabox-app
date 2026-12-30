import { describe, expect, it } from "vitest"
import { buildContent, renderHtml, renderText, type BookingRow } from "./beneficiaryEmail"

// Réservation réelle à l'origine du bug : 3 dates proposées (28, 27, 30 nov.),
// l'équipe a confirmé le samedi 28. L'email disait "viernes, 27".
const KALLY: BookingRow = {
  id: "570adaf3-7134-45f5-8734-d9b13af88e4f",
  activation_code_id: "x",
  experience_code: "BIE-BOG-003",
  requested_date: "2026-11-28",
  requested_dates: ["2026-11-28", "2026-11-27", "2026-11-30"],
  message: "Horario: Sáb 28 nov.: 11:00; Vie 27 nov.: 17:00; Lun 30 nov.: 17:00 · Personas: 1 · WhatsApp: +57",
  status: "confirmed",
  proposed_date: null,
  proposed_moment: null,
  proposed_hour: null,
  extra_people: 0,
  extra_payment_status: "not_required",
}

const row = (content: ReturnType<typeof buildContent>, label: string) => content.rows.find(([l]) => l === label)?.[1]

describe("email d'annulation d'une réservation confirmée", () => {
  const cancelled: BookingRow = { ...KALLY, status: "cancelled" }

  it("dit quelle date est annulée et que le code reste actif", () => {
    const content = buildContent("booking_cancelled", cancelled, "Masaje", "Harmony Spa")
    expect(row(content, "Fecha cancelada")).toBe("sábado, 28 de noviembre de 2026")
    expect(renderText("Hola,", content)).toContain("Tu código sigue activo")
    expect(renderText("Hola,", content)).not.toContain("personas extra")
  })

  it("parle du paiement seulement si des personnes en plus étaient payées", () => {
    const content = buildContent("booking_cancelled", { ...cancelled, extra_people: 1, extra_payment_status: "paid" }, "Masaje", "")
    expect(content.paragraphs.join(" ")).toContain("Ya habías pagado personas extra")
  })
})

describe("email de confirmation", () => {
  it("affiche exactement la date et l'heure confirmées", () => {
    const content = buildContent("confirmed", KALLY, "Masaje relajante sin salir de casa", "Harmony Spa")
    expect(row(content, "Fecha")).toBe("sábado, 28 de noviembre de 2026")
    expect(row(content, "Horario")).toBe("11:00 a. m.")
  })

  it("affiche l'heure de la date confirmée quand c'est une autre option (vendredi 27)", () => {
    const content = buildContent("confirmed", { ...KALLY, requested_date: "2026-11-27" }, "Masaje", "Harmony Spa")
    expect(row(content, "Fecha")).toBe("viernes, 27 de noviembre de 2026")
    expect(row(content, "Horario")).toBe("5:00 p. m.")
  })

  it("affiche l'heure exacte saisie par l'équipe à la confirmation", () => {
    const content = buildContent("confirmed", { ...KALLY, message: "Horario: 12:30 · Personas: 1" }, "Masaje", "Harmony Spa")
    expect(row(content, "Horario")).toBe("12:30 p. m.")
  })

  it("affiche la date et l'heure d'une alternative acceptée", () => {
    const content = buildContent("confirmed", { ...KALLY, requested_date: "2026-12-05", message: "Horario: Tarde (~15:00) · Personas: 1" }, "Masaje", "Harmony Spa")
    expect(row(content, "Fecha")).toBe("sábado, 5 de diciembre de 2026")
    expect(row(content, "Horario")).toContain("3:00 p. m.")
  })

  it("n'affiche aucune ligne Horario si aucune heure n'est définie", () => {
    const content = buildContent("confirmed", { ...KALLY, message: "Personas: 1" }, "Masaje", "Harmony Spa")
    expect(row(content, "Horario")).toBeUndefined()
  })

  it("liste les dates demandées sans décalage dans l'email de réception", () => {
    const content = buildContent("booking_received", { ...KALLY, status: "requested" }, "Masaje", "Harmony Spa")
    expect(content.list).toEqual({
      title: "Fechas propuestas",
      items: ["Sábado 28 de noviembre", "Viernes 27 de noviembre", "Lunes 30 de noviembre"],
    })
    const text = renderText("Hola,", content)
    expect(text).toContain("1. Sábado 28 de noviembre\n2. Viernes 27 de noviembre")
    expect(renderHtml("Hola,", content)).toContain("Lunes 30 de noviembre")
  })
})

import { describe, expect, it } from "vitest"
import { arrivalSections, buildPlace, cleanLines } from "./arrivalInfo"

describe("lieu d'une réservation", () => {
  it("donne les liens de navigation quand l'adresse est précise", () => {
    const place = buildPlace("Salvo Patria", "Carrera 4 Bis #58-60, Bogotá", "Almuerzo")
    expect(place?.mapsUrl).toContain("Salvo%20Patria")
    expect(place?.wazeUrl).toContain("navigate=yes")
  })

  it("n'affiche rien pour une ville seule, une adresse vide ou un service à domicile", () => {
    expect(buildPlace("X", "Bogotá", "Picnic")).toBeNull()
    expect(buildPlace("X", "", "Picnic")).toBeNull()
    expect(buildPlace("Harmony Spa", "Carrera 45a#127-91", "Masaje relajante sin salir de casa")).toBeNull()
  })

  it("sans lieu, pas de consigne d'arrivée ; jamais de référence", () => {
    const sections = arrivalSections({ place: null, firstName: "Ana", includes: ["Cena"] })
    expect(sections.map((s) => s.title)).toEqual(["Qué incluye"])
  })

  it("découpe les listes collées dans une case", () => {
    expect(cleanLines(["✔\r\nEquipo\r\n✔\r\nInstructor · Vuelo"])).toEqual(["Equipo", "Instructor", "Vuelo"])
  })
})

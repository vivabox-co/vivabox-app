import { describe, expect, it } from "vitest"
import { mainDish, menuSummary, otherCourses, parseMenuCatalog, parseMenuChoices, withMenuSummary } from "./menus"

const menus = parseMenuCatalog([
  { id: "veg", label: "Vegetariano", courses: [{ label: "Fuerte", text: "Cebada y hongos" }] },
  { id: "res", label: "Res", courses: [{ label: "Fuerte", text: "Pecho y puré de mute" }] },
])

describe("parseMenuCatalog", () => {
  it("écarte les entrées incomplètes ou en double", () => {
    expect(parseMenuCatalog(null)).toEqual([])
    expect(parseMenuCatalog([{ id: "a" }, { id: "b", label: "B" }, { id: "b", label: "C" }])).toEqual([
      { id: "b", label: "B", courses: [] },
    ])
  })
})

describe("dessin d'un menu", () => {
  const [menu] = parseMenuCatalog([
    { id: "res", label: "Res", icon: "tajada", courses: [{ label: "Fuerte", text: "Pecho" }] },
  ])

  it("garde la clé dans le catalogue et la copie dans le choix", () => {
    expect(menu.icon).toBe("tajada")
    expect(parseMenuChoices([menu], ["res"], 1)).toEqual([{ id: "res", label: "Res", dishes: ["Pecho"], icon: "tajada" }])
  })

  it("sépare le plat principal des autres", () => {
    const full = { ...menu, courses: [{ label: "Entrada", text: "Pan" }, ...menu.courses, { label: "Postre", text: "Leches" }] }
    expect(mainDish(full)).toBe("Pecho")
    expect(otherCourses(full).map((c) => c.text)).toEqual(["Pan", "Leches"])
  })
})

describe("parseMenuChoices", () => {
  it("exige un menu connu par personne", () => {
    expect(parseMenuChoices(menus, ["veg"], 2)).toBeNull()
    expect(parseMenuChoices(menus, ["veg", "otro"], 2)).toBeNull()
    expect(parseMenuChoices(menus, undefined, 2)).toBeNull()
    expect(parseMenuChoices(menus, ["veg", "res"], 2)?.map((c) => c.id)).toEqual(["veg", "res"])
  })
})

describe("message de réservation", () => {
  const choices = parseMenuChoices(menus, ["res", "res", "veg"], 3)!
  const base = "Horario: Sáb 19 dic.: 13:00 · Personas: 3 · WhatsApp: +573000000000"

  it("résume par menu", () => {
    expect(menuSummary(choices)).toBe("Menús: 2× Res, 1× Vegetariano")
  })

  it("ajoute puis remplace le segment sans toucher au reste", () => {
    const once = withMenuSummary(base, choices)
    expect(once).toBe(`${base} · Menús: 2× Res, 1× Vegetariano`)
    expect(withMenuSummary(once, choices.slice(2))).toBe(`${base} · Menús: 1× Vegetariano`)
  })

  it("garde le résumé quand le texte libre est trop long", () => {
    const out = withMenuSummary("x".repeat(600), choices)
    expect(out.length).toBe(500)
    expect(out.endsWith("Menús: 2× Res, 1× Vegetariano")).toBe(true)
  })
})

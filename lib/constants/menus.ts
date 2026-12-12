// Menus à choisir à la réservation (colonne experiences.menus, jsonb — voir
// docs/sql/experience_menus.sql). Source unique : la fiche, le sélecteur et la
// validation serveur lisent tout d'ici. Une expérience sans menus ne change pas.

export type MenuCourse = { label: string; text: string }
// `icon` : clé du dessin de l'ingrédient principal (components/menus/MenuIcon.tsx).
export type MenuOption = { id: string; label: string; courses: MenuCourse[]; icon?: string }

// Choix d'une personne, stocké dans bookings.guest_details.menus. Libellé et
// plats sont copiés : les cartes changent, la réservation garde ce qui a été choisi.
export type StoredMenuChoice = { id: string; label: string; dishes: string[]; icon?: string }

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : ""
}

// Contenu saisi à la main en base : les entrées incomplètes sont écartées
// plutôt que de casser la fiche.
export function parseMenuCatalog(input: unknown): MenuOption[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  return input.flatMap((raw) => {
    const item = (raw ?? {}) as Record<string, unknown>
    const id = str(item.id, 40)
    const label = str(item.label, 60)
    if (!id || !label || seen.has(id)) return []
    seen.add(id)
    const courses = (Array.isArray(item.courses) ? item.courses : []).flatMap((c) => {
      const course = (c ?? {}) as Record<string, unknown>
      const text = str(course.text, 160)
      return text ? [{ label: str(course.label, 30), text }] : []
    })
    const icon = str(item.icon, 30)
    return [{ id, label, courses, ...(icon ? { icon } : {}) }]
  })
}

// Une ligne courte pour identifier un menu : le plat principal s'il existe.
function mainIndex(menu: MenuOption): number {
  return Math.max(0, menu.courses.findIndex((c) => c.label.toLowerCase() === "fuerte"))
}

export function mainDish(menu: MenuOption): string {
  return menu.courses[mainIndex(menu)]?.text ?? ""
}

export function otherCourses(menu: MenuOption): MenuCourse[] {
  const main = mainIndex(menu)
  return menu.courses.filter((_, i) => i !== main)
}

// Exactement un menu connu par personne, sinon null.
export function parseMenuChoices(
  menus: MenuOption[],
  input: unknown,
  totalPeople: number,
): StoredMenuChoice[] | null {
  if (!Array.isArray(input) || input.length !== totalPeople) return null
  const out: StoredMenuChoice[] = []
  for (const id of input) {
    const menu = menus.find((m) => m.id === id)
    if (!menu) return null
    out.push({
      id: menu.id,
      label: menu.label,
      dishes: menu.courses.map((c) => c.text),
      ...(menu.icon ? { icon: menu.icon } : {}),
    })
  }
  return out
}

/* ---------- Segment « Menús: … » de bookings.message ----------
   L'équipe lit le message de la réservation (application opérationnelle) : on y
   écrit un résumé, dans son propre segment séparé par " · " pour ne pas gêner
   la lecture de "Horario:" et "Personas:". */

const MESSAGE_PREFIX = "Menús: "

export function menuSummary(choices: StoredMenuChoice[]): string {
  const counts = new Map<string, number>()
  for (const c of choices) counts.set(c.label, (counts.get(c.label) ?? 0) + 1)
  return MESSAGE_PREFIX + [...counts].map(([label, n]) => `${n}× ${label}`).join(", ")
}

export function withMenuSummary(message: string, choices: StoredMenuChoice[], max = 500): string {
  const summary = menuSummary(choices).slice(0, max)
  const rest = message
    .split(" · ")
    .filter((part) => part && !part.startsWith(MESSAGE_PREFIX))
    .join(" · ")
  if (!rest) return summary
  // Si ça déborde, c'est le texte libre qui est coupé, jamais le résumé.
  return `${rest.slice(0, Math.max(0, max - summary.length - 3))} · ${summary}`
}

// Tant que le lieu n'a pas confirmé.
export const MENU_EDITABLE_STATUSES = ["pending_guardian", "requested", "alternative_proposed"]

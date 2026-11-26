// Données demandées à la réservation selon la catégorie / l'activité.
// Source unique : le formulaire (components/reservar/GuestDetailsForm.tsx) et
// la validation serveur (app/api/booking/route.ts) lisent tout d'ici — pour
// demander un champ de plus à une catégorie, il suffit de modifier
// getBookingRequirements().

export const DOC_TYPES = [
  { value: "CC", label: "CC", hint: "Cédula de ciudadanía" },
  { value: "CE", label: "CE", hint: "Cédula de extranjería" },
  { value: "PA", label: "Pasaporte", hint: "" },
  { value: "PPT", label: "PPT/PEP", hint: "Protección temporal" },
  { value: "TI", label: "TI", hint: "Tarjeta de identidad" },
] as const

export type DocType = (typeof DOC_TYPES)[number]["value"]

// Documents qui impliquent une personne étrangère : la TRA (registre
// d'hébergement) exige alors la nationalité.
const FOREIGN_DOC_TYPES: DocType[] = ["CE", "PA", "PPT"]

export function docNeedsNationality(type: DocType | ""): boolean {
  return type !== "" && FOREIGN_DOC_TYPES.includes(type)
}

export const DIETARY_OPTIONS = [
  { value: "gluten", label: "Gluten" },
  { value: "lactosa", label: "Lactosa" },
  { value: "frutos_secos", label: "Frutos secos" },
  { value: "mariscos", label: "Mariscos" },
  { value: "vegetariano", label: "Vegetariano" },
  { value: "vegano", label: "Vegano" },
] as const

// Activités pour lesquelles l'opérateur a besoin du poids et de la taille
// (choix du matériel / sécurité). Golf, plongée, escalade, etc. : non.
const BODY_ACTIVITIES = new Set([
  "paragliding",
  "skydiving",
  "bungee",
  "wind_tunnel",
  "horseback",
  "karting",
])

export type BookingRequirements = {
  document: boolean
  companion: boolean
  body: boolean
  medical: boolean
  pregnancy: boolean
  dietary: boolean
}

export function getBookingRequirements(
  category: string,
  activityKey: string,
  totalPeople: number,
): BookingRequirements {
  const none: BookingRequirements = {
    document: false,
    companion: false,
    body: false,
    medical: false,
    pregnancy: false,
    dietary: false,
  }

  switch (category) {
    case "estancias":
      return { ...none, document: true, companion: totalPeople >= 2 }
    case "aventura":
      return { ...none, body: BODY_ACTIVITIES.has(activityKey), medical: true, pregnancy: true }
    case "bienestar":
      return { ...none, medical: true, pregnancy: true }
    case "gastro":
      return { ...none, dietary: true }
    default:
      return none
  }
}

export function hasAnyRequirement(r: BookingRequirements): boolean {
  return Object.values(r).some(Boolean)
}

/* ---------- Données saisies ---------- */

export type PersonDocument = {
  type: DocType | ""
  number: string
  nationality: string
}

export type GuestDetailsDraft = {
  document: PersonDocument
  companion: { nombre: string; apellido: string; document: PersonDocument }
  weightKg: string
  heightCm: string
  hasMedical: boolean
  medicalDetail: string
  pregnant: boolean
  dietary: string[]
  dietaryNote: string
  consent: boolean
}

// CC par défaut : la grande majorité des huéspedes sont colombiens.
export const EMPTY_PERSON_DOCUMENT: PersonDocument = { type: "CC", number: "", nationality: "" }

export function emptyGuestDetails(): GuestDetailsDraft {
  return {
    document: { ...EMPTY_PERSON_DOCUMENT },
    companion: { nombre: "", apellido: "", document: { ...EMPTY_PERSON_DOCUMENT } },
    weightKg: "",
    heightCm: "",
    hasMedical: false,
    medicalDetail: "",
    pregnant: false,
    dietary: [],
    dietaryNote: "",
    consent: false,
  }
}

// Forme stockée en base (bookings.guest_details) : uniquement les sections
// demandées pour cette réservation.
export type GuestDetails = {
  document?: { type: DocType; number: string; nationality?: string }
  companion?: {
    nombre: string
    apellido: string
    document: { type: DocType; number: string; nationality?: string }
  }
  body?: { weightKg: number; heightCm: number }
  medical?: { has: boolean; detail?: string }
  pregnant?: boolean
  dietary?: { tags: string[]; note?: string }
  consentAt: string
}

/* ---------- Validation ---------- */

const DOC_VALUES = DOC_TYPES.map((d) => d.value) as string[]
const DIETARY_VALUES = DIETARY_OPTIONS.map((d) => d.value) as string[]

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : ""
}

function parseDocument(input: unknown): { type: DocType; number: string; nationality?: string } | null {
  const raw = (input ?? {}) as Record<string, unknown>
  const type = str(raw.type, 4)
  // Numéro : lettres/chiffres (les passeports ont des lettres) — points et
  // tirets de saisie ("1.020.345.678") sont retirés.
  const number = str(raw.number, 30).replace(/[\s.\-]/g, "").toUpperCase()
  if (!DOC_VALUES.includes(type) || !/^[A-Z0-9]{4,20}$/.test(number)) return null
  const docType = type as DocType
  if (docNeedsNationality(docType)) {
    const nationality = str(raw.nationality, 60)
    if (nationality.length < 2) return null
    return { type: docType, number, nationality }
  }
  return { type: docType, number }
}

function parseNumber(v: unknown, min: number, max: number): number | null {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(",", "."))
  if (!Number.isFinite(n) || n < min || n > max) return null
  return Math.round(n * 10) / 10
}

// Valide `input` contre ce que `req` exige. Retourne les données nettoyées
// (seulement les sections demandées) ou null si quelque chose manque.
export function parseGuestDetails(req: BookingRequirements, input: unknown): GuestDetails | null {
  if (!hasAnyRequirement(req)) return null
  const raw = (input ?? {}) as Record<string, unknown>
  const out: GuestDetails = { consentAt: new Date().toISOString() }

  if (raw.consent !== true) return null

  if (req.document) {
    const doc = parseDocument(raw.document)
    if (!doc) return null
    out.document = doc
  }

  if (req.companion) {
    const companion = (raw.companion ?? {}) as Record<string, unknown>
    const nombre = str(companion.nombre, 60)
    const apellido = str(companion.apellido, 60)
    const doc = parseDocument(companion.document)
    if (!nombre || !apellido || !doc) return null
    out.companion = { nombre, apellido, document: doc }
  }

  if (req.body) {
    const weightKg = parseNumber(raw.weightKg, 20, 250)
    const heightCm = parseNumber(raw.heightCm, 80, 250)
    if (weightKg === null || heightCm === null) return null
    out.body = { weightKg, heightCm }
  }

  if (req.medical) {
    const has = raw.hasMedical === true
    const detail = str(raw.medicalDetail, 300)
    if (has && !detail) return null
    out.medical = has ? { has, detail } : { has }
  }

  if (req.pregnancy) {
    out.pregnant = raw.pregnant === true
  }

  if (req.dietary) {
    const tags = Array.isArray(raw.dietary)
      ? raw.dietary.filter((t: unknown): t is string => typeof t === "string" && DIETARY_VALUES.includes(t))
      : []
    const note = str(raw.dietaryNote, 300)
    out.dietary = note ? { tags, note } : { tags }
  }

  return out
}

// Même règle côté client pour activer/désactiver le bouton d'envoi.
export function isGuestDetailsComplete(req: BookingRequirements, draft: GuestDetailsDraft): boolean {
  return parseGuestDetails(req, draft) !== null || !hasAnyRequirement(req)
}

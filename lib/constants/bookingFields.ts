// Données demandées à la réservation selon la catégorie / l'activité.
// Source unique : le formulaire (components/reservar/GuestDetailsForm.tsx) et
// la validation serveur (app/api/booking/route.ts) lisent tout d'ici — pour
// demander un champ de plus à une catégorie, il suffit de modifier
// getBookingRequirements().

import type { StoredMenuChoice } from "./menus"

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

// Forme « attendue » du numéro selon le type — sert UNIQUEMENT à avertir
// l'utilisateur et à marquer la réservation « document à vérifier » : un format
// inhabituel ne bloque jamais la réservation (numéro tapé de mémoire, document
// étranger, en cours de renouvellement…).
export function cleanDocNumber(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 20)
}

export function docNumberLooksValid(type: DocType | "", rawNumber: string): boolean {
  const n = cleanDocNumber(rawNumber)
  switch (type) {
    case "CC":
      return /^\d{6,10}$/.test(n)
    case "TI":
      return /^\d{10,11}$/.test(n)
    case "CE":
    case "PPT":
      return /^[A-Z0-9]{6,12}$/.test(n)
    case "PA":
      return /^[A-Z0-9]{5,12}$/.test(n)
    default:
      return n.length >= 5
  }
}

export const DIETARY_OPTIONS = [
  { value: "gluten", label: "Gluten" },
  { value: "lactosa", label: "Lácteos" },
  { value: "frutos_secos", label: "Maní o frutos secos" },
  { value: "mariscos", label: "Mariscos" },
  { value: "vegetariano", label: "Soy vegetariano" },
  { value: "vegano", label: "Soy vegano" },
  // Réponse explicite « rien » : sans elle, une liste vide ne dirait pas si la question a été lue.
  { value: "ninguna", label: "Ninguna" },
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
      return { ...none, document: true, companion: totalPeople >= 2, dietary: true }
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
  hasMedical: boolean | null // null : pas encore répondu
  medicalDetail: string
  pregnant: boolean | null
  dietaryHas: boolean | null // la réponse « No » est envoyée comme ["ninguna"]
  dietaryOther: boolean
  dietary: string[]
  dietaryNote: string
  dietaryWho: string // facultatif, à plusieurs : ajouté à la note envoyée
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
    hasMedical: null,
    medicalDetail: "",
    pregnant: null,
    dietaryHas: null,
    dietaryOther: false,
    dietary: [],
    dietaryNote: "",
    dietaryWho: "",
    consent: false,
  }
}

// Forme stockée en base (bookings.guest_details) : uniquement les sections
// demandées pour cette réservation.
// `verify: true` = format inhabituel : à confirmer au check-in (jamais bloquant).
export type StoredDocument = { type: DocType; number: string; nationality?: string; verify?: true }

export type GuestDetails = {
  document?: StoredDocument
  // L'accompagnant est facultatif : tout ou partie peut manquer.
  companion?: {
    nombre?: string
    apellido?: string
    document?: StoredDocument
  }
  body?: { weightKg: number; heightCm: number }
  medical?: { has: boolean; detail?: string }
  pregnant?: boolean
  dietary?: { tags: string[]; note?: string }
  // Un choix par personne, voir lib/constants/menus.ts.
  menus?: StoredMenuChoice[]
  consentAt: string
}

/* ---------- Validation ---------- */

const DOC_VALUES = DOC_TYPES.map((d) => d.value) as string[]
const DIETARY_VALUES = DIETARY_OPTIONS.map((d) => d.value) as string[]

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : ""
}

// Numéro : lettres/chiffres (les passeports ont des lettres) — points et
// tirets de saisie ("1.020.345.678") sont retirés. Seule la présence est
// exigée pour le titulaire ; un format inhabituel pose `verify` sans refuser.
// Pour l'accompagnant (`optional`), rien n'est exigé : sans numéro → null.
function parseDocument(input: unknown, optional = false): StoredDocument | null {
  const raw = (input ?? {}) as Record<string, unknown>
  const type = str(raw.type, 4)
  const number = cleanDocNumber(str(raw.number, 40))
  if (!number) return null
  const docType = (DOC_VALUES.includes(type) ? type : optional ? "CC" : "") as DocType | ""
  if (!docType) return null

  let verify = !docNumberLooksValid(docType, number)
  const out: StoredDocument = { type: docType, number }
  if (docNeedsNationality(docType)) {
    const nationality = str(raw.nationality, 60)
    if (nationality.length >= 2) out.nationality = nationality
    else if (!optional) return null
    else verify = true
  }
  if (verify) out.verify = true
  return out
}

// Accompagnant : facultatif, on ne garde que ce qui a été renseigné.
export function parseCompanionInput(input: unknown): NonNullable<GuestDetails["companion"]> {
  const companion = (input ?? {}) as Record<string, unknown>
  const nombre = str(companion.nombre, 60)
  const apellido = str(companion.apellido, 60)
  const doc = parseDocument(companion.document, true)
  return {
    ...(nombre ? { nombre } : {}),
    ...(apellido ? { apellido } : {}),
    ...(doc ? { document: doc } : {}),
  }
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
    // `{}` (présent mais vide) signale « activité à 2, accompagnant non
    // renseigné » — utilisé par le rappel J-1.
    out.companion = parseCompanionInput(raw.companion)
  }

  if (req.body) {
    const weightKg = parseNumber(raw.weightKg, 20, 250)
    const heightCm = parseNumber(raw.heightCm, 80, 250)
    if (weightKg === null || heightCm === null) return null
    out.body = { weightKg, heightCm }
  }

  if (req.medical) {
    if (typeof raw.hasMedical !== "boolean") return null
    const has = raw.hasMedical === true
    const detail = str(raw.medicalDetail, 300)
    if (has && !detail) return null
    out.medical = has ? { has, detail } : { has }
  }

  if (req.pregnancy) {
    if (typeof raw.pregnant !== "boolean") return null
    out.pregnant = raw.pregnant === true
  }

  if (req.dietary) {
    const tags = Array.isArray(raw.dietary)
      ? raw.dietary.filter((t: unknown): t is string => typeof t === "string" && DIETARY_VALUES.includes(t))
      : []
    const note = str(raw.dietaryNote, 300)
    // Une réponse est obligatoire : au moins une case (« ninguna » comprise) ou une précision écrite.
    if (tags.length === 0 && !note) return null
    // « ninguna » ne se cumule avec rien d'autre : ce qui est signalé l'emporte.
    const clean = note || tags.some((t) => t !== "ninguna") ? tags.filter((t) => t !== "ninguna") : tags
    // « ¿Para quién? » précise une restriction, ce n'est jamais une réponse à lui seul.
    const who = str(raw.dietaryWho, 100)
    const suffix = who && (note || clean.some((t) => t !== "ninguna")) ? `Para: ${who}` : ""
    const fullNote = suffix ? [note.slice(0, 297 - suffix.length), suffix].filter(Boolean).join(" · ") : note
    out.dietary = fullNote ? { tags: clean, note: fullNote } : { tags: clean }
  }

  return out
}

// Ce qu'il reste à remplir, dans l'ordre du formulaire : affiché sous le bouton d'envoi.
export function missingAnswers(req: BookingRequirements, d: GuestDetailsDraft): string[] {
  if (!hasAnyRequirement(req)) return []
  const missing: string[] = []
  if (req.document && !parseDocument(d.document)) missing.push("tu documento")
  if (req.body && (parseNumber(d.weightKg, 20, 250) === null || parseNumber(d.heightCm, 80, 250) === null)) {
    missing.push("peso y estatura")
  }
  if (req.medical) {
    if (d.hasMedical === null) missing.push("salud")
    else if (d.hasMedical && !d.medicalDetail.trim()) missing.push("cuál es la condición")
  }
  if (req.pregnancy && d.pregnant === null) missing.push("embarazo")
  if (req.dietary) {
    const note = d.dietaryNote.trim()
    if (d.dietaryHas === null) missing.push("alergias")
    else if (d.dietaryHas && ((d.dietaryOther && !note) || (d.dietary.length === 0 && !note))) {
      missing.push("cuál es la alergia o restricción")
    }
  }
  if (!d.consent) missing.push("la autorización de datos")
  return missing
}

// Même règle côté client pour activer/désactiver le bouton d'envoi.
export function isGuestDetailsComplete(req: BookingRequirements, draft: GuestDetailsDraft): boolean {
  if (!hasAnyRequirement(req)) return true
  return missingAnswers(req, draft).length === 0 && parseGuestDetails(req, draft) !== null
}

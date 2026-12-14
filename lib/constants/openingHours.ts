/* ================================
   Horaires proposés à la réservation
================================ */

// Source de chaque ligne, dans cet ordre de confiance : site officiel du
// prestataire, puis notre base (experiences.horario_disponible), puis la fiche
// Google pour les vides seulement. Relevé du 13/12/2026. Sans aucune source :
// plage par type d'activité (voir DEFAULTS).
//
// Une expérience absente de cette liste reçoit la plage par type : penser à
// l'ajouter ici quand on en publie une nouvelle.

type Range = [open: string, close: string]

/** Plages d'ouverture par jour, index de Date.getDay() (0 = dimanche). */
type Week = Range[][]

export type Schedule =
  // Ouverture : la dernière heure proposée est fermeture moins durée.
  | { kind: "open"; week: Week; without?: Record<number, string[]> }
  // Plage d'arrivée (séjours) : la durée ne compte pas.
  | { kind: "arrival"; week: Week }
  // Heures de séance fixes (théâtre).
  | { kind: "fixed"; times: string[][] }

const SLOT_STEP = 30

const CLOSED: Range[] = []

function daily(...ranges: Range[]): Week {
  return [ranges, ranges, ranges, ranges, ranges, ranges, ranges]
}

/** Jours donnés dans l'ordre lundi → dimanche, comme sur une fiche. */
function week(mon: Range[], tue: Range[], wed: Range[], thu: Range[], fri: Range[], sat: Range[], sun: Range[]): Week {
  return [sun, mon, tue, wed, thu, fri, sat]
}

function open(w: Week): Schedule {
  return { kind: "open", week: w }
}

const hours = (from: string, to: string) => open(daily([from, to]))

const MEALS: Range[] = [["12:00", "15:00"], ["18:00", "22:00"]]
const ARRIVAL: Range[] = [["15:00", "19:00"]]

const DEFAULTS = {
  meal: open(daily(...MEALS)),
  stay: { kind: "arrival", week: daily(...ARRIVAL) } as Schedule,
  other: hours("10:00", "18:00"),
}

const weekendOnly = (from: string, to: string) =>
  open(week(CLOSED, CLOSED, CLOSED, CLOSED, CLOSED, [[from, to]], [[from, to]]))

/* ---------- Lieux partagés par plusieurs expériences ---------- */

const MUNDO_EXTREMO = hours("09:00", "17:00")
const ADVENTURES_RIVER = hours("10:00", "17:00")
const BONANZA = hours("09:00", "17:00")
const CACAOTE = hours("10:30", "17:30")

const LILIANA = DEFAULTS.other
const CHEF_SEGURA = DEFAULTS.other

// Club Duchi : ouvert du jeudi au dimanche selon la base (son site se contredit,
// à confirmer avec le prestataire).
const duchi = (thu: Range, weekend: Range) =>
  week(CLOSED, CLOSED, CLOSED, [thu], [weekend], [weekend], [weekend])
const CLUB_DUCHI = open(duchi(["12:00", "21:00"], ["08:00", "21:00"]))

// Teatro Libre : heure de séance, à confirmer selon le programme.
const TEATRO: Schedule = {
  kind: "fixed",
  times: [["16:00"], [], [], [], ["20:00"], ["20:00"], ["20:00"]],
}

/* ---------- Par code d'expérience ---------- */

export const SCHEDULES: Record<string, Schedule> = {
  "AVE-BOG-001": hours("12:30", "20:00"), // site SuperKarts
  "AVE-BOG-003": weekendOnly("09:00", "16:00"), // site Polígono Thor (Suesca)
  "AVE-BOG-004": open(week(
    CLOSED, CLOSED,
    [["09:00", "20:00"]], [["09:00", "20:00"]], [["09:00", "20:00"]], [["09:00", "20:00"]],
    [["09:00", "18:00"]],
  )), // site Gravity Tunnel
  "AVE-BOG-005": hours("08:00", "16:00"), // site Polígono Thor (Bogotá)
  "AVE-CNO-001": hours("07:00", "17:00"),
  "AVE-CNO-002": hours("08:00", "16:00"),
  "AVE-COC-001": MUNDO_EXTREMO,
  "AVE-COC-002": MUNDO_EXTREMO,
  "AVE-COC-003": MUNDO_EXTREMO,
  "AVE-COC-004": MUNDO_EXTREMO,
  "AVE-COC-005": MUNDO_EXTREMO,
  "AVE-COC-006": ADVENTURES_RIVER,
  "AVE-COC-007": ADVENTURES_RIVER,
  "AVE-COC-008": ADVENTURES_RIVER,
  "AVE-COC-009": ADVENTURES_RIVER,
  "AVE-COR-001": DEFAULTS.other, // Google ne donne que les heures du bureau
  "AVE-COR-002": BONANZA,
  "AVE-COR-003": BONANZA,
  "AVE-COR-004": BONANZA,
  "AVE-COR-005": weekendOnly("09:00", "15:00"),
  "AVE-COR-006": DEFAULTS.other, // Google ne donne que les heures du domaine
  "AVE-COR-007": DEFAULTS.other,
  "AVE-COR-008": hours("09:00", "15:00"),
  "AVE-COR-009": hours("09:00", "17:00"),

  // Gravedad Zero : mercredi fermé (site officiel), créneaux exclus de la base.
  "BIE-BOG-001": {
    kind: "open",
    week: week(
      [["08:00", "21:00"]], [["08:00", "21:00"]], CLOSED, [["08:00", "21:00"]],
      [["08:00", "21:00"]], [["08:00", "21:00"]], [["08:00", "21:00"]],
    ),
    without: {
      5: ["16:00"],
      6: ["10:00", "11:30", "16:00"],
      0: ["10:00", "11:30", "16:00"],
    },
  },
  "BIE-BOG-002": DEFAULTS.other,
  "BIE-BOG-003": hours("11:00", "20:00"),
  "BIE-BOG-004": LILIANA,
  "BIE-BOG-007": LILIANA,
  "BIE-BOG-008": LILIANA,
  "BIE-COR-001": CLUB_DUCHI,
  "BIE-COR-002": CLUB_DUCHI,
  "BIE-COR-003": CLUB_DUCHI,
  // Avec déjeuner : pas de départ en soirée.
  "BIE-COR-004": open(duchi(["12:00", "15:00"], ["11:00", "15:00"])),
  // Nuit sur place : on choisit une heure d'arrivée.
  "BIE-COR-005": { kind: "arrival", week: duchi(ARRIVAL[0], ARRIVAL[0]) },
  // Parrillada : au déjeuner, les jours d'ouverture du club.
  "BIE-COR-006": open(duchi(["12:00", "15:00"], ["12:00", "15:00"])),

  "CUL-BOG-001": open(week(
    [["08:00", "17:00"]], [["08:00", "17:00"]], [["08:00", "17:00"]], [["08:00", "17:00"]],
    [["08:00", "17:00"]], CLOSED, CLOSED,
  )),
  "CUL-BOG-002": TEATRO,
  "CUL-BOG-004": TEATRO,
  "CUL-BOG-005": TEATRO,
  "CUL-BOG-006": TEATRO,
  "CUL-BOG-007": TEATRO,
  "CUL-BOG-008": open(week(
    [["08:30", "13:00"], ["14:00", "17:00"]], [["08:30", "13:00"], ["14:00", "17:00"]],
    [["08:30", "13:00"], ["14:00", "17:00"]], [["08:30", "13:00"], ["14:00", "17:00"]],
    [["08:30", "13:00"], ["14:00", "17:00"]], [["10:30", "13:00"], ["14:00", "16:00"]],
    CLOSED,
  )), // site Estudio Rasgo
  "CUL-BOG-009": hours("09:00", "15:00"),
  "CUL-CNO-001": DEFAULTS.other,

  "EST-COR-001": DEFAULTS.stay,
  "EST-COR-002": DEFAULTS.stay,
  "EST-COR-003": DEFAULTS.stay,
  "EST-COR-004": DEFAULTS.stay,
  "EST-COR-005": DEFAULTS.stay,

  "GAS-BOG-002": open(week(
    [["12:30", "15:30"], ["18:00", "22:30"]],
    [["18:00", "22:30"]],
    [["18:00", "22:30"]],
    [["12:30", "15:30"], ["18:00", "22:30"]],
    [["12:30", "15:30"], ["18:00", "22:30"]],
    [["12:30", "22:30"]],
    CLOSED,
  )), // site Salvo Patria
  "GAS-BOG-006": CACAOTE,
  "GAS-BOG-007": CACAOTE,
  "GAS-BOG-008": open(week(
    [["12:00", "15:00"]],
    [["12:00", "15:00"], ["18:30", "20:00"]],
    [["12:00", "15:00"], ["18:30", "20:00"]],
    [["12:00", "15:00"], ["18:30", "20:00"]],
    [["12:00", "15:00"], ["18:30", "20:00"]],
    [["12:00", "15:00"], ["18:30", "20:00"]],
    [["12:00", "15:00"]],
  )),
  "GAS-BOG-009": CHEF_SEGURA,
  "GAS-BOG-010": CHEF_SEGURA,
  "GAS-BOG-012": CHEF_SEGURA,
  "GAS-BOG-013": CHEF_SEGURA,
  "GAS-BOG-014": CHEF_SEGURA,
  "GAS-BOG-018": CHEF_SEGURA,
  "GAS-BOG-019": DEFAULTS.meal, // repas à domicile
  "GAS-BOG-020": CHEF_SEGURA,
  "GAS-BOG-021": CHEF_SEGURA,
  "GAS-BOG-022": CHEF_SEGURA,
  "GAS-CNO-001": open(week(
    CLOSED, // Google : la base est vide
    [["12:00", "18:00"]],
    [["12:00", "21:00"]],
    [["12:00", "22:00"]],
    [["12:00", "22:00"]],
    [["12:00", "22:00"]],
    [["12:00", "18:00"]],
  )),
}

/* ---------- Calcul ---------- */

/** Ce que le calcul a besoin de savoir d'une expérience. */
export type Bookable = {
  id: string
  category: string
  activity_key: string
  durationMin?: number
}

export function getSchedule(exp: Bookable): Schedule {
  const known = SCHEDULES[exp.id]
  if (known) return known
  if (exp.category === "estancias") return DEFAULTS.stay
  if (exp.activity_key === "dining") return DEFAULTS.meal
  return DEFAULTS.other
}

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number)
  return h * 60 + m
}

function toTime(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

function weekdayOf(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number)
  return new Date(y, m - 1, d).getDay()
}

function slotsForWeekday(exp: Bookable, day: number): string[] {
  const schedule = getSchedule(exp)
  if (schedule.kind === "fixed") return schedule.times[day]

  const duration =
    schedule.kind === "arrival" ? 0 : exp.durationMin || (exp.activity_key === "dining" ? 90 : 60)
  const excluded = (schedule.kind === "open" && schedule.without?.[day]) || []

  return schedule.week[day]
    .flatMap(([from, to]) => {
      const first = toMinutes(from)
      // Activité plus longue que la plage : il reste l'heure d'ouverture.
      const last = Math.max(first, toMinutes(to) - duration)
      const count = Math.floor((last - first) / SLOT_STEP) + 1
      return Array.from({ length: count }, (_, i) => toTime(first + i * SLOT_STEP))
    })
    .filter((time) => !excluded.includes(time))
}

/** Heures proposées pour une date « AAAA-MM-JJ ». */
export function getTimeSlots(exp: Bookable, isoDate: string): string[] {
  return slotsForWeekday(exp, weekdayOf(isoDate))
}

/** Jours de la semaine (0 = dimanche) sans aucun créneau. */
export function getClosedWeekdays(exp: Bookable): number[] {
  return [0, 1, 2, 3, 4, 5, 6].filter((day) => slotsForWeekday(exp, day).length === 0)
}

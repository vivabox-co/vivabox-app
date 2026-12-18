import { CODE_ALPHABET } from "@/lib/utils/extractCode"
import { shouldPreload, type ConnectionInfo } from "@/lib/utils/shouldPreload"

/* Moteur de lecture (tesseract.js) partagé : un seul worker pour toute la page.
   Il est créé en tâche de fond peu après l'affichage de la page d'activation
   (si la connexion le permet), pour que le scanner soit prêt dès qu'on l'ouvre,
   puis il est RÉUTILISÉ à chaque ouverture au lieu d'être recréé. Il est arrêté
   quand la page est quittée ou masquée longtemps (libère la mémoire). */

const WHITELIST = `VIVA-${CODE_ALPHABET}`

async function createOcrWorker() {
  const { createWorker, PSM } = await import("tesseract.js")
  const base = `${window.location.origin}/ocr`
  const worker = await createWorker("eng", 1, { workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, gzip: true })
  await worker.setParameters({ tessedit_char_whitelist: WHITELIST, tessedit_pageseg_mode: PSM.SPARSE_TEXT })
  return worker
}

export type OcrWorker = Awaited<ReturnType<typeof createOcrWorker>>

let shared: Promise<OcrWorker> | null = null
let hideTimer: ReturnType<typeof setTimeout> | null = null

/** Renvoie le worker partagé (le crée au besoin). Un échec n'est pas mémorisé. */
export function getOcrWorker(): Promise<OcrWorker> {
  if (!shared) {
    const p = createOcrWorker()
    shared = p
    p.catch(() => { if (shared === p) shared = null })
  }
  return shared
}

/** Oublie le worker partagé (après une erreur de lecture) pour qu'il soit recréé proprement. */
export function resetOcrWorker() { releaseOcrWorker() }

function releaseOcrWorker() {
  const p = shared
  shared = null
  void p?.then((w) => w.terminate()).catch(() => {})
}

/** Prépare le moteur en tâche de fond si la connexion le permet. À appeler une fois la page affichée. */
export function preloadOcrWorker() {
  if (typeof window === "undefined" || shared) return
  const conn = (navigator as Navigator & { connection?: ConnectionInfo }).connection
  if (!shouldPreload(conn)) return
  void getOcrWorker().catch(() => {})
}

let listening = false
/** Libère la mémoire si la page est quittée, ou masquée plus d'une minute. */
export function installOcrCleanup() {
  if (listening || typeof window === "undefined") return
  listening = true
  window.addEventListener("pagehide", releaseOcrWorker)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hideTimer = setTimeout(releaseOcrWorker, 60_000)
    else if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
  })
}

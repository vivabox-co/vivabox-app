"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { CODE_ALPHABET, extractCode } from "@/lib/utils/extractCode"

/* Scan du code « VIVA-XXXX-XXXX » par la caméra (OCR), repris de Raoul
   (web/src/components/CodeScanner.tsx). Le code n'a ni QR ni code-barres : on
   lit le TEXTE imprimé. C'est un accélérateur — la fiabilité n'est pas garantie,
   la saisie à la main reste toujours possible. tesseract.js n'est chargé qu'à
   l'ouverture du scanner (aucun poids ajouté au chargement de la page) ; tous
   ses fichiers sont servis par l'app elle-même (public/ocr), sans CDN. La
   caméra exige HTTPS et la Permissions-Policy `camera=(self)` (next.config.ts). */

const WHITELIST = `VIVA-${CODE_ALPHABET}`
const TARGET_WIDTH = 1400 // largeur cible de la zone recadrée avant l'OCR
const MAX_SCALE = 6

export const SCAN_NOT_READ = "No pudimos leer el código. Prueba con más luz, o escríbelo a mano."
export const SCAN_DENIED = "Para escanear, permite el acceso a la cámara en los ajustes de tu navegador. También puedes escribir el código."
export const SCAN_UNAVAILABLE = "La cámara no está disponible en este dispositivo. Puedes escribir el código."

/** Seuil d'Otsu : la coupure qui sépare le mieux texte et fond, calculée sur CETTE photo. */
function otsuThreshold(histogram: Uint32Array, total: number): number {
  let sum = 0
  for (let i = 0; i < 256; i++) sum += i * histogram[i]
  let sumB = 0, weightB = 0, best = 0, bestVariance = 0
  for (let t = 0; t < 256; t++) {
    weightB += histogram[t]
    if (weightB === 0) continue
    const weightF = total - weightB
    if (weightF === 0) break
    sumB += t * histogram[t]
    const meanB = sumB / weightB
    const meanF = (sum - sumB) / weightF
    const variance = weightB * weightF * (meanB - meanF) * (meanB - meanF)
    if (variance > bestVariance) { bestVariance = variance; best = t }
  }
  return best
}

/** Noir et blanc pur (max R/G/B pour éviter les franges de couleur sur les lettres). */
function binarize(canvas: HTMLCanvasElement): Promise<Blob> {
  const ctx = canvas.getContext("2d")!
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = img.data
  const n = d.length / 4
  const value = new Uint8ClampedArray(n)
  const histogram = new Uint32Array(256)
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const v = Math.max(d[i], d[i + 1], d[i + 2])
    value[p] = v
    histogram[v]++
  }
  const threshold = otsuThreshold(histogram, n)
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const v = value[p] < threshold ? 0 : 255
    d[i] = d[i + 1] = d[i + 2] = v
  }
  ctx.putImageData(img, 0, 0)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"))
}

async function recognize(blob: Blob): Promise<string | null> {
  const { createWorker, PSM } = await import("tesseract.js")
  const base = `${window.location.origin}/ocr`
  const worker = await createWorker("eng", 1, { workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, gzip: true })
  try {
    await worker.setParameters({ tessedit_char_whitelist: WHITELIST, tessedit_pageseg_mode: PSM.SPARSE_TEXT })
    const { data } = await worker.recognize(blob)
    return extractCode(data.text)
  } finally {
    await worker.terminate()
  }
}

type Props = {
  /** Code lu, sous la forme « VIVAK7M29QXD » (le parent le reformate). */
  onDetected: (code: string) => void
  /** Message d'échec à afficher sous le champ ; null efface le message précédent. */
  onMessage: (message: string | null) => void
}

// Icône caméra seule (« modèle 1 » de la maquette) : posée dans le champ, sans cadre.
export function CodigoScanner({ onDetected, onMessage }: Props) {
  const [open, setOpen] = useState(false)
  const [reading, setReading] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const guideRef = useRef<HTMLDivElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(
        (stream) => {
          if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return }
          streamRef.current = stream
          if (videoRef.current) videoRef.current.srcObject = stream
        },
        () => { if (!cancelled) { setOpen(false); onMessage(SCAN_DENIED) } },
      )
    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [open, onMessage])

  function start() {
    onMessage(null)
    if (!navigator.mediaDevices?.getUserMedia) { onMessage(SCAN_UNAVAILABLE); return }
    setOpen(true)
  }

  async function capture() {
    const video = videoRef.current, guide = guideRef.current
    if (!video || !guide || !video.videoWidth || reading) return
    setReading(true)
    try {
      // La vidéo est affichée en « cover » : on remonte du cadre du viseur (px écran) vers les pixels natifs.
      const vr = video.getBoundingClientRect(), gr = guide.getBoundingClientRect()
      const scale = Math.max(vr.width / video.videoWidth, vr.height / video.videoHeight)
      const offX = (video.videoWidth * scale - vr.width) / 2
      const offY = (video.videoHeight * scale - vr.height) / 2
      const sx = (gr.left - vr.left + offX) / scale, sy = (gr.top - vr.top + offY) / scale
      const sw = gr.width / scale, sh = gr.height / scale
      const out = Math.min(MAX_SCALE, Math.max(1, TARGET_WIDTH / sw))
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(sw * out)
      canvas.height = Math.round(sh * out)
      const ctx = canvas.getContext("2d")!
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = "high"
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
      const code = await recognize(await binarize(canvas))
      if (code) onDetected(code)
      else onMessage(SCAN_NOT_READ)
    } catch (e) {
      console.error("Scan OCR", e)
      onMessage(SCAN_NOT_READ)
    } finally {
      setReading(false)
      setOpen(false)
    }
  }

  return (
    <>
      <button type="button" onClick={start} aria-label="Escanear código" style={iconBtn}>
        <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
          <circle cx="12" cy="13" r="3.6" />
        </svg>
      </button>

      {/* Portail vers <body> : la carte a un backdrop-filter, qui piégerait un
          `position: fixed` dans ses propres limites au lieu de l'écran entier. */}
      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label="Escanear código" style={overlay}>
          <div style={view}>
            <video ref={videoRef} autoPlay playsInline muted style={videoStyle} />
            <p style={hint}>{reading ? "Leyendo el código…" : "Encuadra el código dentro del rectángulo"}</p>
            <div ref={guideRef} style={guide} />
          </div>
          <div style={bar}>
            <button type="button" onClick={() => setOpen(false)} disabled={reading} style={btnGhost}>Cancelar</button>
            <button type="button" onClick={capture} disabled={reading} style={{ ...btnMain, opacity: reading ? 0.55 : 1 }}>
              {reading ? "Leyendo…" : "Capturar"}
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}

const iconBtn: React.CSSProperties = {
  position: "absolute",
  right: 5,
  top: "50%",
  transform: "translateY(-50%)",
  width: 36,
  height: 36,
  padding: 0,
  border: "none",
  background: "none",
  color: "#152F40",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
}

const overlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  background: "#0b1015",
  display: "flex",
  flexDirection: "column",
}

const view: React.CSSProperties = { position: "relative", flex: 1, overflow: "hidden" }

const videoStyle: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }

const hint: React.CSSProperties = {
  position: "absolute",
  left: 0,
  right: 0,
  top: "22%",
  margin: 0,
  padding: "0 32px",
  textAlign: "center",
  color: "#fff",
  fontSize: 15,
  fontWeight: 500,
  lineHeight: 1.4,
  textShadow: "0 1px 6px rgba(0,0,0,0.6)",
}

// Le rectangle est le viseur : tout ce qui est dehors est assombri (box-shadow).
const guide: React.CSSProperties = {
  position: "absolute",
  left: "7%",
  right: "7%",
  top: "38%",
  height: 96,
  borderRadius: 12,
  border: "2px solid rgba(255,255,255,0.9)",
  boxShadow: "0 0 0 2000px rgba(0,0,0,0.55)",
}

const bar: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "18px 24px calc(18px + env(safe-area-inset-bottom))",
  background: "#0b1015",
}

const btnGhost: React.CSSProperties = {
  border: "none",
  background: "rgba(255,255,255,0.12)",
  color: "#fff",
  fontSize: 16,
  fontWeight: 600,
  borderRadius: 14,
  padding: "14px 22px",
}

const btnMain: React.CSSProperties = {
  border: "none",
  background: "#fff",
  color: "#152F40",
  fontSize: 16,
  fontWeight: 600,
  borderRadius: 14,
  padding: "14px 22px",
  minWidth: 130,
}

"use client"

import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { getWhatsAppLink } from "@/lib/constants/contact"

// Bouton d'aide flottant de l'activation : un "?" en verre dépoli en bas à
// droite. Il ouvre, à sa gauche, une bulle de largeur fixe avec une phrase
// qui dit quoi faire sur l'écran, et un bouton WhatsApp. Après deux codes
// refusés, la bulle s'ouvre toute seule avec un message sur le code.
// Un clic en dehors de la bulle (ou la touche Échap) la ferme ; ce clic ne
// fait que fermer, il n'active pas l'élément visé.
// Le message WhatsApp contient l'étape, jamais le code.

const NAVY = "#152F40"
const WHATSAPP_GREEN = "#25D366"

export default function AyudaActivacion({
  paso,
  codigosRechazados = 0,
}: {
  paso: "bienvenida" | "datos"
  codigosRechazados?: number
}) {
  const [abierto, setAbierto] = useState(false)

  const bubbleRef = useRef<HTMLDivElement>(null)
  const fabRef = useRef<HTMLButtonElement>(null)

  // Fermeture au clic en dehors (le bouton "?" gère son propre basculement).
  // Le clic qui ferme est avalé pour ne pas déclencher l'élément visé.
  useEffect(() => {
    if (!abierto) return
    let avaler = false
    const dehors = (e: Event) => {
      const t = e.target as Node
      return !bubbleRef.current?.contains(t) && !fabRef.current?.contains(t)
    }
    const onPointerDown = (e: PointerEvent) => {
      if (!dehors(e)) return
      avaler = true
      setAbierto(false)
    }
    const onClick = (e: MouseEvent) => {
      if (!avaler) return
      avaler = false
      e.preventDefault()
      e.stopPropagation()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false)
    }
    document.addEventListener("pointerdown", onPointerDown, true)
    document.addEventListener("click", onClick, true)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true)
      document.removeEventListener("click", onClick, true)
      document.removeEventListener("keydown", onKey)
    }
  }, [abierto])

  // Ouverture automatique à partir du 2e code refusé.
  useEffect(() => {
    if (codigosRechazados >= 2) setAbierto(true)
  }, [codigosRechazados])

  const falla = codigosRechazados >= 2
  const etapa = paso === "datos" ? "ingresar mi código y mis datos" : "la pantalla de bienvenida"
  const mensaje = `Hola, necesito ayuda para activar mi Vivabox (estoy en: ${etapa}).${
    falla ? " Mi código no funciona." : ""
  }`

  return (
    <>
      {abierto && (
        <div ref={bubbleRef} style={bubble} role="dialog" aria-label="Ayuda">
          <p style={texto}>
            {falla ? (
              <>
                <b>¿Tu código no funciona?</b> Revisa que no haya espacios y que las O y los 0 sean los correctos.
              </>
            ) : paso === "datos" ? (
              <>
                <b>Escribe el código de tu tarjeta</b> y tus datos. ¿Algún problema? Te ayudamos.
              </>
            ) : (
              <>
                <b>Toca «Empezar»</b> para activar tu regalo. ¿Algún problema? Te ayudamos.
              </>
            )}
          </p>
          <a href={getWhatsAppLink(mensaje)} target="_blank" rel="noopener noreferrer" style={chatLink}>
            <ChatIcon /> Escribir por WhatsApp
          </a>
          <span style={tail} aria-hidden="true" />
        </div>
      )}

      <button
        ref={fabRef}
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label={abierto ? "Cerrar la ayuda" : "Abrir la ayuda"}
        aria-expanded={abierto}
        style={fab}
      >
        ?
      </button>
    </>
  )
}

// Logo officiel WhatsApp (glyphe plein).
function ChatIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={WHATSAPP_GREEN} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  )
}

const glass: CSSProperties = {
  background: "rgba(255,255,255,0.88)",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
  border: "1px solid rgba(255,255,255,0.95)",
  boxShadow: "0 8px 26px rgba(21,47,64,0.3)",
}

const BOTTOM = "calc(22px + env(safe-area-inset-bottom))"

const fab: CSSProperties = {
  ...glass,
  position: "fixed",
  right: 16,
  bottom: BOTTOM,
  width: 46,
  height: 46,
  borderRadius: "50%",
  zIndex: 9000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: NAVY,
  fontSize: 22,
  fontWeight: 600,
  cursor: "pointer",
  padding: 0,
}

// Bulle à gauche du bouton, alignée sur son bas ; la queue pointe vers lui.
const bubble: CSSProperties = {
  ...glass,
  position: "fixed",
  right: 74,
  bottom: BOTTOM,
  width: "min(250px, calc(100vw - 90px))",
  borderRadius: 18,
  padding: "10px 12px 12px",
  zIndex: 9000,
  color: NAVY,
}

const tail: CSSProperties = {
  position: "absolute",
  right: -6,
  bottom: 16,
  width: 12,
  height: 12,
  background: "rgba(255,255,255,0.95)",
  transform: "rotate(45deg)",
  borderRadius: 2,
}

const texto: CSSProperties = { margin: "0 0 8px", font: "13px/1.35 system-ui, sans-serif" }

const chatLink: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  height: 30,
  borderRadius: 15,
  background: NAVY,
  color: "#fff",
  font: "700 12px system-ui, sans-serif",
  textDecoration: "none",
}

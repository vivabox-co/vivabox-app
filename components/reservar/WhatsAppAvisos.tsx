import { MessageCircle } from "lucide-react"
import { getWhatsAppLink } from "@/lib/constants/contact"

// La personne écrit la première : c'est son accord pour recevoir les avis de sa
// réservation par WhatsApp. L'app n'envoie rien elle-même, Raoul répond.
// Caché tant que Raoul ne répond pas à ce message, sinon le bouton promettrait
// des avis que personne n'envoie : NEXT_PUBLIC_WHATSAPP_AVISOS=1 pour l'afficher.
const ENABLED = process.env.NEXT_PUBLIC_WHATSAPP_AVISOS === "1"

export function avisosMessage(experienceTitle: string): string {
  const title = experienceTitle.trim()
  return `Hola. Quiero recibir por WhatsApp los avisos de mi reserva${title ? `: ${title}` : ""}.`
}

export function WhatsAppAvisos({ experienceTitle }: { experienceTitle: string }) {
  if (!ENABLED) return null
  return (
    <div style={{ marginTop: 18, textAlign: "center" }}>
      <a href={getWhatsAppLink(avisosMessage(experienceTitle))} target="_blank" rel="noopener noreferrer" style={linkStyle}>
        <MessageCircle size={19} aria-hidden />
        Recibir mis avisos por WhatsApp
      </a>
      <p style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.45, color: "#666" }}>
        Envía el mensaje que ya está escrito. Solo te escribimos sobre tu reserva.
      </p>
    </div>
  )
}

const linkStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  minHeight: 52,
  padding: "12px 10px",
  borderRadius: 14,
  border: "1.5px solid #152F40",
  background: "#fff",
  color: "#152F40",
  fontSize: 15,
  fontWeight: 600,
  textDecoration: "none",
}

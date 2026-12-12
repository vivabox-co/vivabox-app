import { CARD_TRANSITION_MS } from "./shared"

/* ============================= */
/* STYLES */
/* ============================= */

export const container: React.CSSProperties = {
  minHeight: "100dvh",
  position: "relative",
  overflow: "hidden",
}

export const bgImage: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  backgroundImage: "url('/image/image_welcome.webp')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  transform: "scale(1.05)",
  zIndex: 0,
}

export const bgOverlay: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  backdropFilter: "blur(6px)",
  background: "rgba(255,255,255,0.25)",
  zIndex: 1,
}

export const logo: React.CSSProperties = {
  width: 100,
  height: "auto",
  display: "block",
  maxHeight: 90,
  marginBottom: 24,
  opacity: 1,
  overflow: "hidden",
  transition: `opacity ${CARD_TRANSITION_MS}ms ease, max-height ${CARD_TRANSITION_MS}ms cubic-bezier(0.16, 1, 0.3, 1), margin-bottom ${CARD_TRANSITION_MS}ms ease`,
}

// Voir commentaire au-dessus de la balise <img> : fondu + réduction de
// l'espace occupé, synchronisés avec la durée du slide de carte, pour que
// le logo ait totalement disparu (visuellement et en place) avant la
// navigation vers l'écran suivant (qui n'a pas ce logo).
export const logoLeaving: React.CSSProperties = {
  opacity: 0,
  maxHeight: 0,
  marginBottom: 0,
}

export const centerWrap: React.CSSProperties = {
  position: "relative",
  zIndex: 2,
  minHeight: "100dvh",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 0,
  padding: "32px 24px",
  paddingBottom: "12vh",
  boxSizing: "border-box",
}

export const cardSoft: React.CSSProperties = {
  maxWidth: 420,
  width: "100%",
  margin: "0 auto",
  background: "rgba(255,255,255,0.75)",
  backdropFilter: "blur(14px)",
  padding: "24px 24px",
  borderRadius: 26,
  boxShadow: "0 30px 80px rgba(0,0,0,0.12)",
  textAlign: "center",
}

export const h1 = {
  fontSize: 26,
  fontWeight: 650,
  marginBottom: 25,
}

export const section = {
  marginBottom: 16,
}

export const label = {
  fontSize: 14,
  opacity: 0.7,
  marginBottom: 6,
}

export const helper = {
  fontSize: 12,
  opacity: 0.6,
  marginTop: 4,
}

export const included = {
  fontSize: 14,
  color: "#1f7a3a",
  marginTop: 6,
  marginBottom: 26,
  fontWeight: 500,
}

export const input: React.CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  marginBottom: 12,
  borderRadius: 12,
  border: "1px solid #ddd",
  fontSize: 15,
}

export const inputCode: React.CSSProperties = {
  ...input,
  marginBottom: 0,
  textAlign: "center",
  letterSpacing: "2px",
  fontWeight: 600,
}

// Nombre + Apellido sur une même ligne, ~50/50 avec un petit gap — minWidth:0
// empêche un input flex de forcer la ligne à déborder de la card.
export const nameRow: React.CSSProperties = {
  display: "flex",
  gap: 10,
  marginBottom: 12,
}

export const inputHalf: React.CSSProperties = {
  ...input,
  width: "auto",
  flex: 1,
  minWidth: 0,
  marginBottom: 0,
}

export const dateLabel: React.CSSProperties = {
  fontSize: 13,
  opacity: 0.7,
  textAlign: "left",
  margin: "4px 0 6px",
}

export const dateError: React.CSSProperties = {
  color: "#d92d20",
  fontSize: 12.5,
  textAlign: "left",
  margin: "-4px 0 12px",
}

export const guardianBox: React.CSSProperties = {
  textAlign: "left",
  borderTop: "1px solid rgba(0,0,0,0.08)",
  paddingTop: 14,
  marginTop: 4,
  marginBottom: 6,
}

export const guardianTitle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  margin: "0 0 2px",
}

export const guardianText: React.CSSProperties = {
  fontSize: 12.5,
  opacity: 0.65,
  margin: "0 0 10px",
  lineHeight: 1.4,
}

export const errorText = {
  color: "red",
  fontSize: 13,
  marginBottom: 12,
}

export const consentLabel: React.CSSProperties = {
  display: "flex",
  alignItems: "flex-start",
  gap: 8,
  textAlign: "left",
  fontSize: 12.5,
  color: "#666",
  lineHeight: 1.45,
  marginBottom: 16,
  cursor: "pointer",
}

export const consentCheckbox: React.CSSProperties = {
  marginTop: 2,
  width: 16,
  height: 16,
  flexShrink: 0,
  accentColor: "#152F40",
  cursor: "pointer",
}

export const consentLink: React.CSSProperties = {
  color: "#152F40",
  fontWeight: 600,
  textDecoration: "underline",
}

export const btnBase: React.CSSProperties = {
  height: 54,
  borderRadius: 16,
  border: "none",
  fontSize: 16,
  fontWeight: 600,
  width: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 10,
  transition: "background-color 200ms ease, color 200ms ease",
}

// État actif : identique au CTA navy Vivabox.
export const btnActive: React.CSSProperties = {
  ...btnBase,
  background: "#152F40",
  color: "#fff",
  opacity: 1,
}

// État disabled : contraste nettement réduit, pas juste une opacité sur le
// bouton noir — gris clair / texte gris moyen, sans ombre, pour qu'il se
// lise immédiatement comme "pas encore cliquable".
export const btnDisabled: React.CSSProperties = {
  ...btnBase,
  background: "#e4e4e7",
  color: "#9a9a9a",
  opacity: 1,
  cursor: "default",
  boxShadow: "none",
}

// Feuille de confirmation en bas d'écran (OwnerConfirmSheet).
export const sheetOverlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 2000,
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  background: "rgba(0,0,0,0.45)",
}

export const sheetPanel: React.CSSProperties = {
  width: "100%",
  maxWidth: 420,
  background: "#fff",
  borderRadius: "26px 26px 0 0",
  padding: "24px 24px calc(24px + env(safe-area-inset-bottom))",
  textAlign: "center",
}

export const sheetTitle: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 650,
  margin: "0 0 6px",
}

export const sheetText: React.CSSProperties = {
  fontSize: 14,
  color: "#666",
  lineHeight: 1.45,
  margin: "0 0 18px",
}

export const btnOutline: React.CSSProperties = {
  ...btnBase,
  marginTop: 10,
  background: "#fff",
  color: "#152F40",
  border: "1px solid #152F40",
}

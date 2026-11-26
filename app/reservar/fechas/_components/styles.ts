/* ---------- STYLES ---------- */

export const pageWrap: React.CSSProperties = { paddingBottom: 120 }

export const emptyStateWrap: React.CSSProperties = {
  minHeight: "100dvh",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 18,
  padding: 24,
  textAlign: "center",
}

export const emptyStateText: React.CSSProperties = { color: "#666", fontSize: 15 }

export const emptyStateBtn: React.CSSProperties = {
  padding: "14px 24px",
  borderRadius: 14,
  background: "#152F40",
  color: "#fff",
  fontSize: 15,
  fontWeight: 600,
  border: "none",
  cursor: "pointer",
}

export const heroWrapper: React.CSSProperties = {
  position: "relative",
  width: "100%",
  aspectRatio: "16 / 9",
  overflow: "hidden",
}

export const heroGradient: React.CSSProperties = {
  position: "absolute",
  bottom: 0,
  left: 0,
  right: 0,
  height: "55%",
  background: "linear-gradient(to top, rgba(0,0,0,0.7), rgba(0,0,0,0))",
  pointerEvents: "none",
}

export const heroTitle: React.CSSProperties = {
  position: "absolute",
  bottom: 18,
  left: 20,
  right: 20,
  color: "white",
  fontSize: 22,
  fontWeight: 700,
  lineHeight: 1.2,
  pointerEvents: "none",
}

export const pageTitle: React.CSSProperties = {
  margin: "20px 20px 0",
  fontSize: 24,
  fontWeight: 700,
  color: "#152F40",
  letterSpacing: -0.3,
  lineHeight: 1.25,
}

export const intro: React.CSSProperties = {
  padding: "10px 20px 8px",
  fontSize: 19,
  lineHeight: 1.4,
  color: "#666",
  letterSpacing: -0.1,
}

export const introStrong: React.CSSProperties = { color: "#111", fontWeight: 700 }

export const section: React.CSSProperties = {
  margin: "16px 20px 0 20px",
  padding: 20,
  borderRadius: 20,
  border: "1px solid #ECEAE5",
  background: "#fff",
}

export const sectionPrimary: React.CSSProperties = {
  ...section,
  marginTop: 20,
  border: "1px solid #D8D5CE",
}

export const sectionHeaderRow: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }

export const sectionTitle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  fontSize: 19,
  fontWeight: 700,
  color: "#152F40",
  letterSpacing: -0.2,
  margin: 0,
}

export const sectionTitleIcon: React.CSSProperties = { color: "#999", flexShrink: 0 }

export const sectionHeaderRight: React.CSSProperties = { display: "flex", alignItems: "baseline", gap: 12, flexShrink: 0 }

export const counterBadge: React.CSSProperties = { fontSize: 13, fontWeight: 600 }

export const sectionDescription: React.CSSProperties = { fontSize: 13, color: "#8f8f8f", lineHeight: 1.45, marginTop: 6, marginBottom: 12 }

export const inlineTextLink: React.CSSProperties = {
  background: "transparent",
  border: "none",
  padding: "6px 0",
  color: "#111",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
}

export const dateChipsRow: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }

// Ces chips ne sont plus des tabs cliquables : uniquement un rappel visuel
// des fechas choisies. La fecha preferida (index 0) garde son anneau de
// couleur catégorie, seul signal encore porté par ce composant.
export const dateChipStyle = (isPreferred: boolean, color: string): React.CSSProperties => ({
  padding: "9px 15px",
  borderRadius: 999,
  background: isPreferred ? "#152F40" : "#F7F5F2",
  color: isPreferred ? "#fff" : "#666",
  fontSize: 13,
  fontWeight: isPreferred ? 600 : 500,
  whiteSpace: "nowrap",
  boxShadow: isPreferred ? `0 0 0 2px ${color}` : "none",
})

export const hourDateRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 8,
  marginTop: 12,
}

export const hourDateLabel: React.CSSProperties = { fontSize: 13, fontWeight: 600, color: "#444" }

// Encapsule le bouton + son menu : ancre le popover (position absolute) et
// reste au-dessus de hourMenuOverlay (voir ci-dessous) pour que le clic sur
// le bouton d'une autre fecha bascule directement le menu sans passer par un
// premier clic qui ne ferait que fermer l'overlay.
export const hourFieldWrap: React.CSSProperties = { position: "relative", zIndex: 16 }

// Quand son menu est ouvert, une fecha passe devant les fechas suivantes
// (même zIndex 16 sinon) : sur 3 fechas rapprochées, le popover d'une des
// premières déborderait visuellement sous la rangée du dessous sans ça.
export const hourFieldWrapOpen: React.CSSProperties = { zIndex: 20 }

export const hourTrigger: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  padding: "9px 12px",
  borderRadius: 12,
  border: "1px solid #E5E2DB",
  background: "#fff",
  color: "#333",
  fontSize: 13.5,
  fontWeight: 500,
  cursor: "pointer",
}

// Clic n'importe où en dehors du menu pour le refermer — transparent, sous
// hourFieldWrap (zIndex 16) mais au-dessus du reste de la page.
export const hourMenuOverlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 15,
}

export const hourMenuAnchor: React.CSSProperties = {
  position: "absolute",
  right: 0,
  top: "calc(100% + 6px)",
  width: 150,
}

// Scrollbar masquée (voir .vb-hide-scrollbar dans globals.css, même pattern
// que .hero-gallery-track) — le fondu ci-dessous signale qu'il reste des
// heures à faire défiler plutôt que de laisser un bord coupé net.
export const hourMenu: React.CSSProperties = {
  maxHeight: 180,
  overflowY: "auto",
  background: "#fff",
  border: "1px solid #D8D5CE",
  borderRadius: 12,
  boxShadow: "0 8px 20px rgba(0,0,0,0.08)",
}

export const hourMenuItem: React.CSSProperties = {
  padding: "9px 12px",
  fontSize: 13,
  fontWeight: 500,
  color: "#444",
  cursor: "pointer",
}

export const hourMenuItemActive: React.CSSProperties = {
  background: "#F7F5F2",
  color: "#152F40",
  fontWeight: 600,
}

export const hourMenuFade: React.CSSProperties = {
  position: "absolute",
  left: 1,
  right: 1,
  bottom: 1,
  height: 22,
  background: "linear-gradient(to bottom, rgba(255,255,255,0), #fff)",
  borderRadius: "0 0 12px 12px",
  pointerEvents: "none",
}

export const personasMainRow: React.CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 6,
}

export const personasCount: React.CSSProperties = { fontSize: 16, fontWeight: 600, color: "#111" }

export const personasIncluded: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 5,
  fontSize: 12,
  color: "#666",
}

export const extraRow: React.CSSProperties = { marginTop: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }

export const extraBtn: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: "50%",
  border: "1px solid #E5E2DB",
  background: "#fff",
  fontSize: 17,
  fontWeight: 600,
  cursor: "pointer",
}

export const extraCount: React.CSSProperties = { fontSize: 13, fontWeight: 500, minWidth: 130, textAlign: "center", color: "#444" }

export const personasNote: React.CSSProperties = { marginTop: 10, fontSize: 11, color: "#999", textAlign: "center", lineHeight: 1.4 }

export const extraPriceNote: React.CSSProperties = { marginTop: 10, fontSize: 13, fontWeight: 600, color: "#152F40", textAlign: "center" }

export const warnOverlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.25)",
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  zIndex: 2000,
}

export const warnModal: React.CSSProperties = {
  width: "100%",
  maxWidth: 500,
  background: "#fff",
  borderRadius: "28px 28px 0 0",
  padding: "28px 24px 32px",
  textAlign: "center",
}

export const warnIconWrap: React.CSSProperties = {
  width: 48,
  height: 48,
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  margin: "0 auto 16px",
}

export const warnTitle: React.CSSProperties = {
  margin: 0,
  fontSize: 19,
  fontWeight: 700,
  color: "#152F40",
  letterSpacing: -0.2,
}

export const warnBody: React.CSSProperties = {
  margin: "10px 0 22px",
  fontSize: 14,
  color: "#666",
  lineHeight: 1.5,
}

export const warnPrimaryBtn: React.CSSProperties = {
  width: "100%",
  padding: 16,
  borderRadius: 14,
  background: "#152F40",
  color: "#fff",
  fontSize: 15,
  fontWeight: 600,
  border: "none",
  cursor: "pointer",
}

export const warnSecondaryBtn: React.CSSProperties = {
  width: "100%",
  padding: 14,
  marginTop: 10,
  borderRadius: 14,
  background: "transparent",
  color: "#6B7280",
  fontSize: 14,
  fontWeight: 600,
  border: "1px solid #D0D0D0",
  cursor: "pointer",
}

export const cta: React.CSSProperties = {
  margin: "28px 20px 0 20px",
  width: "calc(100% - 40px)",
  padding: 16,
  borderRadius: 14,
  background: "#152F40",
  color: "#fff",
  fontSize: 16,
  fontWeight: 600,
  border: "none",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
}

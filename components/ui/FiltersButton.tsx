import { SlidersHorizontal } from "lucide-react"

/** Bouton rond qui ouvre les filtres, commun à /mapa et /lista. */
export default function FiltersButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Filtros"
      style={{
        width: 38,
        height: 38,
        flexShrink: 0,
        alignSelf: "center",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 0,
        borderRadius: "50%",
        border: "none",
        background: "#152F40",
        color: "#fff",
        boxShadow: "0 6px 18px rgba(0,0,0,0.25)",
        cursor: "pointer",
      }}
    >
      <SlidersHorizontal size={18} aria-hidden="true" />
    </button>
  )
}

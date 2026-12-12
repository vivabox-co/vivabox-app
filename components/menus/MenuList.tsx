import type { MenuOption } from "@/lib/constants/menus"
import MenuCard from "./MenuCard"

// Les menus sur la fiche d'expérience (avant réservation), tous visibles.
export default function MenuList({ menus }: { menus: MenuOption[] }) {
  return (
    <>
      <p style={intro}>Cada persona elige el suyo al reservar.</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {menus.map((menu) => (
          <div key={menu.id} style={box}>
            <MenuCard menu={menu} iconSize={88} />
          </div>
        ))}
      </div>
      <p style={footNote}>La cocina trabaja con productos de temporada: algún ingrediente puede cambiar.</p>
    </>
  )
}

const intro: React.CSSProperties = { margin: "0 0 12px", fontSize: 13, color: "#6B7280", lineHeight: 1.45 }
const box: React.CSSProperties = { border: "1px solid #ECEAE5", borderRadius: 16, background: "#fff", padding: 14, color: "#152F40" }
const footNote: React.CSSProperties = { margin: "10px 0 0", fontSize: 12, color: "#6B7280", lineHeight: 1.45 }

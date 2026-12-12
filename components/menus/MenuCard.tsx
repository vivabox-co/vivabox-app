import { mainDish, otherCourses, type MenuOption } from "@/lib/constants/menus"
import MenuCourses from "./MenuCourses"
import MenuIcon from "./MenuIcon"

// Contenu d'une carte de menu : dessin et plat principal, puis le reste.
// `compact` (panneau de choix) : les quatre menus doivent tenir sur un téléphone.
export default function MenuCard({ menu, iconSize, compact }: { menu: MenuOption; iconSize: number; compact?: boolean }) {
  const others = otherCourses(menu)
  return (
    <>
      <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <MenuIcon icon={menu.icon} size={iconSize} />
        <span style={{ minWidth: 0 }}>
          <span style={name}>Menú {menu.label.toLowerCase()}</span>
          <span style={main}>{mainDish(menu)}</span>
        </span>
      </span>
      {others.length > 0 &&
        (compact ? (
          <span style={restCompact}>
            {others.map((c, i) => (
              <span key={i} style={{ display: "block" }}>
                {c.label && <b style={{ color: "#6B7280" }}>{c.label} · </b>}
                {c.text}
              </span>
            ))}
          </span>
        ) : (
          <span style={rest}>
            <MenuCourses courses={others} />
          </span>
        ))}
    </>
  )
}

const name: React.CSSProperties = { display: "block", fontSize: 15.5, fontWeight: 800 }
const main: React.CSSProperties = { display: "block", fontSize: 13.5, lineHeight: 1.35, marginTop: 3, color: "#222" }
const rest: React.CSSProperties = { display: "block", borderTop: "1px solid #F0ECE4", marginTop: 8, paddingTop: 8 }
const restCompact: React.CSSProperties = { ...rest, marginTop: 6, paddingTop: 5, fontSize: 12, lineHeight: 1.35, color: "#444" }

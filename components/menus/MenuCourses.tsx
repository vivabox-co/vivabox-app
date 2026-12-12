import type { MenuCourse } from "@/lib/constants/menus"

export default function MenuCourses({ courses }: { courses: MenuCourse[] }) {
  return (
    <span style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13.5, lineHeight: 1.4, color: "#333" }}>
      {courses.map((c, i) => (
        <span key={i} style={{ display: "flex", gap: 10 }}>
          {c.label && <span style={label}>{c.label}</span>}
          <span>{c.text}</span>
        </span>
      ))}
    </span>
  )
}

const label: React.CSSProperties = {
  width: 56,
  flexShrink: 0,
  color: "#6B7280",
  fontSize: 11,
  fontWeight: 700,
  textTransform: "uppercase",
  paddingTop: 2,
}

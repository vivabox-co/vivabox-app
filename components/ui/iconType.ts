import type { ComponentType, CSSProperties } from "react"

// Type commun pour les icônes passées en prop (lucide, phosphor, tabler…).
export type IconType = ComponentType<{
  size?: number | string
  strokeWidth?: number | string
  style?: CSSProperties
  color?: string
}>

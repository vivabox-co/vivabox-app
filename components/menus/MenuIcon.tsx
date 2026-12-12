// Dessin de l'ingrédient principal d'un menu (aplats, sans fond). La clé vient
// du champ `icon` du catalogue ; une clé inconnue ou absente ne dessine rien.
const round = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const

const ICONS: Record<string, React.ReactNode> = {
  champinon: (
    <>
      <path d="M47 58C48 76 40 92 44 102C50 110 70 110 76 102C80 92 72 76 73 58Z" fill="#F1E3C8" />
      <path d="M14 62C14 30 38 16 60 16C82 16 106 30 106 62C92 70 28 70 14 62Z" fill="#A0673B" />
      <path d="M30 40C38 29 50 24 62 24" stroke="#C99468" strokeWidth="5" {...round} />
      <path d="M52 78C50 88 49 94 50 99" stroke="#D9C39C" strokeWidth="2.5" {...round} />
    </>
  ),
  pilon: (
    <g transform="translate(60 60)">
      <path d="M14 6L34 27C30 33 33 40 40 40C41 47 50 49 54 43C58 37 55 30 48 31C48 29 45 26 41 27L22-2Z" fill="#F3E7CE" />
      <path d="M-44-20C-40-46-6-52 14-34C30-20 30-6 24 8C20 16 14 22 8 18C-4 12-16 16-30 8C-42 2-46-8-44-20Z" fill="#C8742C" />
      <path d="M-33-26C-26-36-14-39-4-36" stroke="#E7A456" strokeWidth="5" {...round} />
      <path d="M-24-6L-8-14M-12 4L4-5" stroke="#8C4713" strokeWidth="3" {...round} />
    </g>
  ),
  chuleta: (
    <g transform="translate(60 60)">
      <path d="M-2 4L40-46C38-54 48-58 51-51C58-52 59-42 52-41L10 14Z" fill="#F3E7CE" />
      <path d="M-44 18C-48-4-26-14-10-6C6-4 18 6 16 22C14 40-6 48-22 42C-34 40-42 30-44 18Z" fill="#8E3B28" />
      <path d="M-34 18C-36 6-22 2-12 6C0 8 6 16 2 26C-2 36-16 38-24 33C-30 30-34 24-34 18Z" fill="#C9605A" />
      <path d="M-28 18C-20 14-16 22-8 18M-22 28C-16 26-12 30-8 28" stroke="#F0C4B8" strokeWidth="2" {...round} />
    </g>
  ),
  tajada: (
    <g transform="translate(60 62)">
      <path d="M-48-6L-42 22C-20 34 6 22 24 28C36 32 46 26 50 14L48-14Z" fill="#3A1A10" />
      <path d="M-48-6C-44-26-22-30-2-24C16-18 34-34 46-24C52-18 52-14 48-10C40 2 26-2 10 4C-10 10-34 8-48-6Z" fill="#C97866" />
      <path d="M-39-8C-34-20-18-22-2-17C14-12 32-26 42-18C44-14 36-8 24-8C10-8-6 2-20 1C-30 1-38-2-39-8Z" fill="#96503C" />
      <path d="M-32-9C-22-13-14-12-6-10M-26-3C-14-6-4-2 8-7M6-13C16-15 24-20 34-18" stroke="#E9C2A0" strokeWidth="2.2" {...round} />
      <path d="M-44 8C-24 20 4 8 24 14C34 17 42 14 48 6" stroke="#F0DDB4" strokeWidth="3.5" {...round} />
    </g>
  ),
}

export default function MenuIcon({ icon, size }: { icon: string | undefined; size: number }) {
  if (!icon || !Object.hasOwn(ICONS, icon)) return null
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 120 120" style={{ display: "block", flexShrink: 0 }}>
      {ICONS[icon]}
    </svg>
  )
}

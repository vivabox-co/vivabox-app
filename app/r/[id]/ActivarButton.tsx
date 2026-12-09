"use client"

import { useRouter } from "next/navigation"
import { CODE_PREFILL_KEY, NAME_PREFILL_KEY, splitName } from "@/lib/utils/regaloPrefill"

type Props = {
  code: string
  recipientName: string
  className?: string
  style?: React.CSSProperties
}

// Mène directement au formulaire, code et nom déjà remplis. Sans JavaScript ou
// sans sessionStorage, le href garde l'ancien parcours (/activar?code=…).
export default function ActivarButton({ code, recipientName, className, style }: Props) {
  const router = useRouter()

  const handleClick = (e: React.MouseEvent) => {
    try {
      sessionStorage.setItem(CODE_PREFILL_KEY, code)
      sessionStorage.setItem(NAME_PREFILL_KEY, JSON.stringify(splitName(recipientName)))
    } catch {
      return
    }
    e.preventDefault()
    router.push("/activar/datos")
  }

  return (
    <a href={`/activar?code=${encodeURIComponent(code)}`} onClick={handleClick} className={className} style={style}>
      Activar mi Vivabox
    </a>
  )
}

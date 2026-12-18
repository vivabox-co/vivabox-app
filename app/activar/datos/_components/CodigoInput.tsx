"use client"

import { useLayoutEffect, useRef } from "react"
import { CODE_PREFIX } from "./shared"
import { inputCode } from "./styles"

// Format réel généré au checkout (site vitrine, generateActivationCode.ts) :
// "VIVA" + 8 caractères — affiché ici en "VIVA-XXXX-XXXX" (juste pour la
// lisibilité ; normalizeCode() enlève les tirets avant la comparaison).
//
// Reconstruit toujours la valeur depuis les seuls caractères alphanumériques
// saisis, en retirant toute occurrence du préfixe "VIVA" en tête (même
// répétée). Ça rend la fonction idempotente et évite toute duplication du
// préfixe, quelle que soit la façon dont le champ a été modifié (backspace,
// sélection, collage d'un code avec ou sans préfixe, etc.).
export function formatCode(value: string) {
  const alnum = value.toUpperCase().replace(/[^A-Z0-9]/g, "")
  if (!alnum) return ""

  let suffix = alnum
  while (suffix.startsWith("VIVA")) {
    suffix = suffix.slice(4)
  }
  suffix = suffix.slice(0, 8)

  const parts = suffix.match(/.{1,4}/g) || []
  return CODE_PREFIX + parts.join("-")
}

// Champ "Código Vivabox" : le préfixe "VIVA-" est une partie fixe du champ,
// jamais supprimable ni éditable — seule la partie qui suit l'est. On laisse
// `formatCode` reconstruire la valeur à chaque frappe (cause racine du bug
// de duplication), et on empêche en plus, au niveau du curseur, que
// backspace/delete/sélection ne mordent sur le préfixe : ça évite l'aller-
// retour "VIVA" <-> "VIVA-" et garde un comportement naturel au clavier
// mobile (Android compris).
export function CodigoInput({
  value,
  onChange,
  trailing,
}: {
  value: string
  onChange: (value: string) => void
  trailing?: React.ReactNode
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  // Position à restaurer après le prochain re-render déclenché par un
  // changement de `value` (voir useLayoutEffect ci-dessous) : quand React
  // pose une valeur re-formatée sur le champ contrôlé, le navigateur ne
  // replace pas forcément le curseur à la fin tout seul — sans ça, il peut
  // rester "coincé" à l'intérieur du préfixe après la frappe suivante.
  const pendingCaretRef = useRef<number | null>(null)

  useLayoutEffect(() => {
    if (pendingCaretRef.current === null) return
    const pos = pendingCaretRef.current
    pendingCaretRef.current = null
    inputRef.current?.setSelectionRange(pos, pos)
  }, [value])

  const clampCursor = () => {
    const el = inputRef.current
    if (!el || !value) return

    const min = CODE_PREFIX.length
    const start = el.selectionStart ?? min
    const end = el.selectionEnd ?? min

    if (start < min || end < min) {
      const pos = Math.max(min, end)
      el.setSelectionRange(pos, pos)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = formatCode(e.target.value)
    pendingCaretRef.current = next.length
    onChange(next)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!value || (e.key !== "Backspace" && e.key !== "Delete")) return

    const el = e.currentTarget
    const min = CODE_PREFIX.length
    const start = el.selectionStart ?? 0
    const end = el.selectionEnd ?? 0

    if (start === end) {
      // Curseur collé au bord du préfixe : rien à effacer de ce côté-là.
      if (e.key === "Backspace" && start <= min) e.preventDefault()
      if (e.key === "Delete" && start < min) e.preventDefault()
      return
    }

    if (start < min) {
      // La sélection empiète sur le préfixe (ex. sélection totale) : on
      // efface uniquement la partie éditable plutôt que de laisser le
      // navigateur toucher à "VIVA-".
      e.preventDefault()
      const next = formatCode(CODE_PREFIX)
      pendingCaretRef.current = next.length
      onChange(next)
    }
  }

  const field = (
    <input
      ref={inputRef}
      value={value}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onSelect={clampCursor}
      onClick={clampCursor}
      onFocus={clampCursor}
      onKeyUp={clampCursor}
      placeholder="VIVA-XXXX-XXXX"
      style={trailing ? { ...inputCode, paddingLeft: 46, paddingRight: 46 } : inputCode}
    />
  )

  if (!trailing) return field

  // `trailing` (icône de scan) se pose dans le champ, à droite ; le padding
  // symétrique garde le code centré.
  return (
    <div style={{ position: "relative" }}>
      {field}
      {trailing}
    </div>
  )
}

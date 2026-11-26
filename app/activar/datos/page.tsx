"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useUI } from "@/components/ui/UIContext"
import { prefersReducedMotion } from "@/lib/utils/prefersReducedMotion"
import { useNextCardMinHeight } from "@/components/ui/useNextCardMinHeight"
import { ActivatedCard } from "@/app/activacion-completa/page"
import { LEGAL_TERMS_PATH, LEGAL_PRIVACY_PATH } from "@/lib/constants/legal"
import { toIsoBirthDate, isMinorBirthDate } from "@/lib/utils/age"

type BirthParts = { dia: string; mes: string; anio: string }
const EMPTY_BIRTH: BirthParts = { dia: "", mes: "", anio: "" }
const NOOP_CHANGE = () => {}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Un peu plus douce pour le dernier saut (vers "Tu regalo está activo"),
// comme pour les autres transitions de ce flow (voir app/activar/page.tsx).
const CARD_TRANSITION_MS = 600

// Réponse JSON des routes d'activation/vérification (forme souple : on lit success/error/data.token).
type ApiResult = { success?: boolean; error?: string; data?: { token?: string; codigo?: string } } | null

export default function DatosPage() {
  const router = useRouter()
  const { setHideNav } = useUI()

  const [nombre, setNombre] = useState("")
  const [apellido, setApellido] = useState("")
  const [email, setEmail] = useState("")
  const [codigo, setCodigo] = useState("")
  const [birth, setBirth] = useState<BirthParts>({ dia: "", mes: "", anio: "" })
  const [guardianNombre, setGuardianNombre] = useState("")
  const [guardianEmail, setGuardianEmail] = useState("")
  const [aceptaTerminos, setAceptaTerminos] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const { ref: nextCardRef, minHeight: nextCardMinHeight } = useNextCardMinHeight(leaving)

  useEffect(() => {
    setHideNav(true)
    return () => setHideNav(false)
  }, [])

  // Code pré-rempli depuis un lien/QR de e-ticket (voir ActivarWelcome). Reste
  // en sessionStorage le temps de la session, sans toucher aux autres champs.
  useEffect(() => {
    const prefill = sessionStorage.getItem(CODE_PREFILL_KEY)
    if (prefill) setCodigo(formatCode(prefill))
  }, [])

  const goToActivacionCompleta = () => {
    if (prefersReducedMotion()) {
      router.push("/activacion-completa")
      return
    }

    // L'aperçu de ActivatedCard (ci-dessous, vb-activation-card-next) va
    // jouer l'animation complète du check pendant ce slide. Ce flag évite
    // qu'elle soit rejouée depuis zéro quand /activacion-completa monte sa
    // propre instance juste après (voir instantCheck côté cette page).
    sessionStorage.removeItem(CODE_PREFILL_KEY)
    sessionStorage.setItem("vb_check_preview_played", "1")
    setLeaving(true)
    setTimeout(() => router.push("/activacion-completa"), CARD_TRANSITION_MS)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!codigo.trim() || !nombre.trim() || !apellido.trim() || !email.trim()) {
      setError("Completa todos los datos")
      return
    }

    // La date peut rester vide : quelqu'un qui se reconnecte avec un code déjà
    // activé n'en a pas besoin (le serveur la réclame seulement pour une
    // première activation, voir INVALID_BIRTHDATE). Partiellement remplie ou
    // impossible, en revanche, elle est refusée ici.
    const birthEmpty = !birth.dia && !birth.mes && !birth.anio
    const birthIso = toIsoBirthDate(birth.dia, birth.mes, birth.anio)
    if (!birthEmpty && !birthIso) {
      setError("Revisa tu fecha de nacimiento")
      return
    }
    const minor = birthIso !== null && isMinorBirthDate(birthIso)
    if (minor && (guardianNombre.trim().length < 2 || !EMAIL_RE.test(guardianEmail.trim()))) {
      setError("Completa los datos del adulto responsable")
      return
    }

    if (!aceptaTerminos) {
      setError("Debes aceptar los Términos y la Política de Datos")
      return
    }

    const nombreCompleto = `${nombre.trim()} ${apellido.trim()}`.trim()

    setLoading(true)
    setError("")

    try {
      // 1. Appeler activate_code (première activation ou vérification)
      const activateRes = await fetch("/api/activate_code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo,
          nombre: nombreCompleto,
          email,
          aceptaTerminos,
          ...(birthIso ? { fechaNacimiento: birthIso } : {}),
          // Seulement si la date indique un mineur : sinon aucun champ adulte
          // n'est envoyé (ni même visible).
          ...(minor ? { guardianNombre: guardianNombre.trim(), guardianEmail: guardianEmail.trim() } : {}),
        }),
      })

      let activateData: ApiResult = null
      try {
        activateData = await activateRes.json()
      } catch (parseError) {
        console.error("JSON PARSE ERROR:", parseError)
        setError("Error inesperado del servidor")
        setLoading(false)
        return
      }

      console.log("=== ACTIVATE RES FULL ===", activateRes.status, activateRes.statusText)
console.log("activateData received:", activateData)
console.log("activateData.success:", activateData?.success)
console.log("activateData.data?.token:", activateData?.data?.token)
console.log("activateData.error:", activateData?.error)

      // Cas 1 : première activation réussie avec token
      if (activateData?.success && activateData?.data?.token) {
        sessionStorage.setItem("vb_session", activateData.data.token)
        sessionStorage.setItem("vb_codigo", activateData.data.codigo ?? codigo)
        goToActivacionCompleta()
        return
      }

      // Cas 2 : code déjà activé -> on tente verify_access
      if (activateData?.error === "ALREADY_ACTIVATED") {
        const verifyRes = await fetch("/api/verify_access", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ codigo, email }),
        })
        let verifyData: ApiResult = null
        try {
          verifyData = await verifyRes.json()
        } catch (parseError) {
          console.error("JSON PARSE ERROR:", parseError)
          setError("Error inesperado del servidor")
          setLoading(false)
          return
        }
        if (verifyData?.success && verifyData?.data?.token) {
          sessionStorage.setItem("vb_session", verifyData.data.token)
          sessionStorage.setItem("vb_codigo", verifyData.data.codigo ?? codigo)
          goToActivacionCompleta()
          return
        } else {
          const errorCode = verifyData?.error || "ACCESS_DENIED"
          setError(mapError(errorCode))
          setLoading(false)
          return
        }
      }

      // Cas 3 : autre erreur
      const errorCode = activateData?.error || "UNKNOWN"
      setError(mapError(errorCode))
      setLoading(false)

    } catch (err) {
      console.error("NETWORK ERROR:", err)
      setError("Error de conexión, intenta de nuevo")
      setLoading(false)
    }
  }

  return (
    <div style={container}>

      {/* BACKGROUND */}
      <div style={bgImage} />
      <div style={bgOverlay} />

      {/* CONTENT */}
      <div style={centerWrap}>
        {/* L'écran suivant ("Tu regalo está activo", app/activacion-completa/page.tsx)
            n'a pas de logo au-dessus de sa carte — celui-ci est déjà présent à
            l'intérieur (icône "Elegís"). On le fait donc disparaître en fondu, en
            même temps que glisse la carte, pour qu'il ait déjà totalement disparu
            (opacité + espace) au moment où la navigation vers cette page suivante
            se produit. Sans ça, il reste affiché jusqu'au bout puis disparaît d'un
            coup au changement de page, ce qui fait "sauter" la carte vers le haut. */}
        <img
          src="/logo/LogoVivaboxSVG.svg"
          alt="Vivabox"
          style={{ ...logo, ...(leaving ? logoLeaving : {}) }}
        />

        <div
          style={{
            "--vb-activation-duration": `${CARD_TRANSITION_MS}ms`,
            minHeight: nextCardMinHeight ? `${nextCardMinHeight}px` : undefined,
          } as React.CSSProperties}
          className="vb-activation-viewport"
        >
          {/* Carte actuelle : reste en flux normal (donne sa hauteur au
              viewport) et glisse en entier vers la gauche à la sortie. */}
          <div
            className="vb-activation-card-current"
            style={{
              transform: leaving ? "translateX(-100%)" : "translateX(0)",
              opacity: leaving ? 0.92 : 1,
            }}
          >
            <DatosCardBody
              codigo={codigo}
              nombre={nombre}
              apellido={apellido}
              email={email}
              birth={birth}
              onBirthChange={setBirth}
              guardianNombre={guardianNombre}
              guardianEmail={guardianEmail}
              onGuardianNombreChange={setGuardianNombre}
              onGuardianEmailChange={setGuardianEmail}
              aceptaTerminos={aceptaTerminos}
              error={error}
              loading={loading}
              disabled={leaving}
              onCodigoChange={setCodigo}
              onNombreChange={setNombre}
              onApellidoChange={setApellido}
              onEmailChange={setEmail}
              onAceptaTerminosChange={setAceptaTerminos}
              onSubmit={handleSubmit}
            />
          </div>

          {/* Carte suivante : montée déjà entièrement construite (aperçu
              statique de l'écran "Tu regalo está activo", non interactif)
              et glisse depuis la droite en même temps que l'autre sort.
              ref mesuré par useNextCardMinHeight pour agrandir le viewport
              si elle est plus haute que la carte actuelle. */}
          {leaving && (
            <div className="vb-activation-card-next" ref={nextCardRef} aria-hidden="true">
              <ActivatedCard onFinish={() => {}} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ============================= */
/* CARTE (contenu) — exportée : réutilisée telle quelle par
   app/activar/page.tsx comme aperçu de la carte "suivante" pendant la
   transition État 1 → État 2. */
/* ============================= */

type DatosCardBodyProps = {
  codigo: string
  nombre: string
  apellido: string
  email: string
  // Optionnels : ActivarWelcome monte cette carte en aperçu statique, sans
  // aucun de ces champs en état.
  birth?: BirthParts
  onBirthChange?: (value: BirthParts) => void
  guardianNombre?: string
  guardianEmail?: string
  onGuardianNombreChange?: (value: string) => void
  onGuardianEmailChange?: (value: string) => void
  aceptaTerminos: boolean
  error: string
  loading: boolean
  disabled?: boolean
  onCodigoChange: (value: string) => void
  onNombreChange: (value: string) => void
  onApellidoChange: (value: string) => void
  onEmailChange: (value: string) => void
  onAceptaTerminosChange: (value: boolean) => void
  onSubmit: (e: React.FormEvent) => void
}

export function DatosCardBody({
  codigo,
  nombre,
  apellido,
  email,
  birth = EMPTY_BIRTH,
  onBirthChange = NOOP_CHANGE,
  guardianNombre = "",
  guardianEmail = "",
  onGuardianNombreChange = NOOP_CHANGE,
  onGuardianEmailChange = NOOP_CHANGE,
  aceptaTerminos,
  error,
  loading,
  disabled,
  onCodigoChange,
  onNombreChange,
  onApellidoChange,
  onEmailChange,
  onAceptaTerminosChange,
  onSubmit,
}: DatosCardBodyProps) {
  // Le CTA doit rester visuellement "mort" (fond gris clair, texte gris) tant
  // que le formulaire n'est pas complet, pas juste légèrement assombri — les
  // styles inline (btnActive/btnDisabled) portent chacun leur propre couleur
  // et l'emportent sur .vb-btn-primary:disabled (opacity), qu'on neutralise
  // donc explicitement dans les deux variantes ci-dessous.
  const birthIso = toIsoBirthDate(birth.dia, birth.mes, birth.anio)
  // Le bloc "adulto responsable" n'existe que si la date saisie, complète et
  // valide, indique un mineur — jamais affiché (ni exigé) autrement.
  const isMinor = birthIso !== null && isMinorBirthDate(birthIso)
  const birthInvalid =
    birth.anio.length === 4 && birth.dia !== "" && birth.mes !== "" && birthIso === null
  const formComplete = isFormComplete(codigo, nombre, apellido, email, aceptaTerminos, birthIso !== null || (!birth.dia && !birth.mes && !birth.anio), isMinor, guardianNombre, guardianEmail)
  const ctaEnabled = formComplete && !loading && !disabled

  return (
    <div style={cardSoft}>

      <h1 style={h1}>Activemos tu experiencia</h1>

      <form onSubmit={onSubmit}>

        {/* CODE */}
        <div style={section}>
          <p style={label}>Código Vivabox</p>

          <CodigoInput value={codigo} onChange={onCodigoChange} />

          <p style={helper}>Está dentro de tu cajita</p>
        </div>

        {/* NOMBRE + APELLIDO — même ligne, ~50/50, comme demandé pour ne pas
            reprendre l'ancien champ unique "Nombre y apellido". */}
        <div style={nameRow}>
          <input
            value={nombre}
            onChange={(e) => onNombreChange(e.target.value)}
            placeholder="Nombre"
            style={inputHalf}
          />

          <input
            value={apellido}
            onChange={(e) => onApellidoChange(e.target.value)}
            placeholder="Apellido"
            style={inputHalf}
          />
        </div>

        {/* EMAIL */}
        <input
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder="Tu email"
          type="email"
          style={input}
        />

        {/* FECHA DE NACIMIENTO — sans mention d'âge minimum. Seule une date
            indiquant un mineur fait apparaître le bloc "adulto" ci-dessous. */}
        <p style={dateLabel}>Fecha de nacimiento</p>
        <BirthInput value={birth} onChange={onBirthChange} invalid={birthInvalid} disabled={disabled} />
        {birthInvalid && <p style={dateError}>Esa fecha no existe. Revísala.</p>}

        {isMinor && (
          <div style={guardianBox}>
            <p style={guardianTitle}>Con el visto bueno de un adulto</p>
            <p style={guardianText}>Escribe los datos de tu mamá, papá o tutor/a.</p>
            <input
              value={guardianNombre}
              onChange={(e) => onGuardianNombreChange(e.target.value)}
              placeholder="Nombre del adulto"
              autoComplete="off"
              disabled={disabled}
              style={input}
            />
            <input
              value={guardianEmail}
              onChange={(e) => onGuardianEmailChange(e.target.value)}
              placeholder="Email del adulto"
              type="email"
              autoComplete="off"
              disabled={disabled}
              style={{ ...input, marginBottom: 0 }}
            />
          </div>
        )}

        {/* REASSURANCE */}
        <p style={included}>Tu experiencia ya está incluida</p>

        {/* CONSENTIMIENTO — requis pour activer le CTA (voir formComplete).
            Liens ouverts dans un nouvel onglet pour ne pas perdre le
            formulaire en cours de saisie. */}
        <label style={consentLabel}>
          <input
            type="checkbox"
            checked={aceptaTerminos}
            onChange={(e) => onAceptaTerminosChange(e.target.checked)}
            disabled={disabled}
            style={consentCheckbox}
          />
          <span>
            {isMinor
              ? "Soy su mamá, papá o tutor/a, autorizo su participación y acepto los "
              : "He leído y acepto los "}
            <a href={LEGAL_TERMS_PATH} target="_blank" rel="noreferrer" style={consentLink}>
              Términos y Condiciones
            </a>{" "}
            y la{" "}
            <a href={LEGAL_PRIVACY_PATH} target="_blank" rel="noreferrer" style={consentLink}>
              Política de Tratamiento de Datos
            </a>
            {isMinor ? " en su nombre" : ""}
          </span>
        </label>

        {error && <p style={errorText}>{error}</p>}

        <button
          type="submit"
          className="vb-btn-primary"
          style={ctaEnabled ? btnActive : btnDisabled}
          disabled={!ctaEnabled}
        >
          {loading ? (
            <>
              <span className="vb-spinner-light" />
              Activando...
            </>
          ) : (
            "Activar mi regalo"
          )}
        </button>

      </form>

    </div>
  )
}

/* ============================= */
/* HELPERS */
/* ============================= */

const CODE_PREFIX = "VIVA-"
const CODE_PREFILL_KEY = "vb_codigo_prefill"

// Format réel généré au checkout (site vitrine, generateActivationCode.ts) :
// "VIVA" + 8 caractères — affiché ici en "VIVA-XXXX-XXXX" (juste pour la
// lisibilité ; normalizeCode() enlève les tirets avant la comparaison).
//
// Reconstruit toujours la valeur depuis les seuls caractères alphanumériques
// saisis, en retirant toute occurrence du préfixe "VIVA" en tête (même
// répétée). Ça rend la fonction idempotente et évite toute duplication du
// préfixe, quelle que soit la façon dont le champ a été modifié (backspace,
// sélection, collage d'un code avec ou sans préfixe, etc.).
function formatCode(value: string) {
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
function CodigoInput({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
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

  return (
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
      style={inputCode}
    />
  )
}

// Fecha de nacimiento en 3 champs numériques JJ / MM / AAAA : le passage au
// champ suivant est automatique dès qu'un champ est plein.
function BirthInput({
  value,
  onChange,
  invalid,
  disabled,
}: {
  value: BirthParts
  onChange: (value: BirthParts) => void
  invalid: boolean
  disabled?: boolean
}) {
  const mesRef = useRef<HTMLInputElement>(null)
  const anioRef = useRef<HTMLInputElement>(null)

  const field = (key: keyof BirthParts, max: number, placeholder: string, next?: React.RefObject<HTMLInputElement | null>) => (
    <input
      ref={key === "mes" ? mesRef : key === "anio" ? anioRef : undefined}
      value={value[key]}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, max)
        onChange({ ...value, [key]: digits })
        if (digits.length === max && next?.current) next.current.focus()
      }}
      placeholder={placeholder}
      inputMode="numeric"
      autoComplete={key === "dia" ? "bday-day" : key === "mes" ? "bday-month" : "bday-year"}
      aria-label={key === "dia" ? "Día" : key === "mes" ? "Mes" : "Año"}
      disabled={disabled}
      style={{
        ...input,
        marginBottom: 0,
        textAlign: "center",
        minWidth: 0,
        ...(invalid ? { border: "1px solid #d92d20" } : {}),
      }}
    />
  )

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.6fr", gap: 10, marginBottom: 12 }}>
      {field("dia", 2, "DD", mesRef)}
      {field("mes", 2, "MM", anioRef)}
      {field("anio", 4, "AAAA")}
    </div>
  )
}

// Habilita el CTA solo cuando los campos obligatorios están completos (y, si
// la fecha indica un menor, los datos del adulto responsable).
// Para nombre/apellido, alcanza con una valeur réelle (pas de longueur
// minimale arbitraire) : la contrainte forte porte sur le code et l'email.
function isFormComplete(
  codigo: string,
  nombre: string,
  apellido: string,
  email: string,
  aceptaTerminos: boolean,
  birthValid: boolean,
  isMinor: boolean,
  guardianNombre: string,
  guardianEmail: string
) {
  const codeChars = codigo.replace(/[^A-Z0-9]/g, "")
  const codeComplete = codeChars.length >= 12 // "VIVA" + 8 caracteres
  const nombreComplete = nombre.trim().length > 0
  const apellidoComplete = apellido.trim().length > 0
  const emailValid = EMAIL_RE.test(email.trim())
  const guardianComplete = !isMinor || (guardianNombre.trim().length >= 2 && EMAIL_RE.test(guardianEmail.trim()))

  return codeComplete && nombreComplete && apellidoComplete && emailValid && birthValid && guardianComplete && aceptaTerminos
}

function mapError(code: string) {
  switch (code) {
    case "INVALID":
      return "Este código no es válido"
    case "EXPIRED":
      return "Este código ya expiró"
    case "NOT_AVAILABLE":
      return "Este código no está disponible"
    case "ALREADY_ACTIVATED":
      return "Este código ya fue activado"
    case "INVALID_EMAIL":
      return "Email inválido"
    case "INVALID_INPUT":
      return "Completa todos los datos"
    case "CONSENT_REQUIRED":
      return "Debes aceptar los Términos y la Política de Datos"
    case "INVALID_BIRTHDATE":
      return "Ingresa tu fecha de nacimiento"
    case "GUARDIAN_REQUIRED":
      return "Completa los datos del adulto responsable"
    case "INVALID_GUARDIAN_EMAIL":
      return "El email del adulto no es válido"
    case "GUARDIAN_SAME_EMAIL":
      return "El email del adulto debe ser distinto al tuyo"
    case "INCONSISTENT_STATE":
      return "Hubo un problema con el código. Escríbenos."
    case "EMAIL_MISMATCH":
      return "El email no coincide con el beneficiario registrado"
    case "NOT_ACTIVATED":
      return "El código no está activado"
    default:
      return "No pudimos activar tu regalo"
  }
}

/* ============================= */
/* STYLES */
/* ============================= */

const container: React.CSSProperties = {
  minHeight: "100dvh",
  position: "relative",
  overflow: "hidden",
}

const bgImage: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  backgroundImage: "url('/image/image_welcome.webp')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  transform: "scale(1.05)",
  zIndex: 0,
}

const bgOverlay: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  backdropFilter: "blur(6px)",
  background: "rgba(255,255,255,0.25)",
  zIndex: 1,
}

const logo: React.CSSProperties = {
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
const logoLeaving: React.CSSProperties = {
  opacity: 0,
  maxHeight: 0,
  marginBottom: 0,
}

const centerWrap: React.CSSProperties = {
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

const cardSoft: React.CSSProperties = {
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

const h1 = {
  fontSize: 26,
  fontWeight: 650,
  marginBottom: 25,
}

const section = {
  marginBottom: 16,
}

const label = {
  fontSize: 14,
  opacity: 0.7,
  marginBottom: 6,
}

const helper = {
  fontSize: 12,
  opacity: 0.6,
  marginTop: 4,
}

const included = {
  fontSize: 14,
  color: "#1f7a3a",
  marginTop: 6,
  marginBottom: 26,
  fontWeight: 500,
}

const input: React.CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  marginBottom: 12,
  borderRadius: 12,
  border: "1px solid #ddd",
  fontSize: 15,
}

const inputCode: React.CSSProperties = {
  ...input,
  marginBottom: 0,
  textAlign: "center",
  letterSpacing: "2px",
  fontWeight: 600,
}

// Nombre + Apellido sur une même ligne, ~50/50 avec un petit gap — minWidth:0
// empêche un input flex de forcer la ligne à déborder de la card.
const nameRow: React.CSSProperties = {
  display: "flex",
  gap: 10,
  marginBottom: 12,
}

const inputHalf: React.CSSProperties = {
  ...input,
  width: "auto",
  flex: 1,
  minWidth: 0,
  marginBottom: 0,
}

const dateLabel: React.CSSProperties = {
  fontSize: 13,
  opacity: 0.7,
  textAlign: "left",
  margin: "4px 0 6px",
}

const dateError: React.CSSProperties = {
  color: "#d92d20",
  fontSize: 12.5,
  textAlign: "left",
  margin: "-4px 0 12px",
}

const guardianBox: React.CSSProperties = {
  textAlign: "left",
  borderTop: "1px solid rgba(0,0,0,0.08)",
  paddingTop: 14,
  marginTop: 4,
  marginBottom: 6,
}

const guardianTitle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  margin: "0 0 2px",
}

const guardianText: React.CSSProperties = {
  fontSize: 12.5,
  opacity: 0.65,
  margin: "0 0 10px",
  lineHeight: 1.4,
}

const errorText = {
  color: "red",
  fontSize: 13,
  marginBottom: 12,
}

const consentLabel: React.CSSProperties = {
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

const consentCheckbox: React.CSSProperties = {
  marginTop: 2,
  width: 16,
  height: 16,
  flexShrink: 0,
  accentColor: "#152F40",
  cursor: "pointer",
}

const consentLink: React.CSSProperties = {
  color: "#152F40",
  fontWeight: 600,
  textDecoration: "underline",
}

const btnBase: React.CSSProperties = {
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
const btnActive: React.CSSProperties = {
  ...btnBase,
  background: "#152F40",
  color: "#fff",
  opacity: 1,
}

// État disabled : contraste nettement réduit, pas juste une opacité sur le
// bouton noir — gris clair / texte gris moyen, sans ombre, pour qu'il se
// lise immédiatement comme "pas encore cliquable".
const btnDisabled: React.CSSProperties = {
  ...btnBase,
  background: "#e4e4e7",
  color: "#9a9a9a",
  opacity: 1,
  cursor: "default",
  boxShadow: "none",
}

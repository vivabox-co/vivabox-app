"use client"

import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { useUI } from "@/components/ui/UIContext"
import { prefersReducedMotion } from "@/lib/utils/prefersReducedMotion"
import { useNextCardMinHeight } from "@/components/ui/useNextCardMinHeight"
import { ActivatedCard } from "@/app/activacion-completa/page"
import { toIsoBirthDate, isMinorBirthDate } from "@/lib/utils/age"
import { BirthParts, EMAIL_RE, CARD_TRANSITION_MS, CODE_PREFILL_KEY, NAME_PREFILL_KEY } from "./_components/shared"
import { formatCode } from "./_components/CodigoInput"
import { mapError } from "./_components/formHelpers"
import { DatosCardBody } from "./_components/DatosCardBody"
import { container, bgImage, bgOverlay, logo, logoRowWrap, logoLeaving, centerWrap } from "./_components/styles"
import PartnerLogoRow from "@/components/activar/PartnerLogoRow"
import AyudaActivacion from "@/components/activar/AyudaActivacion"
import { getFlowPartner, setCodePartner } from "@/lib/utils/partner"
import { reportError } from "@/lib/utils/reportError"

// Réponse JSON des routes d'activation/vérification (forme souple : on lit success/error/data.token).
const noSubscription = () => () => {}
const serverPartner = () => undefined

type ApiResult = { success?: boolean; error?: string; data?: { token?: string; codigo?: string; partner?: string | null } } | null

export default function DatosPage() {
  const router = useRouter()
  const { setHideNav } = useUI()
  // undefined = rendu serveur, on ne sait pas encore : logo masqué, pour ne
  // pas montrer le cadeau seul avant la rangée du partenaire.
  const partner = useSyncExternalStore(noSubscription, getFlowPartner, serverPartner)

  const [nombre, setNombre] = useState("")
  const [apellido, setApellido] = useState("")
  const [email, setEmail] = useState("")
  const [codigo, setCodigo] = useState("")
  const [codigoPrellenado, setCodigoPrellenado] = useState(false)
  const [birth, setBirth] = useState<BirthParts>({ dia: "", mes: "", anio: "" })
  const [guardianNombre, setGuardianNombre] = useState("")
  const [guardianEmail, setGuardianEmail] = useState("")
  const [aceptaTerminos, setAceptaTerminos] = useState(false)
  const [aceptaNovedades, setAceptaNovedades] = useState(false)
  const [error, setError] = useState("")
  const [codigosRechazados, setCodigosRechazados] = useState(0)
  const [loading, setLoading] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const { ref: nextCardRef, minHeight: nextCardMinHeight } = useNextCardMinHeight(leaving)

  useEffect(() => {
    setHideNav(true)
    return () => setHideNav(false)
  }, [])

  // Code et nom pré-remplis depuis un e-ticket (voir /r/<id> et ActivarWelcome).
  // Restent en sessionStorage le temps de la session, et restent modifiables.
  // useLayoutEffect : rempli avant le premier affichage, pour que la page ne
  // clignote pas vide après l'aperçu déjà rempli de la page cadeau.
  useLayoutEffect(() => {
    const prefill = sessionStorage.getItem(CODE_PREFILL_KEY)
    if (prefill) {
      setCodigo(formatCode(prefill))
      setCodigoPrellenado(true)
    }

    const name = sessionStorage.getItem(NAME_PREFILL_KEY)
    if (name) {
      const parts = JSON.parse(name)
      setNombre(parts.nombre)
      setApellido(parts.apellido)
    }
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
    sessionStorage.removeItem(NAME_PREFILL_KEY)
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
          aceptaNovedades: aceptaNovedades && !minor,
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
        reportError("Activation", "INVALID_RESPONSE", { detail: parseError })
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
        setCodePartner(activateData.data.partner)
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
          reportError("Activation (reconnexion)", "INVALID_RESPONSE", { detail: parseError })
          setError("Error inesperado del servidor")
          setLoading(false)
          return
        }
        if (verifyData?.success && verifyData?.data?.token) {
          sessionStorage.setItem("vb_session", verifyData.data.token)
          sessionStorage.setItem("vb_codigo", verifyData.data.codigo ?? codigo)
          setCodePartner(verifyData.data.partner)
          goToActivacionCompleta()
          return
        } else {
          const errorCode = verifyData?.error || "ACCESS_DENIED"
          reportError("Activation (reconnexion)", errorCode)
          setError(mapError(errorCode))
          setLoading(false)
          return
        }
      }

      // Cas 3 : autre erreur
      const errorCode = activateData?.error || "UNKNOWN"
      reportError("Activation", errorCode)
      setError(mapError(errorCode))
      if (errorCode === "INVALID") setCodigosRechazados((n) => n + 1)
      setLoading(false)

    } catch (err) {
      console.error("NETWORK ERROR:", err)
      reportError("Activation", "NETWORK_ERROR", { detail: err })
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
        {partner ? (
          <div style={{ ...logoRowWrap, ...(leaving ? logoLeaving : {}) }}>
            <PartnerLogoRow partner={partner} />
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- SVG : next/image n'optimise pas les SVG
          <img
            src="/logo/LogoVivaboxSVG.svg"
            alt="Vivabox"
            style={{
              ...logo,
              visibility: partner === undefined ? "hidden" : undefined,
              ...(leaving ? logoLeaving : {}),
            }}
          />
        )}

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
              codigoPrellenado={codigoPrellenado}
              onCodigoChange={setCodigo}
              onNombreChange={setNombre}
              onApellidoChange={setApellido}
              onEmailChange={setEmail}
              onAceptaTerminosChange={setAceptaTerminos}
              aceptaNovedades={aceptaNovedades}
              onAceptaNovedadesChange={setAceptaNovedades}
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

      <AyudaActivacion paso="datos" codigosRechazados={codigosRechazados} />
    </div>
  )
}

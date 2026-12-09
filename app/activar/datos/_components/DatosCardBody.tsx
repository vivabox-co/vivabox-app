"use client"

import { LEGAL_TERMS_PATH, LEGAL_PRIVACY_PATH } from "@/lib/constants/legal"
import { toIsoBirthDate, isMinorBirthDate } from "@/lib/utils/age"
import { BirthParts, EMPTY_BIRTH, NOOP_CHANGE } from "./shared"
import { CodigoInput } from "./CodigoInput"
import { BirthInput } from "./BirthInput"
import { isFormComplete } from "./formHelpers"
import { cardSoft, h1, section, label, helper, ownerNotice, included, input, nameRow, inputHalf, dateLabel, dateError, guardianBox, guardianTitle, guardianText, errorText, consentLabel, consentCheckbox, consentLink, btnActive, btnDisabled } from "./styles"

/* ============================= */
/* CARTE (contenu) — exportée : réutilisée telle quelle par
   app/activar/page.tsx comme aperçu de la carte "suivante" pendant la
   transition État 1 → État 2. */
/* ============================= */

export type DatosCardBodyProps = {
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

        {/* AVERTISSEMENT — le code doit être activé par la personne qui vivra
            l'expérience. Placé avant les champs personnels pour être lu avant
            de les remplir. */}
        <p style={ownerNotice}>
          Activa este código solo si tú vas a disfrutar la experiencia. Si lo vas a regalar, deja que esa persona lo active con sus propios datos.
        </p>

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

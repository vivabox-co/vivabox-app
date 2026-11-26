import { EMAIL_RE } from "./shared"

// Habilita el CTA solo cuando los campos obligatorios están completos (y, si
// la fecha indica un menor, los datos del adulto responsable).
// Para nombre/apellido, alcanza con una valeur réelle (pas de longueur
// minimale arbitraire) : la contrainte forte porte sur le code et l'email.
export function isFormComplete(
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

export function mapError(code: string) {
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

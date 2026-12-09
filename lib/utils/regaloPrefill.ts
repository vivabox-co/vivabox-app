// Données passées de la page cadeau (/r/<id>) au formulaire d'activation, via
// sessionStorage : le nom ne transite jamais par l'URL.
export const CODE_PREFILL_KEY = "vb_codigo_prefill"
export const NAME_PREFILL_KEY = "vb_nombre_prefill"

// « Juan Pérez Gómez » : un prénom puis deux noms. À partir de quatre mots,
// deux prénoms. La personne peut toujours corriger les deux champs.
export function splitName(fullName: string) {
  const words = fullName.trim().split(/\s+/).filter(Boolean)
  const cut = words.length >= 4 ? 2 : 1
  return { nombre: words.slice(0, cut).join(" "), apellido: words.slice(cut).join(" ") }
}

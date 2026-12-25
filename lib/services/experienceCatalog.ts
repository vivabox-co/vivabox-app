// Catalogue d'expériences côté serveur: Supabase d'abord (experiences + providers,
// via catalog.ts), repli sur le CSV publié du Sheet tant qu'il n'est pas coupé.
// Serveur uniquement (clé service_role) — ne pas importer depuis un composant client.
import { experiencesFromRows, fetchExperiencesFromSheet } from "@/lib/data/fetchExperiences"
import { fetchCatalogRows, toCatalogRow, PUBLISHED_ESTADO } from "./catalog"
import { getSupabase } from "./supabase"
import type { Experience } from "@/lib/data/types"
import { parseMenuCatalog } from "@/lib/constants/menus"

// Requête à part, volontairement : si la colonne experiences.menus manque (voir
// docs/sql/experience_menus.sql) ou si la lecture échoue, le catalogue reste
// servi, simplement sans choix de menu — au lieu de retomber sur le CSV.
async function withMenus(experiences: Experience[]): Promise<Experience[]> {
  try {
    const { data, error } = await getSupabase()
      .from("experiences")
      .select("codigo_interno, menus")
      .not("menus", "is", null)
    if (error) throw new Error(error.message)
    const byCode = new Map((data ?? []).map((r) => [r.codigo_interno as string, parseMenuCatalog(r.menus)]))
    return experiences.map((e) => {
      const menus = byCode.get(e.id)
      return menus?.length ? { ...e, menus } : e
    })
  } catch (error) {
    console.warn("[catalog] menus indisponibles :", error)
    return experiences
  }
}

export async function loadPublishedExperiences(): Promise<Experience[]> {
  try {
    const rows = await fetchCatalogRows(getSupabase(), "public")
    const data = experiencesFromRows(rows)
    if (data.length > 0) return await withMenus(data)
    console.warn("[catalog] Supabase a renvoyé 0 expérience, repli sur le CSV publié")
  } catch (error) {
    console.warn("[catalog] Supabase indisponible, repli sur le CSV publié :", error)
  }
  return fetchExperiencesFromSheet()
}

// Fiches pour les réservations existantes. Une expérience retirée du catalogue
// (estado différent de « listo para publicar ») ne se réserve plus, mais les
// réservations déjà prises gardent titre, photo, adresse et menus.
// Ne pas utiliser pour lister le catalogue ni pour créer une réservation.
export async function loadExperiencesForBookings(): Promise<Experience[]> {
  const published = await loadPublishedExperiences()
  try {
    const { data, error } = await getSupabase()
      .from("experiences")
      .select("*, providers(name, phone, instagram)")
      .or(`estado.is.null,estado.neq."${PUBLISHED_ESTADO}"`)
    if (error) throw new Error(error.message)
    // toCatalogRow ne garde que les colonnes publiques.
    const rows = (data ?? []).map((r) => ({ ...toCatalogRow(r, "public"), estado: PUBLISHED_ESTADO }))
    const known = new Set(published.map((e) => e.id))
    const retired = experiencesFromRows(rows).filter((e) => !known.has(e.id))
    return [...published, ...(await withMenus(retired))]
  } catch (error) {
    console.warn("[catalog] fiches retirées indisponibles :", error)
    return published
  }
}

export async function findBookedExperience(code: string): Promise<Experience | undefined> {
  return (await loadExperiencesForBookings()).find((e) => e.id === code)
}

// Faut-il télécharger le moteur de lecture (≈ 6 Mo) en tâche de fond ? Seulement
// si la connexion le permet : pas en mode économie de données, pas en 2G / 3G.
// Quand le navigateur ne dit rien (Safari / iOS n'expose pas cette information),
// on précharge.
export type ConnectionInfo = { saveData?: boolean; effectiveType?: string } | null | undefined

export function shouldPreload(connection: ConnectionInfo): boolean {
  if (!connection) return true
  if (connection.saveData) return false
  const t = connection.effectiveType
  return !t || t === "4g"
}

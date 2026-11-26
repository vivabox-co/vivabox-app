// Chemins que seuls des scanners ou des attaquants visitent : aucun n'existe
// dans l'app, aucun utilisateur légitime n'y arrive jamais. Le middleware les
// réécrit vers /api/honey (voir middleware.ts et app/api/honey/route.ts), qui
// lève l'alerte et répond comme une page introuvable.
//
// Pur et sans dépendance : importé par le middleware (runtime edge).
const HONEY_EXACT = new Set([
  "/.env",
  "/.env.local",
  "/.env.production",
  "/.git/config",
  "/.git/head",
  "/wp-login.php",
  "/xmlrpc.php",
  "/phpmyadmin",
  "/admin",
  "/api/admin",
  "/api/debug",
  "/api/config",
])

const HONEY_PREFIXES = ["/wp-admin", "/wp-content", "/.git/", "/phpmyadmin/", "/admin/", "/api/admin/", "/api/debug/"]

export function isHoneyPath(pathname: string): boolean {
  const p = pathname.toLowerCase().replace(/\/+$/, "") || "/"
  return HONEY_EXACT.has(p) || HONEY_PREFIXES.some((prefix) => p.startsWith(prefix))
}

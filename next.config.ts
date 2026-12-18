// CSP en mode "Report-Only" : le navigateur journalise (console) ce qu'il
// aurait bloqué sans rien casser. Une fois l'app parcourue sur mobile sans
// violation, passer la clé à 'Content-Security-Policy' (et durcir
// 'unsafe-inline' avec des nonces — voir node_modules/next/dist/docs/01-app/
// 02-guides/content-security-policy.md).
// Origines tierces réellement utilisées : widget Wompi (script + iframe +
// API), tuiles Leaflet (Stadia Maps), images Pexels.
const contentSecurityPolicy = [
  "default-src 'self'",
  // 'wasm-unsafe-eval' : le moteur OCR du scan du code (public/ocr) est du WebAssembly.
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://checkout.wompi.co",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tiles.stadiamaps.com https://images.pexels.com https://www.pexels.com https://*.wompi.co",
  "font-src 'self' data:",
  "connect-src 'self' https://*.wompi.co https://tiles.stadiamaps.com",
  "frame-src https://checkout.wompi.co https://*.wompi.co",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // La carte demande la géolocalisation (components/map/MapView.tsx) et l'activation
  // la caméra pour scanner le code (app/activar/datos/_components/CodigoScanner.tsx) ;
  // le reste est coupé.
  { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(self), microphone=(), payment=(self), usb=(), interest-cohort=()' },
  { key: 'Content-Security-Policy-Report-Only', value: contentSecurityPolicy },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ne pas annoncer le framework.
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.pexels.com',
      },
      {
        protocol: 'https',
        hostname: 'www.pexels.com',
      },
    ],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

module.exports = nextConfig

// Le cœur dessiné à la main, celui qui est imprimé sur la carte. Même tracé que
// dans Raoul (CarteMensaje.tsx) et sur le site (checkout/components/Corazon.tsx).
export default function Corazon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="54 32 240 272"
      width="0.93em"
      height="1.054em"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="11.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 overflow-visible ${className}`}
    >
      <path
        fillRule="evenodd"
        d="M184 299C178 296 172 294 168 289C136 251 101 211 76 174C62 153 58 134 59 110C60 80 73 61 101 59C132 58 156 82 172 113C190 76 224 36 256 36C278 36 289 57 289 82C289 101 284 116 273 136C244 188 218 239 190 292ZM180 283C204 237 232 185 262 132C272 113 277 100 277 83C276 62 270 49 255 49C223 51 185 101 177 139L174 150L167 141C162 111 137 74 101 73C81 73 71 86 69 110C68 132 73 148 86 167C112 204 148 247 180 283Z"
      />
    </svg>
  )
}

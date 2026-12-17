"use client"

import { useEffect, useLayoutEffect, useRef } from "react"
import { Covered_By_Your_Grace } from "next/font/google"
import { splitName } from "@/lib/utils/regaloPrefill"
import { prefersReducedMotion } from "@/lib/utils/prefersReducedMotion"
import { cartaCookie } from "@/lib/utils/regaloCarta"
import Corazon from "./Corazon"
import css from "./Carta.module.css"

// Même écriture que l'aperçu de la carte physique sur le site.
const letra = Covered_By_Your_Grace({ subsets: ["latin"], weight: "400" })

export type CartaData = {
  recipientName: string
  senderName: string
  message: string
  signature: string
}

type Props = {
  id: string
  carta: CartaData
  vista: boolean
  cardStyle: React.CSSProperties
  children: React.ReactNode
}

// Un label ne répond pas au clavier de lui-même.
function activar(e: React.KeyboardEvent<HTMLLabelElement>) {
  if (e.key !== "Enter" && e.key !== " ") return
  e.preventDefault()
  e.currentTarget.click()
}

// Le message de l'acheteur, puis la page cadeau (children) derrière lui.
export default function Carta({ id, carta, vista, cardStyle, children }: Props) {
  const fermee = useRef<HTMLInputElement>(null)
  const ouverte = useRef<HTMLInputElement>(null)
  const cadeau = useRef<HTMLInputElement>(null)
  const texte = useRef<HTMLSpanElement>(null)
  const verRegalo = useRef<HTMLLabelElement>(null)
  const nombre = splitName(carta.recipientName).nombre
  const de = splitName(carta.senderName).nombre
  // Le site enregistre le cœur à la fin de la signature : « Camilo ♡ ».
  const firma = carta.signature.trim()
  const corazon = firma.endsWith("♡")

  // « Vu une fois » : le message est marqué à l'ouverture de l'enveloppe
  // seulement, jamais à la simple visite (aperçu de lien WhatsApp compris).
  const marcarVista = () => {
    try {
      const secure = location.protocol === "https:" ? "; Secure" : ""
      document.cookie = `${cartaCookie(id)}=1; Path=/r/${id}; Max-Age=34560000; SameSite=Lax${secure}`
    } catch {
      // Sans cookies, le message se réaffichera : sans gravité.
    }
  }

  const alAbrir = () => {
    marcarVista()
    // Petit écran : « Ver mi regalo » peut finir sous le bord. On l'amène à
    // l'écran une fois l'enveloppe descendue.
    const reduced = prefersReducedMotion()
    setTimeout(() => {
      verRegalo.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" })
    }, reduced ? 0 : 1350)
  }

  useEffect(() => {
    if (vista) return
    // Retour arrière : Next peut resservir le rendu d'avant l'ouverture.
    if (document.cookie.split("; ").includes(`${cartaCookie(id)}=1`)) {
      if (fermee.current?.checked && cadeau.current) cadeau.current.checked = true
      return
    }
    // Enveloppe touchée avant que React soit prêt.
    if (ouverte.current?.checked || cadeau.current?.checked) marcarVista()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- au montage seulement
  }, [])

  // Plus grande écriture qui tient, signature comprise, dans la partie de la
  // lettre qui dépasse de l'enveloppe (comme MessageCardPreview sur le site).
  useLayoutEffect(() => {
    const zone = texte.current
    if (!zone) return

    const fit = () => {
      const width = zone.clientWidth
      if (!width) return
      let size = width * 0.096
      zone.style.fontSize = `${size}px`
      while (size > width * 0.05 && zone.scrollHeight > zone.clientHeight + 1) {
        size -= 0.5
        zone.style.fontSize = `${size}px`
      }
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(zone)
    document.fonts?.ready.then(fit)
    return () => observer.disconnect()
  }, [carta.message, carta.signature, nombre])

  const radio = `vb-carta-${id}`

  return (
    <>
      <input ref={fermee} type="radio" autoComplete="off" name={radio} className={`${css.radio} ${css.fermee}`} defaultChecked={!vista} tabIndex={-1} aria-hidden="true" />
      <input ref={ouverte} type="radio" autoComplete="off" name={radio} id={`${radio}-abierta`} className={`${css.radio} ${css.ouverte}`} onChange={alAbrir} tabIndex={-1} aria-hidden="true" />
      <input ref={cadeau} type="radio" autoComplete="off" name={radio} id={`${radio}-regalo`} className={`${css.radio} ${css.cadeau}`} defaultChecked={vista} tabIndex={-1} aria-hidden="true" />

      {!vista && (
        <div className={css.message}>
          <div style={cardStyle}>
            <div className={css.logos}>
              {/* eslint-disable-next-line @next/next/no-img-element -- SVG : next/image n'optimise pas les SVG */}
              <img src="/logo/LogoVivaboxSVG.svg" alt="" className={css.logoGift} />
              {/* eslint-disable-next-line @next/next/no-img-element -- SVG : next/image n'optimise pas les SVG */}
              <img src="/logo/VivaboxTextBR.svg" alt="Vivabox" className={css.wordmark} />
            </div>
            <h1 className={css.title}>{nombre ? `${nombre}, tienes un mensaje` : "Tienes un mensaje"}</h1>
            <p className={css.subtitle}>{de ? `De parte de ${de}` : "De parte de alguien que te quiere"}</p>

            <div className={css.stage}>
              <div className={css.back} />
              <label
                htmlFor={`${radio}-regalo`}
                className={`${css.letter} ${letra.className}`}
              >
                <span ref={texte} className={css.texte}>
                  {nombre && <span className={css.to}>{nombre},</span>}
                  <span className={css.txt}>{carta.message}</span>
                  {firma && (
                    <span className={css.sig}>
                      {corazon ? firma.slice(0, -1).trim() : firma}
                      {corazon && <Corazon className={css.corazon} />}
                    </span>
                  )}
                </span>
              </label>
              <div className={css.front} />
              <div className={css.flap} />
              <div className={css.seal}>
                {/* eslint-disable-next-line @next/next/no-img-element -- SVG : next/image n'optimise pas les SVG */}
                <img src="/logo/LogoVivaboxSVG.svg" alt="" />
              </div>
              <div className={`${css.para} ${letra.className}`}>{nombre ? `Para ${nombre}` : "Para ti"}</div>
              <label htmlFor={`${radio}-abierta`} className={css.hit} aria-hidden="true" />
            </div>

            <div className={css.btns}>
              <label htmlFor={`${radio}-abierta`} role="button" tabIndex={0} onKeyDown={activar} className={`${css.btn} ${css.abrir} vb-btn-primary`}>
                Abrir
              </label>
              <label ref={verRegalo} htmlFor={`${radio}-regalo`} role="button" tabIndex={0} onKeyDown={activar} className={`${css.btn} ${css.verRegalo} vb-btn-primary`}>
                Ver mi regalo
              </label>
            </div>
          </div>
        </div>
      )}

      <div className={css.gift}>{children}</div>
    </>
  )
}

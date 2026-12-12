'use client'

// Flux d'avis post-expérience (fenêtre en 4 étapes : note, motifs, réservation
// Vivabox, commentaire). Style : pastilles (carte pastel + icône dans un rond),
// même langage visuel que le questionnaire de recommandation (QuestionScreen).
//
// L'enregistrement passe par `save` (voir saveReviewToApi) : la note part dès
// l'étape 1 (elle crée l'avis), motifs et réponse Vivabox suivent sans bloquer,
// puis un dernier envoi complet avec le commentaire. Voir
// app/api/booking/[bookingId]/review/route.ts.

import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  MessageCircle,
  Heart,
  Smile,
  Meh,
  Frown,
  ThumbsUp,
  ThumbsDown,
  HeartHandshake,
  MapPin,
  Compass,
  CalendarCheck,
  LucideIcon,
} from 'lucide-react'
import VivaboxLogo from '@/components/ui/VivaboxLogo'
import { whatsappLink } from '@/lib/constants/whatsapp'
import { reportError } from "@/lib/utils/reportError"

type Mood = 'love' | 'ok' | 'bad'
type Step = 'mood' | 'reasons' | 'vivabox' | 'comment' | 'thanks'

type VivaboxEase = 'easy' | 'regular' | 'hard'

export type SaveResult = { ok: true } | { ok: false; error: string }
export type SaveReview = (payload: Record<string, unknown>) => Promise<SaveResult>

// Enregistrement réel : POST /api/booking/[bookingId]/review (le cookie de
// session part tout seul). Ne jette jamais : renvoie un résultat typé.
export function saveReviewToApi(bookingId: string): SaveReview {
  return postReview(`/api/booking/${bookingId}/review`)
}

// Même chose pour le lien reçu par email / WhatsApp : pas de session, le jeton
// du lien (voir app/opinion/[token]) fait foi.
export function saveReviewWithToken(token: string): SaveReview {
  return postReview(`/api/opinion/${encodeURIComponent(token)}`)
}

function postReview(url: string): SaveReview {
  return async payload => {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!data.success) reportError("Envoi d'un avis", data.error)
      return data.success ? { ok: true } : { ok: false, error: String(data.error ?? 'SERVER_ERROR') }
    } catch (err) {
      reportError("Envoi d'un avis", 'NETWORK_ERROR', { detail: err })
      return { ok: false, error: 'NETWORK_ERROR' }
    }
  }
}

type Props = {
  experienceTitle: string
  firstName?: string
  // Réponse déjà touchée dans l’email : présélectionnée à l’étape 1, et
  // enregistrée seulement quand la personne confirme.
  initialRating?: number
  save: SaveReview
  // Appelé dès que la note est enregistrée (l'avis existe, même incomplet).
  onRated?: () => void
  onClose: () => void
}

const NAVY = '#152F40'

// Mêmes valeurs que QuestionScreen (recommandation).
const THEMES = {
  green: { bg: '#DAF5E3', icon: '#22C55E', title: '#14532D', subtitle: '#16A34A' },
  amber: { bg: '#FDECC8', icon: '#F59E0B', title: '#92400E', subtitle: '#D97706' },
  red: { bg: '#FCDEDE', icon: '#EF4444', title: '#991B1B', subtitle: '#DC2626' },
  blue: { bg: '#DCE9FE', icon: '#3B82F6', title: '#1E3A8A', subtitle: '#2563EB' },
  violet: { bg: '#EDE4FE', icon: '#8B5CF6', title: '#4C1D95', subtitle: '#7C3AED' },
} as const
type ThemeName = keyof typeof THEMES

type Option = { key: string; label: string; icon: LucideIcon; theme: ThemeName }

const MOODS: (Option & { mood: Mood; rating: number })[] = [
  { key: 'love', mood: 'love', rating: 5, label: 'Me encantó', icon: Heart, theme: 'green' },
  { key: 'ok', mood: 'ok', rating: 3, label: 'Estuvo bien', icon: Smile, theme: 'amber' },
  { key: 'bad', mood: 'bad', rating: 1, label: 'No fue lo que esperaba', icon: Frown, theme: 'red' },
]

const REASONS: Option[] = [
  { key: 'atencion', label: 'La atención', icon: HeartHandshake, theme: 'violet' },
  { key: 'lugar', label: 'El lugar', icon: MapPin, theme: 'green' },
  { key: 'actividad', label: 'La actividad', icon: Compass, theme: 'blue' },
  { key: 'organizacion', label: 'La organización', icon: CalendarCheck, theme: 'amber' },
]

const VIVABOX: (Option & { key: 'easy' | 'regular' | 'hard' })[] = [
  { key: 'easy', label: 'Fácil', icon: ThumbsUp, theme: 'green' },
  { key: 'regular', label: 'Regular', icon: Meh, theme: 'amber' },
  { key: 'hard', label: 'Difícil', icon: ThumbsDown, theme: 'red' },
]

function moodOf(rating: number): Mood {
  return rating >= 4 ? 'love' : rating === 3 ? 'ok' : 'bad'
}

/* ================= CHOIX ================= */

function Choice({
  option,
  selected,
  onClick,
}: {
  option: Option
  selected?: boolean
  onClick: () => void
}) {
  const t = THEMES[option.theme]
  const Icon = option.icon

  return (
    <button
      type="button"
      className="vb-review-choice"
      onClick={onClick}
      aria-pressed={selected}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 10,
        padding: '18px 8px 16px',
        borderRadius: 24,
        background: t.bg,
        border: `2px solid ${selected ? t.icon : 'transparent'}`,
        boxShadow: selected ? `0 6px 16px ${t.icon}40` : 'none',
        font: 'inherit',
        textAlign: 'center',
        cursor: 'pointer',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 46,
          height: 46,
          borderRadius: '50%',
          background: t.icon,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 6px 12px ${t.icon}55`,
        }}
      >
        <Icon size={24} color="#fff" strokeWidth={2} />
      </span>
      <span style={{ fontSize: 14, fontWeight: 700, color: t.title, lineHeight: 1.2 }}>{option.label}</span>
    </button>
  )
}

/* ================= COMPONENT ================= */

function errorMessage(code: string): string {
  if (code === 'NETWORK_ERROR') return 'Error de conexión. Intenta de nuevo.'
  if (code === 'INVALID_STATUS') return 'Esta reserva todavía no permite dejar una opinión.'
  if (code === 'INVALID_SESSION' || code === 'NO_SESSION') return 'Tu sesión expiró. Vuelve a abrir la app.'
  return 'No pudimos guardar tu opinión. Intenta de nuevo.'
}

export default function ReviewFlow({
  experienceTitle,
  firstName,
  initialRating,
  save,
  onRated,
  onClose,
}: Props) {
  const [step, setStep] = useState<Step>('mood')
  const [rating, setRating] = useState<number | null>(null)
  const [reasons, setReasons] = useState<string[]>([])
  const [vivabox, setVivabox] = useState<VivaboxEase | null>(null)
  const [comment, setComment] = useState('')
  const [wantsContact, setWantsContact] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mood: Mood | null = rating == null ? null : moodOf(rating)
  const positive = mood === 'love'
  const stepIndex = { mood: 0, reasons: 1, vivabox: 2, comment: 3, thanks: 3 }[step]

  // La note crée l'avis : on attend la réponse du serveur avant d'avancer, pour
  // ne jamais montrer « merci » à quelqu'un dont la note n'est pas enregistrée.
  async function pickRating(r: number) {
    if (saving) return
    setSaving(true)
    setError(null)
    const res = await save({ rating: r })
    setSaving(false)

    if (res.ok) {
      onRated?.()
      setRating(r)
      setReasons([])
      setStep('reasons')
    } else if (res.error === 'ALREADY_REVIEWED') {
      // Un avis existe déjà (autre appareil, double onglet) : rien à redemander.
      onRated?.()
      setRating(r)
      setStep('thanks')
    } else {
      setError(errorMessage(res.error))
    }
  }

  function toggleReason(key: string) {
    setReasons(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]))
  }

  // Étapes intermédiaires : envoi sans bloquer (le dernier envoi renvoie tout).
  function goToVivabox() {
    if (reasons.length) void save({ reasons })
    setStep('vivabox')
  }

  function pickVivabox(v: VivaboxEase) {
    setVivabox(v)
    void save({ vivaboxEase: v })
    setStep('comment')
  }

  async function finish() {
    if (rating == null || !mood || saving) return
    setSaving(true)
    setError(null)
    const payload: Record<string, unknown> = { reasons, comment: comment.trim() || null }
    if (vivabox) payload.vivaboxEase = vivabox
    if (mood === 'bad') payload.wantsContact = wantsContact
    const res = await save(payload)
    setSaving(false)

    if (res.ok || res.error === 'ALREADY_REVIEWED') setStep('thanks')
    else setError(errorMessage(res.error))
  }

  const kicker: React.CSSProperties = { margin: 0, fontSize: 13, fontWeight: 600, letterSpacing: 0.2, color: '#FE842F' }
  const question: React.CSSProperties = { margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.25, color: NAVY, maxWidth: 320 }
  const primaryBtn: React.CSSProperties = {
    width: '100%',
    padding: 16,
    borderRadius: 14,
    background: NAVY,
    color: '#fff',
    border: 'none',
    fontWeight: 600,
    fontSize: 15,
    cursor: 'pointer',
    boxSizing: 'border-box',
  }
  const ghostBtn: React.CSSProperties = {
    width: '100%',
    padding: 14,
    borderRadius: 14,
    background: 'transparent',
    color: '#6B7280',
    border: '1px solid #D0D0D0',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  }
  const errorText: React.CSSProperties = { margin: 0, fontSize: 13, color: '#B42318' }
  const col: React.CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, textAlign: 'center' }

  const grid3: React.CSSProperties = { width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }
  const grid2: React.CSSProperties = { width: '100%', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        backdropFilter: 'blur(10px) brightness(0.95)',
        WebkitBackdropFilter: 'blur(10px) brightness(0.95)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <style>{`
        .vb-review-choice { transition: transform 80ms ease-out, background 120ms, color 120ms; -webkit-tap-highlight-color: transparent; }
        .vb-review-choice:active { transform: scale(0.97); }
      `}</style>

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tu opinión"
        onClick={e => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 440,
          maxHeight: '85vh',
          background: 'rgba(255,255,255,0.94)',
          borderRadius: 28,
          boxShadow: '0 30px 70px rgba(0,0,0,0.12)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {step !== 'thanks' && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, paddingTop: 20 }}>
            {[0, 1, 2, 3].map(i => (
              <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: i <= stepIndex ? '#111' : 'rgba(0,0,0,0.15)' }} />
            ))}
          </div>
        )}

        {step !== 'mood' && step !== 'thanks' && (
          <button
            type="button"
            aria-label="Volver"
            onClick={() => setStep(step === 'comment' ? 'vivabox' : step === 'vivabox' ? 'reasons' : 'mood')}
            style={{
              position: 'absolute',
              top: 14,
              left: 14,
              width: 32,
              height: 32,
              borderRadius: '50%',
              background: 'rgba(0,0,0,0.06)',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={16} color="#111" />
          </button>
        )}

        <div style={{ padding: '26px 24px 24px', overflowY: 'auto' }}>
          {/* ===== 1. Note ===== */}
          {step === 'mood' && (
            <div style={col}>
              <div>
                <p style={kicker}>{experienceTitle}</p>
                <h2 style={{ ...question, margin: '6px auto 0' }}>
                  {firstName ? `${firstName}, ¿cómo te fue?` : '¿Cómo te fue?'}
                </h2>
              </div>
              <div style={{ ...grid3, opacity: saving ? 0.6 : 1 }}>
                {MOODS.map(m => (
                  <Choice
                    key={m.key}
                    option={m}
                    selected={initialRating == null ? undefined : m.rating === initialRating}
                    onClick={() => pickRating(m.rating)}
                  />
                ))}
              </div>
              {error && <p role="alert" style={errorText}>{error}</p>}
              {initialRating != null && (
                <button
                  type="button"
                  className="vb-btn-primary"
                  onClick={() => pickRating(initialRating)}
                  disabled={saving}
                  style={{ ...primaryBtn, opacity: saving ? 0.7 : 1 }}
                >
                  {saving ? 'Enviando…' : 'Confirmar mi respuesta'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                style={{ background: 'none', border: 'none', color: '#6B7280', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
              >
                Más tarde
              </button>
            </div>
          )}

          {/* ===== 2. Motifs ===== */}
          {step === 'reasons' && (
            <div style={{ ...col, paddingTop: 14 }}>
              <div>
                <p style={kicker}>Puedes elegir varias</p>
                <h2 style={{ ...question, margin: '6px auto 0' }}>
                  {positive ? '¿Qué fue lo que más te gustó?' : mood === 'ok' ? '¿Qué se podría mejorar?' : '¿Qué falló?'}
                </h2>
              </div>
              <div style={grid2}>
                {REASONS.map(r => (
                  <Choice key={r.key} option={r} selected={reasons.includes(r.key)} onClick={() => toggleReason(r.key)} />
                ))}
              </div>
              <button type="button" className="vb-btn-primary" onClick={goToVivabox} style={primaryBtn}>
                {reasons.length ? 'Continuar' : 'Omitir'}
              </button>
            </div>
          )}

          {/* ===== 3. Réservation Vivabox ===== */}
          {step === 'vivabox' && (
            <div style={{ ...col, paddingTop: 14 }}>
              <div>
                <p style={kicker}>Sobre tu reserva</p>
                <h2 style={{ ...question, margin: '6px auto 0' }}>¿Qué tan fácil fue reservar con Vivabox?</h2>
              </div>
              <div style={grid3}>
                {VIVABOX.map(v => (
                  <Choice key={v.key} option={v} onClick={() => pickVivabox(v.key)} />
                ))}
              </div>
            </div>
          )}

          {/* ===== 4. Commentaire (le seul champ libre) ===== */}
          {step === 'comment' && (
            <div style={{ ...col, paddingTop: 14 }}>
              <div>
                <p style={kicker}>Opcional</p>
                <h2 style={{ ...question, margin: '6px auto 0' }}>¿Algo que quieras contarnos?</h2>
              </div>
              <textarea
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Escribe aquí"
                rows={4}
                maxLength={1000}
                style={{
                  width: '100%',
                  padding: 14,
                  borderRadius: 14,
                  border: '1px solid #E5E2DB',
                  background: '#F7F5F2',
                  fontSize: 15,
                  fontFamily: 'inherit',
                  resize: 'none',
                  boxSizing: 'border-box',
                }}
              />
              {mood === 'bad' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: NAVY, textAlign: 'left', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={wantsContact}
                    onChange={e => setWantsContact(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: NAVY }}
                  />
                  Quiero que alguien de Vivabox me escriba
                </label>
              )}
              {error && <p role="alert" style={errorText}>{error}</p>}
              <button
                type="button"
                className="vb-btn-primary"
                onClick={finish}
                disabled={saving}
                style={{ ...primaryBtn, opacity: saving ? 0.7 : 1 }}
              >
                {saving ? 'Enviando…' : 'Enviar opinión'}
              </button>
            </div>
          )}

          {/* ===== Fin ===== */}
          {step === 'thanks' && (
            <div style={{ ...col, gap: 14 }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#DAF5E3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Check size={26} color="#22C55E" strokeWidth={2.2} />
              </div>
              <h2 style={question}>{firstName ? `Gracias, ${firstName}` : 'Gracias por tu opinión'}</h2>
              <p style={{ margin: 0, fontSize: 14, color: '#5f5f5f', lineHeight: 1.5, maxWidth: 300 }}>
                {mood === 'bad'
                  ? 'Lo vamos a revisar con el lugar para que no se repita.'
                  : 'Se lo contamos al lugar. Nos ayuda a seguir mejorando cada experiencia.'}
              </p>

              {mood !== 'bad' ? (
                <div style={{ width: '100%', background: '#F6F2EC', borderRadius: 18, padding: 16, textAlign: 'left', boxSizing: 'border-box' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <VivaboxLogo width={30} height={27} />
                    <span style={{ fontWeight: 600, fontSize: 15, color: NAVY }}>¿Conoces a alguien que lo disfrutaría?</span>
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: 13, color: '#5f5f5f', lineHeight: 1.5 }}>
                    Regálale una Vivabox y que viva una experiencia como la tuya.
                  </p>
                  <a
                    href="https://www.vivabox.com.co"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ ...primaryBtn, display: 'block', textAlign: 'center', textDecoration: 'none', padding: 14 }}
                  >
                    Regalar una Vivabox
                  </a>
                </div>
              ) : (
                <a
                  href={whatsappLink(`Hola, viví "${experienceTitle}" y quiero comentarles algo.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ ...primaryBtn, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, textDecoration: 'none' }}
                >
                  <MessageCircle size={18} />
                  <span>Escribirnos por WhatsApp</span>
                </a>
              )}

              <button type="button" onClick={onClose} style={ghostBtn}>
                Cerrar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Experience } from '@/lib/data/types'

// Clé lue par /lista pour n'afficher que les nouveautés (voir app/lista/page.tsx).
export const NOVEDADES_IDS_KEY = 'vb_novedades_ids'

const MAX_SHOWN = 3

// Fenêtre « Nuevas experiencias » : même gabarit que RecoOverlay (carte
// centrée, fond flouté). Affichée une seule fois par nouveauté : toute
// fermeture (bouton, « Más tarde », fond) marque le catalogue comme vu côté
// serveur (POST /api/novedades).
export default function NovedadesOverlay({
  experiences,
  ready,
}: {
  experiences: Experience[]
  ready: boolean
}) {
  const router = useRouter()
  const [newIds, setNewIds] = useState<string[]>([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!ready || experiences.length === 0) return
    let cancelled = false
    fetch('/api/novedades', { cache: 'no-store' })
      .then(r => r.json())
      .then(json => {
        if (cancelled || !json.success || !Array.isArray(json.data)) return
        // Seuls les codes encore présents dans le catalogue chargé comptent.
        const known = new Set(experiences.map(e => e.id))
        const ids = (json.data as string[]).filter(id => known.has(id))
        if (ids.length === 0) return
        setNewIds(ids)
        setOpen(true)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [ready, experiences])

  if (!open) return null

  const byId = new Map(experiences.map(e => [e.id, e]))
  const items = newIds.map(id => byId.get(id)).filter((e): e is Experience => !!e)
  const shown = items.slice(0, MAX_SHOWN)
  const extra = items.length - shown.length

  function markSeen() {
    setOpen(false)
    fetch('/api/novedades', { method: 'POST' }).catch(() => {})
  }

  function seeAll() {
    try {
      sessionStorage.setItem(NOVEDADES_IDS_KEY, JSON.stringify(newIds))
    } catch {}
    markSeen()
    router.push('/lista')
  }

  return (
    <div
      onClick={markSeen}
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
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nuevas experiencias"
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 440,
          maxHeight: '85vh',
          overflowY: 'auto',
          background: 'rgba(255,255,255,0.92)',
          borderRadius: 28,
          boxShadow: '0 30px 70px rgba(0,0,0,0.12)',
          padding: '28px 22px 22px',
          textAlign: 'center',
        }}
      >
        <h2 style={{ fontSize: 21, fontWeight: 600, margin: '0 0 6px', color: '#152F40' }}>
          Nuevas experiencias
        </h2>
        <p style={{ fontSize: 14, color: '#666', margin: '0 0 18px', lineHeight: 1.5 }}>
          {items.length === 1
            ? 'Hemos añadido 1 experiencia desde tu última visita.'
            : `Hemos añadido ${items.length} experiencias desde tu última visita.`}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left', marginBottom: 14 }}>
          {shown.map(exp => (
            <div key={exp.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={exp.image}
                alt=""
                width={52}
                height={52}
                style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover', background: '#E8EEF2', flex: 'none' }}
              />
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#152F40' }}>{exp.title}</p>
                <p style={{ margin: 0, fontSize: 12, color: '#888' }}>{exp.city}</p>
              </div>
            </div>
          ))}
        </div>

        {extra > 0 && (
          <p style={{ margin: '0 0 14px', fontSize: 13, color: '#888' }}>
            y {extra} más
          </p>
        )}

        <button
          onClick={seeAll}
          style={{
            width: '100%',
            padding: 16,
            borderRadius: 14,
            background: '#152F40',
            color: '#fff',
            border: 'none',
            fontSize: 15,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Ver novedades
        </button>
        <button
          onClick={markSeen}
          style={{
            width: '100%',
            padding: 14,
            marginTop: 10,
            borderRadius: 14,
            background: 'transparent',
            color: '#6B7280',
            border: '1px solid #D0D0D0',
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Más tarde
        </button>
      </div>
    </div>
  )
}

import { useEffect } from 'react'

export const ALL_ACCENTS = ['teal', 'cobalt', 'sage', 'indigo', 'dusk', 'dune'] as const
export type AccentKey = (typeof ALL_ACCENTS)[number]
export type AmbientSpeed = 'calm' | 'smooth' | 'lively'

const SPEED_MS: Record<AmbientSpeed, number> = {
  calm: 9000,
  smooth: 5200,
  lively: 3000,
}

export function applyAccent(next: AccentKey, persist = true) {
  if (next === 'teal') {
    document.documentElement.removeAttribute('data-accent')
  } else {
    document.documentElement.setAttribute('data-accent', next)
  }
  if (persist) {
    try {
      window.localStorage.setItem('arc-accent', next)
    } catch {
      // ignore storage errors
    }
  }
}

export function pickRandomAccent(current: AccentKey): AccentKey {
  const others = ALL_ACCENTS.filter((k) => k !== current)
  return others[Math.floor(Math.random() * others.length)]
}

export function dispatchAmbientChange() {
  window.dispatchEvent(new CustomEvent('arc-ambient-change'))
}

export function AmbientThemeEngine() {
  useEffect(() => {
    let timer: number | null = null

    function configure() {
      if (timer !== null) {
        window.clearInterval(timer)
        timer = null
      }
      let enabled = false
      let speed: AmbientSpeed = 'smooth'
      try {
        enabled = window.localStorage.getItem('arc-ambient') === 'on'
        const savedSpeed = window.localStorage.getItem('arc-ambient-speed')
        if (savedSpeed === 'calm' || savedSpeed === 'lively') speed = savedSpeed
      } catch {
        enabled = false
      }

      if (enabled) {
        document.documentElement.setAttribute('data-ambient', 'on')
        timer = window.setInterval(() => {
          const cur = (document.documentElement.getAttribute('data-accent') || 'teal') as AccentKey
          const next = pickRandomAccent(cur)
          // Smoothly glide without overwriting the user's base saved accent preference
          applyAccent(next, false)
        }, SPEED_MS[speed])
      } else {
        document.documentElement.removeAttribute('data-ambient')
      }
    }

    configure()
    window.addEventListener('arc-ambient-change', configure)
    return () => {
      window.removeEventListener('arc-ambient-change', configure)
      if (timer !== null) window.clearInterval(timer)
    }
  }, [])

  return (
    <div
      className="arc-ambient-layer pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    />
  )
}

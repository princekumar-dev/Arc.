import { useEffect, useState, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { Moon, Sun } from 'lucide-react'

type Theme = 'light' | 'dark'

const STORAGE_KEY = 'arc-theme'

function getInitialTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  if (document.documentElement.classList.contains('dark')) return 'dark'
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // ignore storage access issues
  }
  return 'light'
}

/**
 * Generates a smooth, randomized organic fluid blob polygon around (cx, cy).
 * Uses layered harmonic sine/cosine waves so every toggle produces a unique,
 * liquid-ink shape that morphs softly as it expands across the viewport.
 */
function buildFluidPolygon(
  cx: number,
  cy: number,
  baseRadius: number,
  wobble: number,
  waves: {
    a1: number
    a2: number
    p1: number
    p2: number
  },
  phaseShift: number,
  points = 128,
): string {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const coords: string[] = []

  for (let i = 0; i < points; i++) {
    const theta = (i / points) * Math.PI * 2
    // Broad, silky low-frequency harmonics (no sharp ripples)
    const harmonic =
      waves.a1 * Math.sin(2 * theta + waves.p1 + phaseShift) +
      waves.a2 * Math.sin(3 * theta + waves.p2 - phaseShift * 0.85)

    const r = Math.max(0, baseRadius * (1 + harmonic * wobble))
    const px = ((cx + Math.cos(theta) * r) / vw) * 100
    const py = ((cy + Math.sin(theta) * r) / vh) * 100
    coords.push(`${px.toFixed(3)}% ${py.toFixed(3)}%`)
  }

  return `polygon(${coords.join(', ')})`
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      window.localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // ignore storage access issues
    }
  }, [theme])

  function applyTheme(next: Theme) {
    document.documentElement.classList.toggle('dark', next === 'dark')
    setTheme(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignore storage access issues
    }
  }

  function handleToggle(event: MouseEvent<HTMLButtonElement>) {
    const next: Theme = theme === 'light' ? 'dark' : 'light'
    const rect = event.currentTarget.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const maxCorner = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    )

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const startViewTransition = (
      document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> }
      }
    ).startViewTransition

    if (!startViewTransition || prefersReduced) {
      applyTheme(next)
      return
    }

    // Gentle randomized fluid swell parameters on every click
    const waves = {
      a1: 0.13 + Math.random() * 0.11,
      a2: 0.06 + Math.random() * 0.07,
      p1: Math.random() * Math.PI * 2,
      p2: Math.random() * Math.PI * 2,
    }

    const toDark = next === 'dark'

    // Dense 24-frame silky liquid morph (expands out for light->dark, pulls back in for dark->light)
    const steps = 24
    const endRadius = maxCorner * 1.32
    const keyframes = Array.from({ length: steps + 1 }, (_, s) => {
      const t = s / steps
      // Forward pours out; reverse pulls back cleanly into the icon
      const progress = toDark ? Math.sin((t * Math.PI) / 2) : Math.cos((t * Math.PI) / 2)
      const wobble = t === 0 || t === 1 ? 0 : Math.sin(t * Math.PI) * 1.05 + (toDark ? 1 - t : t) * 0.22
      return {
        clipPath: buildFluidPolygon(
          x,
          y,
          endRadius * progress,
          wobble,
          waves,
          (toDark ? t : 1 - t) * 1.55,
        ),
        offset: t,
      }
    })

    if (toDark) {
      document.documentElement.classList.add('theme-to-dark')
    } else {
      document.documentElement.classList.add('theme-to-light')
    }

    const transition = startViewTransition.call(document, () => {
      flushSync(() => {
        applyTheme(next)
      })
    })

    transition.ready.then(() => {
      const anim = document.documentElement.animate(keyframes, {
        duration: 940,
        easing: 'linear',
        pseudoElement: toDark ? '::view-transition-new(root)' : '::view-transition-old(root)',
      })
      anim.onfinish = () => {
        document.documentElement.classList.remove('theme-to-light', 'theme-to-dark')
      }
    })
  }

  const label = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      className={`group relative inline-flex h-9.5 w-9.5 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-line bg-surface-elevated text-muted transition-[border-color,color,transform,background-color] duration-200 hover:border-line-strong hover:text-ink active:scale-95 ${className}`}
    >
      <span
        key={theme}
        className="inline-flex items-center justify-center transition-transform duration-300 group-hover:rotate-12"
      >
        {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
      </span>
    </button>
  )
}

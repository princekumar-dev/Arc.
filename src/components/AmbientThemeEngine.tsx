import { useEffect } from 'react'

export const ALL_ACCENTS = ['teal', 'cobalt', 'sage', 'indigo', 'dusk', 'dune'] as const
export type AccentKey = (typeof ALL_ACCENTS)[number]
export type AmbientSpeed = 'calm' | 'smooth' | 'lively'

const SPEED_MS: Record<AmbientSpeed, number> = {
  calm: 9000,
  smooth: 5200,
  lively: 3000,
}

type TokenMap = {
  primary: string
  primaryPress: string
  primaryStrong: string
  primarySoft: string
  primaryTint: string
  accent: string
  accentDeep: string
  accentSoft: string
  ground: string
  surface: string
  surfaceElevated: string
  surfaceSoft: string
  surfaceStrong: string
  navy: string
  navyDeep: string
  navyLine: string
  navySoft: string
  ink: string
  muted: string
  onPrimary: string
  onNavy: string
  onNavyMuted: string
  line: string
  lineStrong: string
}

const CSS_VAR_MAP: Record<keyof TokenMap, string> = {
  primary: '--color-primary',
  primaryPress: '--color-primary-press',
  primaryStrong: '--color-primary-strong',
  primarySoft: '--color-primary-soft',
  primaryTint: '--color-primary-tint',
  accent: '--color-accent',
  accentDeep: '--color-accent-deep',
  accentSoft: '--color-accent-soft',
  ground: '--color-ground',
  surface: '--color-surface',
  surfaceElevated: '--color-surface-elevated',
  surfaceSoft: '--color-surface-soft',
  surfaceStrong: '--color-surface-strong',
  navy: '--color-navy',
  navyDeep: '--color-navy-deep',
  navyLine: '--color-navy-line',
  navySoft: '--color-navy-soft',
  ink: '--color-ink',
  muted: '--color-muted',
  onPrimary: '--color-on-primary',
  onNavy: '--color-on-navy',
  onNavyMuted: '--color-on-navy-muted',
  line: '--color-line',
  lineStrong: '--color-line-strong',
}

const LIGHT_PALETTES: Record<AccentKey, TokenMap> = {
  teal: {
    primary: '#0d7377',
    primaryPress: '#0a5c60',
    primaryStrong: '#074447',
    primarySoft: '#e3f2f1',
    primaryTint: '#c5e4e2',
    accent: '#2c5f8a',
    accentDeep: '#1e4668',
    accentSoft: '#e6f0f7',
    ground: '#e6eceb',
    surface: '#f0f5f4',
    surfaceElevated: '#f6faf9',
    surfaceSoft: '#dde6e4',
    surfaceStrong: '#cedad8',
    navy: '#dfeae8',
    navyDeep: '#d3e1df',
    navyLine: '#bfcfcd',
    navySoft: '#d1e0de',
    ink: '#0f1b1e',
    muted: '#485d62',
    onPrimary: '#f6faf9',
    onNavy: '#0f1b1e',
    onNavyMuted: '#465b60',
    line: '#c7d5d3',
    lineStrong: '#adc0bd',
  },
  cobalt: {
    primary: '#24598a',
    primaryPress: '#1c476e',
    primaryStrong: '#153654',
    primarySoft: '#dceaf6',
    primaryTint: '#bed6ec',
    accent: '#3d7fb8',
    accentDeep: '#1d4c75',
    accentSoft: '#dfebf6',
    ground: '#e4ebf2',
    surface: '#eff4f9',
    surfaceElevated: '#f5f9fc',
    surfaceSoft: '#dce6f0',
    surfaceStrong: '#cbd9e6',
    navy: '#dde7f1',
    navyDeep: '#d0deec',
    navyLine: '#b9cde1',
    navySoft: '#cfdeec',
    ink: '#0f1a24',
    muted: '#455a6e',
    onPrimary: '#f5f9fc',
    onNavy: '#0f1a24',
    onNavyMuted: '#43596e',
    line: '#c2d2e2',
    lineStrong: '#a6bcd3',
  },
  sage: {
    primary: '#2d6a4f',
    primaryPress: '#23543e',
    primaryStrong: '#1b402f',
    primarySoft: '#dceee4',
    primaryTint: '#badcc9',
    accent: '#4c8d74',
    accentDeep: '#245742',
    accentSoft: '#dcece4',
    ground: '#e4ede8',
    surface: '#eff5f2',
    surfaceElevated: '#f5faf7',
    surfaceSoft: '#dbe8e1',
    surfaceStrong: '#cadbd2',
    navy: '#ddeae3',
    navyDeep: '#cfe1d7',
    navyLine: '#b7cec2',
    navySoft: '#cedfd6',
    ink: '#0f1c16',
    muted: '#445d50',
    onPrimary: '#f5faf7',
    onNavy: '#0f1c16',
    onNavyMuted: '#425c4f',
    line: '#bfd3c8',
    lineStrong: '#a4bfaf',
  },
  indigo: {
    primary: '#4c518e',
    primaryPress: '#3c4073',
    primaryStrong: '#2d3057',
    primarySoft: '#e3e4f4',
    primaryTint: '#c8cbe8',
    accent: '#6c72b5',
    accentDeep: '#3d4278',
    accentSoft: '#e5e7f5',
    ground: '#e8e9f3',
    surface: '#f2f2f9',
    surfaceElevated: '#f7f7fc',
    surfaceSoft: '#dfe1ef',
    surfaceStrong: '#cfd2e5',
    navy: '#e1e2f0',
    navyDeep: '#d4d6e8',
    navyLine: '#bec1d9',
    navySoft: '#d2d4e7',
    ink: '#131526',
    muted: '#4b4e6d',
    onPrimary: '#f7f7fc',
    onNavy: '#131526',
    onNavyMuted: '#494c6c',
    line: '#c7cae0',
    lineStrong: '#aeb3d0',
  },
  dusk: {
    primary: '#7a4f6b',
    primaryPress: '#633e56',
    primaryStrong: '#4a2d40',
    primarySoft: '#ece2ea',
    primaryTint: '#d9c7d5',
    accent: '#586a9c',
    accentDeep: '#3d4b73',
    accentSoft: '#e5eaf4',
    ground: '#ede6ee',
    surface: '#f5f0f5',
    surfaceElevated: '#faf6fa',
    surfaceSoft: '#e5dce6',
    surfaceStrong: '#d7cad8',
    navy: '#e7dfe9',
    navyDeep: '#dcd1df',
    navyLine: '#c6b7c9',
    navySoft: '#dacfdc',
    ink: '#20141f',
    muted: '#5e4c5c',
    onPrimary: '#faf6fa',
    onNavy: '#20141f',
    onNavyMuted: '#5c495a',
    line: '#cfc1d1',
    lineStrong: '#b7a5ba',
  },
  dune: {
    primary: '#8c633a',
    primaryPress: '#724f2d',
    primaryStrong: '#543a20',
    primarySoft: '#eee3d5',
    primaryTint: '#dcc9b1',
    accent: '#5c7362',
    accentDeep: '#3e5243',
    accentSoft: '#e3ece5',
    ground: '#ede6dd',
    surface: '#f5f0ea',
    surfaceElevated: '#faf6f1',
    surfaceSoft: '#e5dcd0',
    surfaceStrong: '#d7cbbd',
    navy: '#e8e0d5',
    navyDeep: '#ddd3c5',
    navyLine: '#c7b9a7',
    navySoft: '#dbd0c1',
    ink: '#221911',
    muted: '#645443',
    onPrimary: '#faf6f1',
    onNavy: '#221911',
    onNavyMuted: '#625241',
    line: '#d0c3b3',
    lineStrong: '#b8a894',
  },
}

const DARK_PALETTES: Record<AccentKey, TokenMap> = {
  teal: {
    primary: '#2cc3b9',
    primaryPress: '#4bd3ca',
    primaryStrong: '#74e0d8',
    primarySoft: '#102b2d',
    primaryTint: '#184245',
    accent: '#68b0e2',
    accentDeep: '#96caf0',
    accentSoft: '#132838',
    ground: '#0a1114',
    surface: '#111b1f',
    surfaceElevated: '#162328',
    surfaceSoft: '#1b2b31',
    surfaceStrong: '#23373f',
    navy: '#070d0f',
    navyDeep: '#040809',
    navyLine: '#1d3137',
    navySoft: '#122126',
    ink: '#eef4f3',
    muted: '#93acb0',
    onPrimary: '#061415',
    onNavy: '#eef4f3',
    onNavyMuted: '#8ea7ac',
    line: '#203339',
    lineStrong: '#314b53',
  },
  cobalt: {
    primary: '#6aaee2',
    primaryPress: '#85bfeb',
    primaryStrong: '#a8d2f2',
    primarySoft: '#142b40',
    primaryTint: '#1f415f',
    accent: '#8dc4f0',
    accentDeep: '#b3d8f6',
    accentSoft: '#13283d',
    ground: '#091017',
    surface: '#0f1924',
    surfaceElevated: '#152332',
    surfaceSoft: '#1a2c3e',
    surfaceStrong: '#233a50',
    navy: '#070c12',
    navyDeep: '#04070a',
    navyLine: '#1e3348',
    navySoft: '#112030',
    ink: '#edf4fa',
    muted: '#93acc4',
    onPrimary: '#06131f',
    onNavy: '#edf4fa',
    onNavyMuted: '#8fa6ba',
    line: '#213447',
    lineStrong: '#324e68',
  },
  sage: {
    primary: '#5dc192',
    primaryPress: '#7ad0a7',
    primaryStrong: '#9fe0c0',
    primarySoft: '#122d21',
    primaryTint: '#1d4633',
    accent: '#81d0b2',
    accentDeep: '#a8e1cb',
    accentSoft: '#122c23',
    ground: '#0a120e',
    surface: '#101d17',
    surfaceElevated: '#16261f',
    surfaceSoft: '#1c3027',
    surfaceStrong: '#253f33',
    navy: '#070e0b',
    navyDeep: '#040806',
    navyLine: '#1e382d',
    navySoft: '#11221b',
    ink: '#edf6f1',
    muted: '#93b3a3',
    onPrimary: '#061810',
    onNavy: '#edf6f1',
    onNavyMuted: '#8fb0a0',
    line: '#21372d',
    lineStrong: '#325243',
  },
  indigo: {
    primary: '#9ba0e0',
    primaryPress: '#b2b6e8',
    primaryStrong: '#c9ccf0',
    primarySoft: '#1d2038',
    primaryTint: '#2d3154',
    accent: '#b3b8ec',
    accentDeep: '#cfd2f4',
    accentSoft: '#1c1f36',
    ground: '#0c0d16',
    surface: '#131522',
    surfaceElevated: '#1a1d2e',
    surfaceSoft: '#21253a',
    surfaceStrong: '#2c314b',
    navy: '#080910',
    navyDeep: '#05050a',
    navyLine: '#252844',
    navySoft: '#151728',
    ink: '#f0f1fa',
    muted: '#9ca1c0',
    onPrimary: '#0d0e1a',
    onNavy: '#f0f1fa',
    onNavyMuted: '#989cb8',
    line: '#262a42',
    lineStrong: '#394061',
  },
  dusk: {
    primary: '#cfa3c0',
    primaryPress: '#ddb8d1',
    primaryStrong: '#eccfe2',
    primarySoft: '#2b1d27',
    primaryTint: '#402b3b',
    accent: '#96b0e0',
    accentDeep: '#b8cbee',
    accentSoft: '#1e2436',
    ground: '#0e0a0e',
    surface: '#171117',
    surfaceElevated: '#201820',
    surfaceSoft: '#281e28',
    surfaceStrong: '#352735',
    navy: '#0a080a',
    navyDeep: '#060406',
    navyLine: '#2e212e',
    navySoft: '#1a131a',
    ink: '#f5eff3',
    muted: '#b59fb1',
    onPrimary: '#1a0f17',
    onNavy: '#f5eff3',
    onNavyMuted: '#b09aac',
    line: '#322431',
    lineStrong: '#493548',
  },
  dune: {
    primary: '#d9b282',
    primaryPress: '#e3c49b',
    primaryStrong: '#eed6b7',
    primarySoft: '#2d2217',
    primaryTint: '#453321',
    accent: '#92b59c',
    accentDeep: '#b5ceb9',
    accentSoft: '#1c261f',
    ground: '#0e0b08',
    surface: '#17130f',
    surfaceElevated: '#211b15',
    surfaceSoft: '#2a221a',
    surfaceStrong: '#382d22',
    navy: '#0a0806',
    navyDeep: '#060504',
    navyLine: '#30251b',
    navySoft: '#1c1610',
    ink: '#f7f2ec',
    muted: '#b8a590',
    onPrimary: '#1c130a',
    onNavy: '#f7f2ec',
    onNavyMuted: '#b3a18d',
    line: '#34291f',
    lineStrong: '#4d3d2e',
  },
}

const TOKEN_KEYS = Object.keys(CSS_VAR_MAP) as (keyof TokenMap)[]

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const num = parseInt(clean, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${to(r)}${to(g)}${to(b)}`
}

let lastRenderedTokens: TokenMap | null = null
let activeReturnRaf: number | null = null

export function clearInlineThemeVars() {
  const root = document.documentElement.style
  for (const key of TOKEN_KEYS) {
    root.removeProperty(CSS_VAR_MAP[key])
  }
  lastRenderedTokens = null
}

function getSavedAccent(): AccentKey {
  try {
    const saved = window.localStorage.getItem('arc-accent') as AccentKey | null
    if (saved && ALL_ACCENTS.includes(saved)) return saved
  } catch {
    // ignore storage errors
  }
  return 'teal'
}

export function applyAccent(next: AccentKey, persist = true) {
  if (activeReturnRaf !== null) {
    window.cancelAnimationFrame(activeReturnRaf)
    activeReturnRaf = null
  }
  clearInlineThemeVars()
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
    let rafId: number | null = null
    let cancelled = false

    function stop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    function configure() {
      stop()
      let enabled = false
      let speed: AmbientSpeed = 'smooth'
      try {
        enabled = window.localStorage.getItem('arc-ambient') === 'on'
        const savedSpeed = window.localStorage.getItem('arc-ambient-speed')
        if (savedSpeed === 'calm' || savedSpeed === 'lively') speed = savedSpeed
      } catch {
        enabled = false
      }

      if (!enabled) {
        const startTokens = lastRenderedTokens
        const targetKey = getSavedAccent()
        document.documentElement.removeAttribute('data-ambient-speed')

        // Smoothly glide back from the current drifted color to the user's saved theme
        if (startTokens) {
          document.documentElement.setAttribute('data-ambient', 'on')
          const returnDuration = 900
          const startTime = performance.now()

          const stepBack = (now: number) => {
            if (cancelled) return
            const isDark = document.documentElement.classList.contains('dark')
            const target = (isDark ? DARK_PALETTES : LIGHT_PALETTES)[targetKey]
            const rawT = Math.min(1, (now - startTime) / returnDuration)
            const t = 0.5 - 0.5 * Math.cos(Math.PI * rawT)
            const rootStyle = document.documentElement.style

            for (const key of TOKEN_KEYS) {
              const [r1, g1, b1] = hexToRgb(startTokens[key])
              const [r2, g2, b2] = hexToRgb(target[key])
              rootStyle.setProperty(
                CSS_VAR_MAP[key],
                rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t),
              )
            }

            if (rawT < 1) {
              activeReturnRaf = window.requestAnimationFrame(stepBack)
            } else {
              activeReturnRaf = null
              applyAccent(targetKey, false)
              document.documentElement.removeAttribute('data-ambient')
            }
          }

          activeReturnRaf = window.requestAnimationFrame(stepBack)
          return
        }

        document.documentElement.removeAttribute('data-ambient')
        clearInlineThemeVars()
        return
      }

      if (activeReturnRaf !== null) {
        window.cancelAnimationFrame(activeReturnRaf)
        activeReturnRaf = null
      }

      document.documentElement.setAttribute('data-ambient', 'on')
      document.documentElement.setAttribute('data-ambient-speed', speed)

      const duration = SPEED_MS[speed]
      const initialAccent = getSavedAccent()
      let fromKey: AccentKey = ALL_ACCENTS.includes(initialAccent) ? initialAccent : 'teal'
      let toKey: AccentKey = pickRandomAccent(fromKey)
      let segmentStart = performance.now()

      const tick = (now: number) => {
        if (cancelled) return
        const isDark = document.documentElement.classList.contains('dark')
        const bank = isDark ? DARK_PALETTES : LIGHT_PALETTES

        let elapsed = now - segmentStart
        if (elapsed >= duration) {
          fromKey = toKey
          toKey = pickRandomAccent(fromKey)
          segmentStart = now
          elapsed = 0
        }

        // Smooth cosine ease-in-out: zero snap, zero blink, continuous single-hue flow
        const rawT = elapsed / duration
        const t = 0.5 - 0.5 * Math.cos(Math.PI * rawT)
        const from = bank[fromKey]
        const to = bank[toKey]
        const rootStyle = document.documentElement.style
        const snapshot = {} as TokenMap

        for (const key of TOKEN_KEYS) {
          const [r1, g1, b1] = hexToRgb(from[key])
          const [r2, g2, b2] = hexToRgb(to[key])
          const hex = rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t)
          snapshot[key] = hex
          rootStyle.setProperty(CSS_VAR_MAP[key], hex)
        }
        lastRenderedTokens = snapshot

        rafId = window.requestAnimationFrame(tick)
      }

      rafId = window.requestAnimationFrame(tick)
    }

    configure()
    window.addEventListener('arc-ambient-change', configure)
    return () => {
      cancelled = true
      stop()
      if (activeReturnRaf !== null) {
        window.cancelAnimationFrame(activeReturnRaf)
        activeReturnRaf = null
      }
      window.removeEventListener('arc-ambient-change', configure)
      clearInlineThemeVars()
    }
  }, [])

  return (
    <div
      className="arc-ambient-layer pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    />
  )
}

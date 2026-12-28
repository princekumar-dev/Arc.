import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Logo } from '../../components/ui'
import { ThemeToggle } from '../../components/ThemeToggle'
import { AuthIllustration } from '../../components/HeroArt'
import { Alert, useToast } from '../../components/Toast'
import { arcApi, setAuthToken } from '../../lib/api'

const API_BASE = import.meta.env.VITE_API_URL || '/api'
const SHOW_OAUTH_PROVIDERS = false

const providers = [
  {
    name: 'Google',
    mark: (
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M21.6 12.23c0-.74-.07-1.45-.19-2.13H12v4.03h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.74 2.98-4.3 2.98-7.42Z"
        />
        <path
          fill="#34A853"
          d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.24-2.5c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.06v2.58A10 10 0 0 0 12 22Z"
        />
        <path fill="#FBBC05" d="M6.41 13.9a6 6 0 0 1 0-3.82V7.5H3.06a10 10 0 0 0 0 9l3.35-2.6Z" />
        <path
          fill="#EA4335"
          d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.98 14.7 2 12 2A10 10 0 0 0 3.06 7.5l3.35 2.58C7.2 7.72 9.4 5.96 12 5.96Z"
        />
      </svg>
    ),
  },
  {
    name: 'GitHub',
    mark: (
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
        <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
      </svg>
    ),
  },
  {
    name: 'Microsoft',
    mark: (
      <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
        <rect x="2" y="2" width="9.5" height="9.5" fill="#F25022" />
        <rect x="12.5" y="2" width="9.5" height="9.5" fill="#7FBA00" />
        <rect x="2" y="12.5" width="9.5" height="9.5" fill="#00A4EF" />
        <rect x="12.5" y="12.5" width="9.5" height="9.5" fill="#FFB900" />
      </svg>
    ),
  },
]

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}) {
  const [notice, setNotice] = useState<string | null>(null)
  const navigate = useNavigate()
  const toast = useToast()

  // Handle real OAuth callback redirect (?token=... or ?oauth_error=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('token')
    const oauthError = params.get('oauth_error')
    if (oauthError) {
      const msg = `Sign-in failed (${oauthError}). Please try again.`
      setNotice(msg)
      toast.error({ title: 'Sign-in failed', message: msg })
      return
    }
    if (token) {
      setAuthToken(token)
      arcApi.auth
        .me()
        .then((res) => {
          try {
            window.localStorage.setItem('arc-user', JSON.stringify(res.user))
          } catch {
            // ignore storage errors
          }
          navigate('/app', { replace: true })
        })
        .catch(() => {
          setNotice('Could not complete sign-in. Please try again.')
        })
    }
  }, [navigate])

  async function startOAuth(providerName: string) {
    const slug = providerName.toLowerCase()
    setNotice(null)
    try {
      const resp = await fetch(`${API_BASE}/auth/oauth/status`)
      if (resp.ok) {
        const status = (await resp.json()) as Record<string, boolean>
        if (!status[slug]) {
          setNotice(
            `${providerName} OAuth is free — add ${slug.toUpperCase()}_CLIENT_ID & ${slug.toUpperCase()}_CLIENT_SECRET in backend/.env to activate.`,
          )
          return
        }
        window.location.href = `${API_BASE}/auth/oauth/${slug}`
        return
      }
      setNotice('Backend server is unreachable. Start `cd backend && npm run dev`.')
    } catch {
      setNotice('Backend server is unreachable. Start `cd backend && npm run dev`.')
    }
  }

  return (
    <div className="grid min-h-dvh w-full overflow-x-hidden bg-ground lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      {/* Left theme-aware editorial panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-navy-line bg-navy px-10 py-9 text-on-navy transition-colors duration-300 lg:flex xl:px-14 xl:py-11">
        <Link to="/" aria-label="Arc home" className="w-fit">
          <Logo size={30} onDark />
        </Link>

        <div className="mx-auto my-auto w-full max-w-[460px] py-6">
          <AuthIllustration className="mx-auto mb-7 h-auto w-full max-w-[320px] xl:max-w-[360px]" />
          <p className="num text-[11px] uppercase tracking-[0.12em] text-primary">
            Plan · Execute · Adapt
          </p>
          <h2 className="font-editorial mt-3 text-[clamp(2rem,3.4vw,2.75rem)] font-normal leading-[1.06] text-on-navy">
            Define objectives. Let the agent handle the <span className="italic text-primary">execution.</span>
          </h2>
          <p className="mt-4 max-w-[42ch] text-[15px] leading-relaxed text-on-navy-muted">
            High-level goals become persisted, dependency-aware task graphs — scheduled, recovered, and supervised in one calm console.
          </p>
        </div>

        <p className="num text-[11.5px] text-on-navy-muted/80">
          Arc · Autonomous Background Task Agent
        </p>
      </aside>

      {/* Right parchment auth surface */}
      <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-8 sm:px-8 lg:px-10">
        {/* Top bar for mobile logo + theme toggle */}
        <div className="mb-6 flex w-full max-w-[440px] items-center justify-between lg:absolute lg:top-6 lg:right-6 lg:mb-0 lg:w-auto lg:justify-end">
          <Link to="/" className="flex w-fit lg:hidden" aria-label="Arc home">
            <Logo size={30} />
          </Link>
          <ThemeToggle />
        </div>

        <div className="w-full max-w-[440px]">
          <div className="rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
            <h1 className="font-editorial text-[clamp(1.75rem,3vw,2rem)] font-normal leading-tight text-ink">
              {title}
            </h1>
            <p className="mt-1.5 text-[14px] text-muted">{subtitle}</p>

            <div className="mt-5">{children}</div>

            {SHOW_OAUTH_PROVIDERS ? (
              <>
                <div className="my-5 flex items-center gap-3.5">
                  <span className="h-px flex-1 bg-line" />
                  <span className="num text-[11px] uppercase tracking-[0.08em] text-muted">or</span>
                  <span className="h-px flex-1 bg-line" />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {providers.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => void startOAuth(p.name)}
                      className="inline-flex h-10.5 cursor-pointer items-center justify-center rounded-control border border-line bg-surface-elevated text-muted transition-colors duration-150 hover:border-line-strong hover:bg-surface-soft hover:text-ink"
                      aria-label={`Continue with ${p.name}`}
                    >
                      {p.mark}
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {notice ? (
              <Alert
                tone="warning"
                title="Attention"
                message={notice}
                onDismiss={() => setNotice(null)}
                className="mt-4"
              />
            ) : null}
          </div>

          <p className="mt-5 text-center text-[14px] text-muted">{footer}</p>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { Button, Field } from '../../components/ui'
import { Alert, useToast } from '../../components/Toast'
import { arcApi, setAuthToken } from '../../lib/api'
import { AuthShell } from './AuthShell'

export default function Login() {
  const navigate = useNavigate()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    document.title = 'Sign in — Arc'
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (!email.trim()) next.email = 'Enter your email address.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'That email address doesn’t look right.'
    if (!password) next.password = 'Enter your password.'
    else if (password.length < 8) next.password = 'Passwords are at least 8 characters.'
    setErrors(next)
    if (Object.keys(next).length) return

    setSubmitting(true)
    try {
      const res = await arcApi.auth.login({ email: email.trim(), password })
      setAuthToken(res.token)
      try {
        window.localStorage.setItem('arc-user', JSON.stringify(res.user))
      } catch {
        // ignore storage errors
      }
      toast.success({
        title: 'Welcome back',
        message: 'Signed in to your Arc workspace.',
      })
      navigate('/app')
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to sign in right now. Please try again.'
      setErrors({ form: message })
      toast.error({
        title: 'Sign-in failed',
        message,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Welcome Back!"
      subtitle="Sign in to supervise your background agents."
      footer={
        <>
          Don’t have an account?{' '}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Sign Up
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {errors.form ? (
          <Alert
            tone="error"
            title="Couldn’t sign you in"
            message={errors.form}
            onDismiss={() => setErrors((prev) => ({ ...prev, form: undefined }))}
          />
        ) : null}

        <Field
          label="Email Address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@university.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          icon={<Mail size={16} />}
        />

        <div>
          <Field
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            icon={<Lock size={16} />}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="mt-2 cursor-pointer text-[13px] font-medium text-muted transition-colors hover:text-primary"
          >
            {showPassword ? (
              <span className="inline-flex items-center gap-1.5">
                <EyeOff size={14} /> Hide password
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Eye size={14} /> Show password
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13.5px] text-muted">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-line-strong accent-primary"
              defaultChecked
            />
            Remember me
          </label>
          <Link to="/register" className="text-[13px] font-medium text-primary hover:underline">
            Create account
          </Link>
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Login'}
        </Button>
      </form>
    </AuthShell>
  )
}

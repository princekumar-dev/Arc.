import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react'
import { Button, Field } from '../../components/ui'
import { Alert, useToast } from '../../components/Toast'
import { arcApi, setAuthToken } from '../../lib/api'
import { AuthShell } from './AuthShell'

export default function Register() {
  const navigate = useNavigate()
  const toast = useToast()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [errors, setErrors] = useState<{
    name?: string
    email?: string
    password?: string
    agreed?: string
    form?: string
  }>({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    document.title = 'Create account — Arc'
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (!name.trim()) next.name = 'Enter your full name.'
    if (!email.trim()) next.email = 'Enter your email address.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'That email address doesn’t look right.'
    if (!password) next.password = 'Choose a password.'
    else if (password.length < 8) next.password = 'Use at least 8 characters.'
    if (!agreed) next.agreed = 'Accept the terms to continue.'
    setErrors(next)
    if (Object.keys(next).length) return

    setSubmitting(true)
    try {
      const res = await arcApi.auth.register({
        fullName: name.trim(),
        email: email.trim(),
        password,
      })
      setAuthToken(res.token)
      try {
        window.localStorage.setItem('arc-user', JSON.stringify(res.user))
      } catch {
        // ignore storage errors
      }
      toast.success({
        title: 'Account created',
        message: 'Welcome to Arc. Your workspace is ready.',
      })
      navigate('/app')
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to create your account right now. Please try again.'
      setErrors({ form: message })
      toast.error({
        title: 'Sign-up failed',
        message,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Create Account"
      subtitle="Launch your autonomous task execution workspace."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Login
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {errors.form ? (
          <Alert
            tone="error"
            title="Couldn’t create account"
            message={errors.form}
            onDismiss={() => setErrors((prev) => ({ ...prev, form: undefined }))}
          />
        ) : null}

        <Field
          label="Full Name"
          name="name"
          autoComplete="name"
          placeholder="Prince"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          icon={<User size={16} />}
        />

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
            autoComplete="new-password"
            placeholder="At least 8 characters"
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

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px] leading-relaxed text-muted">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong accent-primary"
            />
            <span>I agree to the Terms of Service and Privacy Policy.</span>
          </label>
          {errors.agreed ? (
            <p className="mt-1.5 text-[13px] font-medium text-danger">{errors.agreed}</p>
          ) : null}
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign Up'}
        </Button>
      </form>
    </AuthShell>
  )
}

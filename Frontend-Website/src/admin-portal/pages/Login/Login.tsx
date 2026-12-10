import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import '@fontsource-variable/plus-jakarta-sans'
import { AuthLoginCarousel } from '../../../seller-portal/components/AuthLoginCarousel'
import { AccountButton, AccountField } from '../../../seller-portal/components/V2AccountSettings'
import { EASE } from '../../../seller-portal/lib/motion'
import { useAdminLogin } from '../../data/useAdminLogin'
import { requestAdminPasswordReset, resetAdminPassword } from '../../lib/api'
import { getLastAdminEmail, getStoredAdmin } from '../../lib/session'
import '../../../seller-portal/pages/v2-login.css'

// Sign in, "Forgot password?" and the emailed reset link share this page, like
// the seller portal's V2Login. Admin reset links only ever go to the business
// inbox (CONTACT_EMAIL on the server), so the copy says so.
export default function Login() {
  const { login, loading, error, clearError } = useAdminLogin()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const reduced = useReducedMotion()
  const recovering = location.pathname === '/forgot-password'
  const resetting = location.pathname === '/reset-password'
  const mode = resetting ? 'set-password' : recovering ? 'reset' : 'login'
  const resetToken = searchParams.get('token')?.trim() ?? ''
  const [email, setEmail] = useState(getLastAdminEmail)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [resetEmailSent, setResetEmailSent] = useState(false)
  const [passwordResetDone, setPasswordResetDone] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const from = (location.state as { from?: string } | null)?.from
  const signedInDestination = from && !/^\/(?:login|forgot-password|reset-password)(?:[/?#]|$)/.test(from) ? from : '/dashboard'

  useEffect(() => {
    document.title = `${resetting ? 'Choose a new password' : recovering ? 'Reset admin password' : 'Admin sign in'} · The Boat Brokers`
  }, [recovering, resetting])

  if (getStoredAdmin() && !resetting) {
    return <Navigate to={signedInDestination} replace />
  }

  function update(field: string, setter: (value: string) => void) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      setter(event.target.value)
      setFieldErrors((current) => ({ ...current, [field]: '' }))
      clearError()
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!resetting && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.'
    if (mode === 'login' && !password) next.password = 'Enter your password.'
    if (resetting && password.length < 8) next.password = 'Use at least 8 characters.'
    if (resetting && confirmation !== password) next.confirmation = 'Your passwords must match.'
    if (resetting && !resetToken) next.password = 'This reset link is missing or invalid. Please request a new one.'
    setFieldErrors(next)
    if (Object.keys(next).length) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }

    if (mode === 'login') {
      const admin = await login(email.trim(), password)
      if (admin) navigate(signedInDestination, { replace: true })
      return
    }

    setSubmitting(true)
    try {
      if (recovering) {
        await requestAdminPasswordReset(email.trim())
        setResetEmailSent(true)
      } else {
        await resetAdminPassword(resetToken, password)
        setPassword('')
        setConfirmation('')
        setPasswordResetDone(true)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      setFieldErrors(recovering ? { email: message } : { password: message })
    } finally {
      setSubmitting(false)
    }
  }

  const title = resetting
    ? passwordResetDone
      ? 'Password updated.'
      : 'Choose a new password.'
    : recovering
      ? resetEmailSent
        ? 'Check the business inbox.'
        : 'A fresh start.'
      : 'Welcome back.'
  const intro = resetting
    ? passwordResetDone
      ? 'You can sign in with your new password.'
      : 'Pick something memorable — at least 8 characters.'
    : recovering
      ? resetEmailSent
        ? 'If that email belongs to an admin, a reset link was sent to the business inbox. It expires in one hour.'
        : 'Enter your admin email. For security, the reset link goes to the business inbox, not to the address you type.'
      : 'Sign in to your admin workspace.'

  return (
    <main className="v2-login-page">
      <div className="v2-login-shell">
        <AuthLoginCarousel brandTo="/admin-portal/login" brandLabel="The Boat Brokers admin sign in" brandAsAnchor />
        <section className="v2-login-form-side" aria-labelledby="v2-login-title">
          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              className="v2-login-form-content"
              initial={reduced ? false : { opacity: 0, y: 28, filter: 'blur(12px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
              exit={{ opacity: 0, y: reduced ? 0 : -8, transition: { duration: reduced ? 0 : 0.12 } }}
              transition={{ duration: reduced ? 0 : 1.05, ease: EASE }}
              onAnimationComplete={() => document.getElementById('v2-login-title')?.focus({ preventScroll: true })}
            >
              <p className="v2-login-eyebrow">Admin portal</p>
              <h1 id="v2-login-title" tabIndex={-1}>
                {title}
              </h1>
              <p className="v2-login-intro">{intro}</p>
              {passwordResetDone ? (
                <AccountButton kind="primary" arrow="right" type="button" onClick={() => navigate('/login', { replace: true })}>
                  Back to sign in
                </AccountButton>
              ) : resetEmailSent ? (
                <Link className="v2-login-back" to="/login" state={location.state}>
                  <ArrowLeft size={14} />
                  Back to sign in
                </Link>
              ) : (
                <form className="v2-login-form" noValidate onSubmit={handleSubmit} ref={formRef}>
                  {!resetting && (
                    <AccountField
                      label="Email address"
                      type="email"
                      name="email"
                      autoComplete="username"
                      placeholder="admin@example.com"
                      value={email}
                      onChange={update('email', setEmail)}
                      error={fieldErrors.email}
                      markedInvalid={mode === 'login' && Boolean(error) && !fieldErrors.email}
                      required
                    />
                  )}
                  {!recovering && (
                    <AccountField
                      label={resetting ? 'New password' : 'Password'}
                      name="password"
                      secret
                      autoComplete={resetting ? 'new-password' : 'current-password'}
                      placeholder={resetting ? 'At least 8 characters' : 'Your password'}
                      value={password}
                      onChange={update('password', setPassword)}
                      error={fieldErrors.password || (mode === 'login' ? error : null) || undefined}
                      required
                    />
                  )}
                  {resetting && (
                    <AccountField
                      label="Confirm password"
                      name="confirmation"
                      secret
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={confirmation}
                      onChange={update('confirmation', setConfirmation)}
                      error={fieldErrors.confirmation}
                      required
                    />
                  )}
                  {mode === 'login' && (
                    <Link className="v2-login-forgot" to="/forgot-password" state={location.state}>
                      Forgot password?
                    </Link>
                  )}
                  <AccountButton kind="primary" arrow="right" type="submit" disabled={loading || submitting}>
                    {resetting
                      ? 'Update password'
                      : recovering
                        ? submitting
                          ? 'Sending…'
                          : 'Send reset link'
                        : loading
                          ? 'Signing in…'
                          : 'Sign in'}
                  </AccountButton>
                </form>
              )}
              {(recovering || resetting) && !resetEmailSent && !passwordResetDone && (
                <Link className="v2-login-back" to="/login" state={location.state}>
                  <ArrowLeft size={14} />
                  Back to sign in
                </Link>
              )}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    </main>
  )
}

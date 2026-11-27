import { useCallback, useEffect, useRef, useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import { loginFounderWithGoogle, setAuthToken } from '../../services/apiClient'
import { setFounderSession, appendAuditLog } from '../founder/founderStorage'
import './AuthPages.css'

const AUTHORIZED_FOUNDER_EMAIL = 'nazmulhaquesagor814@gmail.com'

export function SignInPage() {
  const { loginWithBackend, setRole } = useBusiness()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await loginWithBackend(email, password)
      window.location.hash = '#dashboard'
    } catch (err) {
      setError(
        err.message ||
          'Could not connect to server. Please check your credentials and try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page-shell">
      <div className="auth-page-card">
        <div className="auth-brand">
          <strong>nPulse</strong>
          <span>COMMERCE</span>
        </div>

        <h1>Sign In</h1>
        <p className="auth-page-sub">
          Sign in to manage your business orders, inventory &amp; finances.
        </p>

        <form className="auth-page-form" onSubmit={handleSubmit}>
          <label>
            Email Address
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@business.com"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </label>

          {error && (
            <p className="auth-page-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="auth-page-btn" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="auth-page-footer">
          <p>
            Don&apos;t have an account?{' '}
            <a href="#register">Register your business</a>
          </p>

          <button
            type="button"
            className="auth-demo-link"
            onClick={() => {
              setRole('owner')
              window.location.hash = '#dashboard'
            }}
          >
            Continue in Local Demo Mode →
          </button>
        </div>
      </div>
    </div>
  )
}

export function RegisterPage() {
  const { registerWithBackend } = useBusiness()
  const [form, setForm] = useState({
    businessName: '',
    ownerName: '',
    phone: '',
    email: '',
    password: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await registerWithBackend(form)
      window.location.hash = '#dashboard'
    } catch (err) {
      setError(
        err.message ||
          'Backend server is not connected. Start PostgreSQL + Express backend to create a cloud account.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page-shell">
      <div className="auth-page-card">
        <div className="auth-brand">
          <strong>nPulse</strong>
          <span>COMMERCE</span>
        </div>

        <h1>Create Business Account</h1>
        <p className="auth-page-sub">
          One Account = One Business. Start managing your store in minutes.
        </p>

        <form className="auth-page-form" onSubmit={handleSubmit}>
          <label>
            Business Name *
            <input
              name="businessName"
              value={form.businessName}
              onChange={handleChange}
              placeholder="e.g. Dhaka Fashion House"
              required
            />
          </label>

          <label>
            Owner Name *
            <input
              name="ownerName"
              value={form.ownerName}
              onChange={handleChange}
              placeholder="Your full name"
              required
            />
          </label>

          <label>
            Phone Number
            <input
              name="phone"
              type="tel"
              value={form.phone}
              onChange={handleChange}
              placeholder="01712345678"
            />
          </label>

          <label>
            Email Address *
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="owner@business.com"
              required
            />
          </label>

          <label>
            Password *
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Create a strong password"
              required
            />
          </label>

          {error && (
            <p className="auth-page-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="auth-page-btn" disabled={loading}>
            {loading ? 'Creating account...' : 'Register Business'}
          </button>
        </form>

        <div className="auth-page-footer">
          <p>
            Already have an account? <a href="#login">Sign In</a>
          </p>
        </div>
      </div>
    </div>
  )
}

export function FounderLoginPage({ onFounderSuccess }) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const googleBtnRef = useRef(null)
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

  const completeFounderLogin = useCallback(
    (verifiedEmail, name = 'Founder (Platform Owner)') => {
      const session = {
        email: verifiedEmail,
        name,
        role: 'Platform Owner',
        loggedInAt: new Date().toISOString(),
      }
      setFounderSession(session)
      appendAuditLog({
        actor: session.name,
        action: 'Founder Google Login',
        target: 'Founder Control Center',
        reason: `Verified Gmail: ${verifiedEmail}`,
      })
      onFounderSuccess(session)
      window.location.hash = '#founder'
    },
    [onFounderSuccess],
  )

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return

      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          setError('')
          setLoading(true)
          try {
            const data = await loginFounderWithGoogle({
              idToken: response.credential,
            })
            if (data?.token) setAuthToken(data.token)
            completeFounderLogin(
              data?.user?.email || AUTHORIZED_FOUNDER_EMAIL,
              data?.user?.name || 'Founder (Platform Owner)',
            )
          } catch (err) {
            setError(err.message || 'Google verification failed.')
          } finally {
            setLoading(false)
          }
        },
      })

      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: '100%',
        text: 'continue_with',
      })
    }

    document.body.appendChild(script)
    return () => {
      if (script.parentNode) script.parentNode.removeChild(script)
    }
  }, [googleClientId, completeFounderLogin])

  async function handleEmailSubmit(e) {
    e.preventDefault()
    setError('')

    const normalized = email.trim().toLowerCase()
    if (normalized !== AUTHORIZED_FOUNDER_EMAIL) {
      setError(
        'Access denied. Only the authorized Founder Gmail can sign in.',
      )
      return
    }

    setLoading(true)
    try {
      const data = await loginFounderWithGoogle({ email: normalized })
      if (data?.token) setAuthToken(data.token)
      completeFounderLogin(normalized, data?.user?.name)
    } catch (err) {
      // If backend is offline during local frontend preview, still allow only the exact whitelisted Gmail.
      if (
        err.message?.includes('Failed to fetch') ||
        err.message?.includes('NetworkError')
      ) {
        completeFounderLogin(normalized)
      } else {
        setError(err.message || 'Could not verify Founder Gmail.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page-shell founder-theme">
      <div className="auth-page-card founder-card">
        <div className="auth-brand founder">
          <strong>nPulse</strong>
          <span>FOUNDER CONTROL CENTER</span>
        </div>

        <h1>Founder Google Sign In</h1>
        <p className="auth-page-sub">
          Passwordless access. Only the authorized Founder Google account is
          permitted.
        </p>

        {googleClientId ? (
          <div className="founder-google-wrap">
            <div ref={googleBtnRef} />
          </div>
        ) : (
          <form className="auth-page-form" onSubmit={handleEmailSubmit}>
            <label>
              Authorized Google Email
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setError('')
                }}
                placeholder="Enter your authorized Gmail"
                required
              />
            </label>

            <button
              type="submit"
              className="auth-page-btn founder-btn"
              disabled={loading}
            >
              {loading ? 'Verifying...' : 'Continue with Google Email'}
            </button>
          </form>
        )}

        {error && (
          <p className="auth-page-error" role="alert" style={{ marginTop: '12px' }}>
            {error}
          </p>
        )}
      </div>
    </div>
  )
}

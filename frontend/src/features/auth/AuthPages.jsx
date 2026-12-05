import { useCallback, useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import {
  requestPasswordReset,
  confirmPasswordReset,
  requestFounderOtp,
  verifyFounderOtp,
  setAuthToken,
} from '../../services/apiClient'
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
            <a href="#forgot-password">Forgot Password?</a>
          </p>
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

export function ForgotPasswordPage() {
  const [step, setStep] = useState('request')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function handleRequestOtp(e) {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      const data = await requestPasswordReset(email.trim())
      setMessage(
        data.message ||
          'A 6-digit OTP code has been sent to your email (valid for 5 minutes).',
      )
      setStep('verify')
    } catch (err) {
      setError(err.message || 'Could not send OTP code.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      const data = await confirmPasswordReset({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      })
      setMessage(data.message || 'Password updated successfully!')
      setStep('done')
    } catch (err) {
      setError(err.message || 'Invalid or expired OTP code.')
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

        <h1>Reset Password</h1>
        <p className="auth-page-sub">
          {step === 'request'
            ? 'Enter your account email to receive a 6-digit OTP code (valid for 5 minutes).'
            : step === 'verify'
              ? `Enter the 6-digit OTP sent to ${email} and set your new password.`
              : 'Your password has been updated securely.'}
        </p>

        {message && (
          <p
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              background: '#f0fdf4',
              color: '#15803d',
              fontSize: '12px',
              margin: '0 0 12px',
            }}
          >
            {message}
          </p>
        )}

        {step === 'request' && (
          <form className="auth-page-form" onSubmit={handleRequestOtp}>
            <label>
              Email Address *
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@business.com"
                required
              />
            </label>

            {error && (
              <p className="auth-page-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="auth-page-btn" disabled={loading}>
              {loading ? 'Sending OTP...' : 'Send 6-Digit OTP Code'}
            </button>
          </form>
        )}

        {step === 'verify' && (
          <form className="auth-page-form" onSubmit={handleResetPassword}>
            <label>
              6-Digit OTP Code (5 min expiry) *
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. 482910"
                required
              />
            </label>

            <label>
              New Password (min 6 chars) *
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                required
              />
            </label>

            {error && (
              <p className="auth-page-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="auth-page-btn" disabled={loading}>
              {loading ? 'Updating...' : 'Verify OTP & Update Password'}
            </button>

            <button
              type="button"
              className="auth-demo-link"
              onClick={() => {
                setStep('request')
                setError('')
              }}
            >
              Resend / Change Email
            </button>
          </form>
        )}

        {step === 'done' && (
          <button
            type="button"
            className="auth-page-btn"
            style={{ width: '100%' }}
            onClick={() => {
              window.location.hash = '#login'
            }}
          >
            Go to Sign In →
          </button>
        )}

        <div className="auth-page-footer">
          <p>
            Remembered your password? <a href="#login">Sign In</a>
          </p>
        </div>
      </div>
    </div>
  )
}

export function FounderLoginPage({ onFounderSuccess }) {
  const [step, setStep] = useState('request')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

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
        action: 'Founder OTP Login',
        target: 'Founder Control Center',
        reason: `Verified Gmail OTP: ${verifiedEmail}`,
      })
      onFounderSuccess(session)
      window.location.hash = '#founder'
    },
    [onFounderSuccess],
  )

  async function handleRequestOtp(e) {
    e.preventDefault()
    setError('')
    setMessage('')

    const normalized = email.trim().toLowerCase()
    if (normalized !== AUTHORIZED_FOUNDER_EMAIL) {
      setError(
        'Access denied. Only the authorized Founder Gmail can request an OTP.',
      )
      return
    }

    setLoading(true)
    try {
      const data = await requestFounderOtp(normalized)
      setMessage(
        data.message ||
          'A 6-digit OTP has been sent to your Gmail (valid for 5 minutes).',
      )
      setStep('verify')
    } catch (err) {
      setError(err.message || 'Could not send Founder OTP.')
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const data = await verifyFounderOtp({
        email: email.trim().toLowerCase(),
        code: code.trim(),
      })
      if (data?.token) setAuthToken(data.token)
      completeFounderLogin(
        data?.user?.email || AUTHORIZED_FOUNDER_EMAIL,
        data?.user?.name || 'Founder (Platform Owner)',
      )
    } catch (err) {
      setError(err.message || 'Invalid or expired OTP code.')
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

        <h1>Founder Email OTP Sign In</h1>
        <p className="auth-page-sub">
          {step === 'request'
            ? 'Passwordless security. Enter your authorized Gmail to receive a 5-minute OTP code.'
            : `Enter the 6-digit OTP code sent to ${email}.`}
        </p>

        {message && (
          <p
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              background: '#f0fdf4',
              color: '#15803d',
              fontSize: '12px',
              margin: '0 0 12px',
            }}
          >
            {message}
          </p>
        )}

        {step === 'request' ? (
          <form className="auth-page-form" onSubmit={handleRequestOtp}>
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
              {loading ? 'Sending OTP...' : 'Send 6-Digit Login OTP'}
            </button>
          </form>
        ) : (
          <form className="auth-page-form" onSubmit={handleVerifyOtp}>
            <label>
              6-Digit OTP Code (5 min expiry)
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value)
                  setError('')
                }}
                placeholder="e.g. 482910"
                required
              />
            </label>

            <button
              type="submit"
              className="auth-page-btn founder-btn"
              disabled={loading}
            >
              {loading ? 'Verifying...' : 'Verify OTP & Enter'}
            </button>

            <button
              type="button"
              className="auth-demo-link"
              onClick={() => {
                setStep('request')
                setCode('')
                setError('')
              }}
            >
              Resend OTP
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

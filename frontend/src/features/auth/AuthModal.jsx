import { useState } from 'react'
import { useBusiness } from '../../contexts/BusinessContext'
import './AuthModal.css'

export default function AuthModal({ onClose }) {
  const {
    isAuthenticated,
    authUser,
    loginWithBackend,
    registerWithBackend,
    logoutAccount,
  } = useBusiness()

  const [mode, setMode] = useState('login')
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
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (mode === 'login') {
        await loginWithBackend(form.email, form.password)
      } else {
        await registerWithBackend(form)
      }
      onClose()
    } catch (err) {
      setError(
        err.message ||
          'Could not connect to backend. Make sure PostgreSQL & Express server are running.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="auth-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        <div className="auth-modal-head">
          <div>
            <p className="auth-eyebrow">NPULSE CLOUD ACCOUNT</p>
            <h3 id="auth-modal-title">
              {isAuthenticated
                ? 'Connected Account'
                : mode === 'login'
                  ? 'Sign In to nPulse'
                  : 'Create Business Account'}
            </h3>
          </div>
          <button
            type="button"
            className="auth-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {isAuthenticated && authUser ? (
          <div className="auth-connected-box">
            <p>
              <strong>Name:</strong> {authUser.name}
            </p>
            <p>
              <strong>Email:</strong> {authUser.email}
            </p>
            <p>
              <strong>Role:</strong> {authUser.role}
            </p>
            <button
              type="button"
              className="auth-danger-btn"
              onClick={() => {
                logoutAccount()
                onClose()
              }}
            >
              Sign Out (Return to Local Demo)
            </button>
          </div>
        ) : (
          <>
            <div className="auth-tabs">
              <button
                type="button"
                className={mode === 'login' ? 'active' : ''}
                onClick={() => {
                  setMode('login')
                  setError('')
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={mode === 'register' ? 'active' : ''}
                onClick={() => {
                  setMode('register')
                  setError('')
                }}
              >
                Register Business
              </button>
            </div>

            <form className="auth-form" onSubmit={handleSubmit}>
              {mode === 'register' && (
                <>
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
                      placeholder="Your name"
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
                </>
              )}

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
                  placeholder="••••••••"
                  required
                />
              </label>

              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="auth-submit-btn"
                disabled={loading}
              >
                {loading
                  ? 'Connecting...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  )
}

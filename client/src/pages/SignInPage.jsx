import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/useAuth.js'
import DatabaseStatus from '../features/auth/DatabaseStatus.jsx'

function SignInPage() {
  const { user, setUser, isLoading, error: authError, clearError } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const requestedPath = location.state?.from?.pathname
  const destination = requestedPath && requestedPath !== '/' && requestedPath.startsWith('/') && !requestedPath.startsWith('//')
    ? requestedPath
    : '/app'
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [showWelcome, setShowWelcome] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setMessage('')
    clearError()

    if (mode === 'register' && password !== confirmPassword) {
      setMessage('The passwords do not match. Please try again.')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const result = await response.json()

      if (!response.ok) {
        setMessage(result.error || 'We could not sign you in. Please try again.')
        return
      }

      setUser(result.user)
      setShowWelcome(true)
      setPassword('')
      setConfirmPassword('')
    } catch {
      setMessage('Could not reach the sign-in service. Start the server and try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLogout = async () => {
    setMessage('')

    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) {
        const result = await response.json()
        setMessage(result.error || 'Could not sign out. Please try again.')
        return
      }

      setUser(null)
      setPassword('')
      setMessage('You are signed out.')
    } catch {
      setMessage('Could not reach the sign-in service. Please try again.')
    }
  }

  return (
    <div className="page page--sign-in">
      <section className="sign-in-wrap content-wrap page-enter">
        <div className="sign-in-copy">
          <p className="eyebrow">DUKAAN BUSINESS OS</p>
          <h1>Keep your shop in sync, wherever you work.</h1>
          <p>Sign in to access your shop dashboard and sync inventory, sales, and customer balances.</p>
        </div>

        {user ? (
          <section className="sign-in-card" aria-labelledby="signed-in-heading">
            <div className="sign-in-card__heading">
              <span className="brand__mark" aria-hidden="true">
                D
              </span>
              <div>
                <h2 id="signed-in-heading">Dukaan account</h2>
                <p>{user.email}</p>
              </div>
            </div>
            <p className="form-status">
              Your shop data is connected to this account.
            </p>
            <button
              className="button button--secondary button--full"
              type="button"
              onClick={handleLogout}
            >
              Sign out
            </button>
            <Link className="text-link" to="/app">
              Return to the business dashboard
            </Link>
            <Link className="text-link" to="/" style={{ marginTop: '0.4rem', opacity: 0.85 }}>
              ← Return to store website
            </Link>
            {message && (
              <p className="form-status" role="status">
                {message}
              </p>
            )}
          </section>
        ) : (
          <form className="sign-in-card" onSubmit={handleSubmit}>
            <div className="sign-in-card__heading">
              <span className="brand__mark" aria-hidden="true">
                D
              </span>
              <div>
                <h2>{mode === 'register' ? 'Create your Dukaan account' : 'Sign in to Dukaan'}</h2>
                <p>
                  {mode === 'register'
                    ? 'Create an account to sync your shop data securely.'
                    : 'Use your account to sync your business data.'}
                </p>
              </div>
            </div>
            <DatabaseStatus />
            <label className="form-field" htmlFor="sign-in-email">
              <span>Email</span>
              <input
                id="sign-in-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label className="form-field" htmlFor="sign-in-password">
              <span>Password</span>
              <input
                id="sign-in-password"
                name="password"
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            {mode === 'register' && (
              <label className="form-field" htmlFor="sign-in-confirm-password">
                <span>Confirm password</span>
                <input
                  id="sign-in-confirm-password"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </label>
            )}
            <button
              className="button button--primary button--full"
              type="submit"
              disabled={isLoading || isSubmitting}
            >
              {isLoading
                ? 'Checking...'
                : isSubmitting
                  ? 'Please wait...'
                  : mode === 'register'
                    ? 'Create account'
                    : 'Sign in'}
              {!isLoading && !isSubmitting && <span aria-hidden="true">→</span>}
            </button>
            <p className="sign-in-card__switch">
              {mode === 'register' ? 'Already have an account?' : 'New here?'}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'register' ? 'login' : 'register')
                  setMessage('')
                  setPassword('')
                  setConfirmPassword('')
                }}
              >
                {mode === 'register' ? 'Sign in' : 'Create an account'}
              </button>
            </p>
            <div style={{ textAlign: 'center', marginTop: '0.9rem' }}>
              <Link to="/" className="text-link" style={{ fontSize: '0.88rem', opacity: 0.85 }}>
                ← Back to Store Website
              </Link>
            </div>
            {(message || authError) && (
              <p className="form-status" role="status">
                {message || authError}
              </p>
            )}
          </form>
        )}
      </section>
      {showWelcome && (
        <div className="welcome-modal">
          <section
            className="welcome-modal__card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="welcome-heading"
          >
            <span className="brand__mark" aria-hidden="true">
              D
            </span>
            <h2 id="welcome-heading">Welcome to Dukaan!</h2>
            <p>You’re signed in as {user.email}.</p>
            <button
              className="button button--primary"
              type="button"
              onClick={() => navigate(destination, { replace: true })}
            >
              Continue
            </button>
          </section>
        </div>
      )}
    </div>
  )
}

export default SignInPage

import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Icon } from '../components/Icons.jsx';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { useAuth } from './useAuth.js';
import './auth.css';

export function Login() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'magic'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [providers, setProviders] = useState({ google: true, emailOtp: true });

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    let active = true;

    // Query Supabase public auth settings so unconfigured providers hide/disable cleanly
    fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.external) return;
        setProviders({
          google: Boolean(data.external.google),
          emailOtp: data.external.email !== false,
        });
      })
      .catch(() => {
        // Ignore network errors; buttons fall back to graceful error handling on click
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="auth-loading" role="status" aria-live="polite">
        <div className="spinner" />
        <span>Checking authentication…</span>
      </div>
    );
  }

  if (user) {
    const target = location.state?.from?.pathname || '/';
    return <Navigate to={target} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!supabase) return;

    setError('');
    setNotice('');
    setSubmitting(true);

    try {
      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
      } else if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setNotice(
            'Account created. Check your inbox to confirm your email address before signing in.'
          );
        }
      } else if (mode === 'magic') {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (otpError) throw otpError;
        setNotice('Magic link sent! Open the link in your email to sign in.');
      }
    } catch (err) {
      const message = err?.message || 'Authentication failed. Please try again.';
      if (mode === 'magic' && /provider|disabled|otp/i.test(message)) {
        setProviders((prev) => ({ ...prev, emailOtp: false }));
      }
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    if (!supabase) return;
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      const message = err?.message || 'Google sign-in is unavailable.';
      if (/provider|not enabled|unsupported/i.test(message)) {
        setProviders((prev) => ({ ...prev, google: false }));
        setError('Google OAuth is not enabled in this Supabase project.');
      } else {
        setError(message);
      }
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-heading">
        <div className="auth-brand">
          <div className="auth-logo">
            <Icon name="note" size={18} />
          </div>
          <h1 id="auth-heading" className="auth-title">
            Notes
          </h1>
        </div>
        <p className="auth-subtitle">
          Bilingual Markdown workspace with version snapshots and private sync.
        </p>

        {!isSupabaseConfigured && (
          <div className="auth-alert auth-alert-warning" role="alert">
            Supabase environment variables are missing. Copy <code>.env.example</code> to{' '}
            <code>.env</code> and set <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code>.
          </div>
        )}

        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            {error}
          </div>
        )}

        {notice && (
          <div className="auth-alert auth-alert-success" role="status">
            {notice}
          </div>
        )}

        <div className="auth-tabs" role="tablist" aria-label="Authentication method">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            className={`auth-tab ${mode === 'signin' ? 'active' : ''}`}
            onClick={() => {
              setMode('signin');
              setError('');
              setNotice('');
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setMode('signup');
              setError('');
              setNotice('');
            }}
          >
            Sign up
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'magic'}
            className={`auth-tab ${mode === 'magic' ? 'active' : ''}`}
            disabled={!providers.emailOtp}
            title={providers.emailOtp ? 'Sign in with email magic link' : 'Magic link disabled'}
            onClick={() => {
              setMode('magic');
              setError('');
              setNotice('');
            }}
          >
            Magic link
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="auth-email" className="field-label">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              className="field-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              disabled={!isSupabaseConfigured || submitting}
            />
          </div>

          {mode !== 'magic' && (
            <div>
              <label htmlFor="auth-password" className="field-label">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                className="field-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                minLength={6}
                required
                disabled={!isSupabaseConfigured || submitting}
              />
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary auth-submit"
            disabled={!isSupabaseConfigured || submitting}
          >
            {submitting
              ? 'Working…'
              : mode === 'signin'
                ? 'Sign in'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Send magic link'}
          </button>
        </form>

        {providers.google && (
          <>
            <div className="auth-divider">or</div>
            <button
              type="button"
              className="btn auth-oauth-btn"
              onClick={handleGoogleSignIn}
              disabled={!isSupabaseConfigured || submitting}
            >
              Continue with Google
            </button>
          </>
        )}

        <p className="auth-hint">Your notes are isolated to your account via Postgres RLS.</p>
      </section>
    </main>
  );
}

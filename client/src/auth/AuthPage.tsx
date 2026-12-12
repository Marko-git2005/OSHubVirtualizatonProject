import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext.js';
import { supabase } from './supabase.js';
import { OSHubLogo } from '../Logo.js';

type Mode = 'login' | 'register' | 'forgot';

export function AuthPage({ mode }: { mode: Mode }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        setMessage('Check your email and confirm your account before signing in.');
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setMessage('If an account exists for that address, a recovery email has been sent.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const destination = (location.state as { from?: string } | null)?.from ?? '/';
        navigate(destination, { replace: true });
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const title = { login: 'Access terminal', register: 'Create identity', forgot: 'Recover access' }[mode];
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-brand" to="/"><OSHubLogo /> OSHub</Link>
        <p className="eyebrow">SECURE VIRTUAL LABORATORY</p>
        <h1>{title}</h1>
        <form onSubmit={(event) => void submit(event)}>
          {mode === 'register' && <label>Display name<input value={displayName} maxLength={80} onChange={(event) => setDisplayName(event.target.value)} autoComplete="name" /></label>}
          <label>Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label>
          {mode !== 'forgot' && <label>Password<input required minLength={8} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>}
          <button className="primary-button" disabled={busy} type="submit">{busy ? 'Working…' : title}</button>
        </form>
        {message && <p className="auth-message" role="status">{message}</p>}
        <nav>
          {mode !== 'login' && <Link to="/login">Sign in</Link>}
          {mode !== 'register' && <Link to="/register">Create account</Link>}
          {mode !== 'forgot' && <Link to="/forgot-password">Forgot password?</Link>}
        </nav>
      </section>
    </main>
  );
}

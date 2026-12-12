import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext.js';

export function AuthCallback() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading) navigate(user ? '/' : '/login', { replace: true });
  }, [loading, navigate, user]);
  return <main className="auth-page"><p className="auth-status">Verifying your email…</p></main>;
}

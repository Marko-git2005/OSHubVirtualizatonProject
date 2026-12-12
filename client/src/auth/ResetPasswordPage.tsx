import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from './supabase.js';

export function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setMessage(error.message);
    else {
      setDone(true);
      setMessage('Password updated. You can return to OSHub.');
    }
  };
  return (
    <main className="auth-page"><section className="auth-card">
      <p className="eyebrow">ACCOUNT RECOVERY</p><h1>Set new password</h1>
      {!done && <form onSubmit={(event) => void submit(event)}><label>New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><button className="primary-button" type="submit">Update password</button></form>}
      {message && <p className="auth-message" role="status">{message}</p>}
      {done && <Link to="/">Return to OSHub</Link>}
    </section></main>
  );
}

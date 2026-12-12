import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { authenticatedFetch } from './supabase.js';

type Account = {
  user: { id: string; email?: string };
  profile: { display_name: string };
  roles: string[];
};

export function ProfilePage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    void authenticatedFetch('/api/auth/me').then(async (response) => {
      if (!response.ok) throw new Error('Could not load your profile.');
      return response.json() as Promise<Account>;
    }).then((result) => {
      setAccount(result);
      setDisplayName(result.profile.display_name);
    }).catch((error: Error) => setMessage(error.message));
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    const response = await authenticatedFetch('/api/auth/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName }),
    });
    const result = await response.json().catch(() => undefined);
    setMessage(response.ok ? 'Profile saved.' : result?.error ?? 'Could not save your profile.');
  };

  return <main className="auth-page"><section className="auth-card profile-card">
    <p className="eyebrow">ACCOUNT CONTROL</p><h1>Your profile</h1>
    {!account ? <p className="auth-message">{message || 'Loading profile…'}</p> : <>
      <dl><dt>Email</dt><dd>{account.user.email}</dd><dt>Role</dt><dd>{account.roles.join(', ')}</dd></dl>
      <form onSubmit={(event) => void save(event)}><label>Display name<input maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label><button className="primary-button" type="submit">Save profile</button></form>
      {message && <p className="auth-message" role="status">{message}</p>}
    </>}
    <Link to="/">← Return to terminal</Link>
  </section></main>;
}

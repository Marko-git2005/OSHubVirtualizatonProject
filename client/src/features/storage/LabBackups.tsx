import { useEffect, useState } from 'react';
import './storage.css';
import { authenticatedFetch } from '../../auth/supabase.js';

type Backup = { name: string; createdAt: number; sizeBytes: number };

export function LabBackups({ id }: { id: string }) {
    const [backups, setBackups] = useState<Backup[]>([]);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    const load = async () => {
        const response = await authenticatedFetch(`/api/backups/${id}`);
        if (!response.ok) throw new Error('Could not load backups.');
        setBackups(await response.json());
    };

    useEffect(() => {
        load().catch((error: Error) => setMessage(error.message));
    }, [id]);

    const run = async (label: string, action: () => Promise<Response>) => {
        setBusy(true);
        setMessage('');
        try {
            const response = await action();
            if (!response.ok) {
                const result = await response.json().catch(() => undefined);
                throw new Error(result?.error ?? `${label} failed.`);
            }
            await load();
            setMessage(`${label} complete.`);
        } catch (error) {
            setMessage(error instanceof Error ? error.message : `${label} failed.`);
        } finally {
            setBusy(false);
        }
    };

    const restore = (backup: Backup) => {
        const time = new Date(backup.createdAt).toLocaleString();
        if (!window.confirm(`Restore the files saved at ${time}? Files with the same names will be replaced.`)) return;
        void run('Restore', () => authenticatedFetch(`/api/backups/${id}/restore`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: backup.name }),
        }));
    };

    return (
        <section className="lab-backups" aria-label="Lab backups">
            <div className="backups-heading">
                <h2>Backups</h2>
                <span role="status">{message || 'Saves the files in the lab home folder (/tmp).'}</span>
                <button type="button" className="quiet-button" disabled={busy}
                    onClick={() => void run('Backup', () => authenticatedFetch(`/api/backups/${id}`, { method: 'POST' }))}>
                    {busy ? 'Working…' : 'Back up now'}
                </button>
            </div>

            {backups.length === 0 ? (
                <p className="backups-empty">No backups yet.</p>
            ) : (
                <ul className="backups-list">
                    {backups.map((backup) => (
                        <li key={backup.name}>
                            <span>{new Date(backup.createdAt).toLocaleString()}</span>
                            <span className="backup-size">{(backup.sizeBytes / 1024).toFixed(1)} KB</span>
                            <button type="button" className="quiet-button" disabled={busy} onClick={() => restore(backup)}>
                                Restore
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

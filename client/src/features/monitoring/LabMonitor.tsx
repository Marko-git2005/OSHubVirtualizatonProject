import { useEffect, useState } from 'react';
import './monitoring.css';
import { authenticatedFetch } from '../../auth/supabase.js';

type Sample = {
  type: 'sample';
  timestamp: number;
  cpuCores: number | null;
  memoryMiB: number | null;
  pids: number | null;
};
type Reading = Sample | { type: 'stopped' | 'missing' | 'error' };
type Limits = { cpuCores: number; memoryMiB: number; pids: number };
const historySize = 30;

function UsageChart({ label, unit, limit, values }: {
  label: string;
  unit: string;
  limit: number;
  values: (number | null)[];
}) {
  const latest = values.at(-1);
  const maximum = Math.max(limit, ...values.map((value) => value ?? 0));

  return (
    <div className="usage-chart">
      <h3>{label}</h3>
      <div className="usage-value">{latest == null ? '—' : `${latest.toFixed(2)} ${unit}`}</div>
      <div className="usage-history" aria-hidden="true">
        <div className="usage-limit-line" style={{ bottom: `${100 * limit / maximum}%` }} />
        {values.map((value, index) => (
          <span key={index} style={{ height: value ? Math.max(2, 100 * value / maximum) + '%' : 0 }} />
        ))}
      </div>
      <small>Configured limit {limit} {unit}</small>
    </div>
  );
}

export function LabMonitor({ id, running, limits }: {
  id: string;
  running: boolean;
  limits: Limits;
}) {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!running) return;
    let socket: WebSocket | undefined;
    let cancelled = false;
    const record = (sample: Sample) => setSamples((history) => [...history.slice(1 - historySize), sample]);
    void authenticatedFetch('/api/websocket-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ labId: id, scope: 'monitoring' }),
    }).then(async (response) => {
      if (!response.ok) throw new Error('Monitoring authorization failed.');
      const { ticket } = await response.json() as { ticket: string };
      if (cancelled) return;
      const url = new URL(`/api/monitoring/${id}`, window.location.href);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      url.searchParams.set('ticket', ticket);
      socket = new WebSocket(url);
      socket.onmessage = (event) => {
        const reading = JSON.parse(event.data) as Reading;
        if (reading.type === 'sample') {
          record(reading);
        } else {
          setSamples([]);
          setNotice({
            stopped: 'The lab stopped.',
            missing: 'The lab no longer exists.',
            error: 'Could not read Docker metrics.',
          }[reading.type]);
        }
      };
      socket.onclose = () => {
        setSamples([]);
        setNotice((current) => current || 'Monitoring disconnected.');
      };
    }).catch((error: Error) => {
      if (!cancelled) setNotice(error.message);
    });
    return () => {
      cancelled = true;
      if (socket) {
        socket.onmessage = null;
        socket.onclose = null;
        socket.close();
      }
    };
  }, [id, running, attempt]);

  const latest = samples.at(-1);
  return (
    <section className="lab-monitor" aria-label="Lab monitoring">
      <div className="monitor-heading">
        <h2>Lab monitoring</h2>
        <span role="status">{!running ? 'Start the lab to see usage.' : notice || (latest ? 'Live usage' : 'Waiting for metrics…')}</span>
        {running && notice && (
          <button type="button" className="quiet-button compact" onClick={() => {
            setNotice('');
            setAttempt((current) => current + 1);
          }}>Reconnect metrics</button>
        )}
      </div>
      <div className="monitor-grid">
        <UsageChart label="CPU" unit="cores" limit={limits.cpuCores} values={samples.map((sample) => sample.cpuCores)} />
        <UsageChart label="RAM" unit="MiB" limit={limits.memoryMiB} values={samples.map((sample) => sample.memoryMiB)} />
        <div className="usage-chart">
          <h3>Processes and threads</h3>
          <div className="usage-value">{latest?.pids ?? '—'}</div>
          <small>Configured limit {limits.pids}</small>
        </div>
      </div>
    </section>
  );
}

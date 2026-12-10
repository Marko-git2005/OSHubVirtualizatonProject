import { useEffect, useRef, useState } from 'react';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { highlightTerminalInput } from './terminalHighlight.js';

type Environment = {
  id: string;
  template: string;
  status: string;
  limits: { cpuCores: number; memoryMiB: number; pids: number };
};

type TemplateOption = { id: string; name: string };
type LifecycleAction = 'start' | 'stop' | 'restart' | 'delete';

type ClientMessage =
  | { type: 'input'; data: string }
  | { type: 'resize'; cols: number; rows: number };

type ServerMessage =
  | { type: 'ready' }
  | { type: 'output'; data: string }
  | { type: 'error'; code: string; message: string }
  | { type: 'exit'; code: number | null };

type TerminalTransport = {
  isOpen: boolean;
  onMessage: ((message: ServerMessage) => void) | null;
  onClose: (() => void) | null;
  onError: (() => void) | null;
  send: (message: ClientMessage) => void;
  close: () => void;
  simulateFailure?: () => void;
};

const templateNames: Record<string, string> = {
  ubuntu: 'Ubuntu 24.04',
  python: 'Python 3.13',
  nodejs: 'Node.js 24',
  debian: 'Debian 12',
  arch: 'Arch Linux',
};

const mockEnvironments: Environment[] = [
  { id: '00000000-0000-4000-8000-000000000001', template: 'ubuntu', status: 'running', limits: { cpuCores: 0.5, memoryMiB: 256, pids: 64 } },
  { id: '00000000-0000-4000-8000-000000000002', template: 'python', status: 'running', limits: { cpuCores: 0.5, memoryMiB: 256, pids: 64 } },
  { id: '00000000-0000-4000-8000-000000000003', template: 'nodejs', status: 'running', limits: { cpuCores: 0.5, memoryMiB: 256, pids: 64 } },
];

const mockTemplates: TemplateOption[] = Object.entries(templateNames).map(([id, name]) => ({ id, name }));

function createLiveTransport(environmentId: string): TerminalTransport {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(`${protocol}//${window.location.host}/api/terminal/${environmentId}`);
  const transport: TerminalTransport = {
    isOpen: false,
    onMessage: null,
    onClose: null,
    onError: null,
    send: (message) => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    close: () => socket.close(),
  };

  socket.addEventListener('message', (event) => {
    try {
      const message = JSON.parse(String(event.data)) as ServerMessage;
      if (message.type === 'ready') transport.isOpen = true;
      transport.onMessage?.(message);
    } catch {
      transport.onError?.();
    }
  });
  socket.addEventListener('close', () => {
    transport.isOpen = false;
    transport.onClose?.();
  });
  socket.addEventListener('error', () => transport.onError?.());

  return transport;
}

class MockTransport implements TerminalTransport {
  isOpen = false;
  onMessage: ((message: ServerMessage) => void) | null = null;
  onClose: (() => void) | null = null;
  onError: (() => void) | null = null;
  private line = '';
  private closed = false;
  private readonly prompt: string;

  constructor(template: string) {
    this.prompt = template === 'python' ? '>>> ' : template === 'nodejs' ? '> ' : '$ ';
    window.setTimeout(() => {
      if (this.closed) return;
      this.isOpen = true;
      this.onMessage?.({ type: 'ready' });
      this.output(this.prompt);
    }, 120);
  }

  send(message: ClientMessage) {
    if (!this.isOpen || message.type !== 'input') return;

    for (const character of message.data) {
      if (character === '\r') {
        this.output('\r\n');
        this.runLine();
        this.output(this.prompt);
      } else if (character === '\u007f') {
        if (this.line.length > 0) {
          this.line = this.line.slice(0, -1);
          this.output('\b \b');
        }
      } else if (character === '\u0003') {
        this.line = '';
        this.output('^C\r\n' + this.prompt);
      } else if (character >= ' ') {
        this.line += character;
        this.output(character);
      }
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.isOpen = false;
    this.onClose?.();
  }

  simulateFailure() {
    if (this.closed) return;
    this.closed = true;
    this.isOpen = false;
    this.onMessage?.({ type: 'error', code: 'MOCK_FAILURE', message: 'Simulated terminal failure.' });
    this.onClose?.();
  }

  private output(data: string) {
    this.onMessage?.({ type: 'output', data });
  }

  private runLine() {
    const line = this.line.trim();
    const quotedValue = line.match(/^[\w.]+\((['"])(.*?)\1\)$/)?.[2];

    if (this.prompt === '>>> ' && line.startsWith('print(')) {
      this.output(`${quotedValue ?? ''}\r\n`);
    } else if (this.prompt === '> ' && line.startsWith('console.log(')) {
      this.output(`${quotedValue ?? ''}\r\n`);
    } else if (this.prompt === '$ ' && line.startsWith('echo ')) {
      this.output(`${line.slice(5).replace(/^['"]|['"]$/g, '')}\r\n`);
    } else if (line === 'clear') {
      this.output('\u001b[2J\u001b[H');
    } else if (line.length > 0) {
      this.output(`mock: ${line}\r\n`);
    }

    this.line = '';
  }
}

function createMockTransport(template: string) {
  return new MockTransport(template);
}

function TerminalApp() {
  const terminalHost = useRef<HTMLDivElement>(null);
  const terminal = useRef<Terminal | null>(null);
  const fitAddon = useRef<FitAddon | null>(null);
  const transport = useRef<TerminalTransport | null>(null);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [templates, setTemplates] = useState<TemplateOption[]>(mockTemplates);
  const [selectedId, setSelectedId] = useState('');
  const [createTemplate, setCreateTemplate] = useState('ubuntu');
  const [connection, setConnection] = useState('disconnected');
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pendingAction, setPendingAction] = useState('');
  const [terminalSessionKey, setTerminalSessionKey] = useState(0);
  const mockMode = new URLSearchParams(window.location.search).get('mock') === '1';
  const selected = environments.find((environment) => environment.id === selectedId);
  const isRunning = selected?.status === 'running';

  useEffect(() => {
    if (mockMode) {
      setEnvironments((current) => current.length > 0 ? current : mockEnvironments);
      setTemplates(mockTemplates);
      setSelectedId((current) => current || mockEnvironments[0].id);
      setLoadError('');
      return;
    }

    let active = true;

    const refresh = async () => {
      try {
        const response = await fetch('/api/environments');
        if (!response.ok) throw new Error('The environment service is unavailable.');
        const records = (await response.json()) as Environment[];
        const templateResponse = await fetch('/api/environments/templates');
        if (!templateResponse.ok) throw new Error('The template catalog is unavailable.');
        const catalog = (await templateResponse.json()) as TemplateOption[];
        if (!active) return;
        setEnvironments(records);
        setTemplates(catalog);
        setLoadError('');
        setSelectedId((current) => current || records.find((item) => item.status === 'running')?.id || '');
      } catch {
        if (active) setLoadError('Start the OSHub server to load labs.');
      }
    };

    void refresh();
    const interval = window.setInterval(() => void refresh(), 5000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [mockMode]);

  useEffect(() => {
    const host = terminalHost.current;
    if (!host) return;

    const instance = new Terminal({
      allowProposedApi: true,
      cursorBlink: true,
      convertEol: false,
      disableStdin: true,
      fontFamily: '"IBM Plex Mono", "SFMono-Regular", Consolas, monospace',
      fontSize: 14,
      lineHeight: 1.35,
      scrollback: 3000,
      theme: {
        background: '#101513',
        foreground: '#e5eee9',
        cursor: '#d8ff72',
        cursorAccent: '#101513',
        selectionBackground: '#416e5f88',
        black: '#101513',
        red: '#ff806b',
        green: '#b5e48c',
        yellow: '#f5d477',
        blue: '#83b8e3',
        magenta: '#d7a4d8',
        cyan: '#76cfbd',
        white: '#e5eee9',
        brightBlack: '#718078',
        brightRed: '#ff9b88',
        brightGreen: '#d8ff72',
        brightYellow: '#ffe5a0',
        brightBlue: '#a5d3f7',
        brightMagenta: '#e6b9e8',
        brightCyan: '#9aebdb',
        brightWhite: '#ffffff',
      },
    });
    const fit = new FitAddon();
    instance.loadAddon(fit);
    instance.open(host);
    terminal.current = instance;
    fitAddon.current = fit;

    const fitTerminal = () => {
      fit.fit();
      if (transport.current?.isOpen) {
        transport.current.send({ type: 'resize', cols: instance.cols, rows: instance.rows });
      }
    };
    const observer = new ResizeObserver(fitTerminal);
    observer.observe(host);
    const inputSubscription = instance.onData((data) => {
      if (transport.current?.isOpen) transport.current.send({ type: 'input', data });
    });
    fitTerminal();

    return () => {
      observer.disconnect();
      inputSubscription.dispose();
      instance.dispose();
      terminal.current = null;
      fitAddon.current = null;
    };
  }, []);

  useEffect(() => {
    if (terminal.current && selected && connection === 'connected') {
      return highlightTerminalInput(terminal.current, selected.template);
    }
  }, [selected?.template, connection]);

  useEffect(() => {
    transport.current?.close();
    transport.current = null;
    terminal.current?.options && (terminal.current.options.disableStdin = true);
    terminal.current?.clear();
    terminal.current?.write('\u001b[3J\u001b[2J\u001b[H');

    if (!selected) {
      setConnection('disconnected');
      terminal.current?.writeln('Select a running lab to open its terminal.');
      return;
    }

    if (!isRunning) {
      setConnection('disconnected');
      terminal.current?.writeln('This lab is not running. Start it before opening a terminal.');
      return;
    }

    setConnection('connecting');
    const activeTerminal = terminal.current;
    const session = mockMode ? createMockTransport(selected.template) : createLiveTransport(selected.id);
    transport.current = session;

    session.onMessage = (message) => {
      if (message.type === 'ready') {
        setConnection('connected');
        if (activeTerminal) activeTerminal.options.disableStdin = false;
        fitAddon.current?.fit();
        session.send({ type: 'resize', cols: activeTerminal?.cols ?? 80, rows: activeTerminal?.rows ?? 24 });
      } else if (message.type === 'output') {
        activeTerminal?.write(message.data);
      } else if (message.type === 'error') {
        setConnection('error');
        if (activeTerminal) activeTerminal.options.disableStdin = true;
        activeTerminal?.writeln(`\r\n[${message.code}] ${message.message}`);
      } else if (message.type === 'exit') {
        setConnection('ended');
        if (activeTerminal) activeTerminal.options.disableStdin = true;
        activeTerminal?.writeln(`\r\n[process exited${message.code === null ? '' : ` with code ${message.code}`}].`);
      }
    };
    session.onClose = () => {
      if (transport.current !== session) return;
      setConnection((current) => current === 'error' || current === 'ended' ? current : 'disconnected');
      if (activeTerminal) activeTerminal.options.disableStdin = true;
    };
    session.onError = () => {
      setConnection('error');
      if (activeTerminal) activeTerminal.options.disableStdin = true;
      activeTerminal?.writeln('\r\n[connection error] Could not reach the terminal service.');
    };

    return () => {
      session.onMessage = null;
      session.onClose = null;
      session.onError = null;
      session.close();
      if (transport.current === session) transport.current = null;
    };
  }, [selectedId, selected?.status, selected?.template, mockMode, terminalSessionKey]);

  const refreshEnvironments = async () => {
    if (mockMode) return;

    try {
      const response = await fetch('/api/environments');
      if (!response.ok) throw new Error();
      const records = (await response.json()) as Environment[];
      setEnvironments(records);
      setLoadError('');
    } catch {
      setLoadError('Start the OSHub server to load labs.');
    }
  };

  const createLab = async () => {
    setPendingAction('create');
    setActionError('');
    try {
      let environment: Environment;
      if (mockMode) {
        environment = {
          id: crypto.randomUUID(),
          template: createTemplate,
          status: 'created',
          limits: { cpuCores: 0.5, memoryMiB: 256, pids: 64 },
        };
      } else {
        const response = await fetch('/api/environments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ template: createTemplate }),
        });
        if (!response.ok) {
          const result = await response.json().catch(() => undefined);
          throw new Error(result?.error ?? 'Could not create the lab.');
        }
        environment = (await response.json()) as Environment;
      }

      setEnvironments((current) => [environment, ...current]);
      setSelectedId(environment.id);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not create the lab.');
    } finally {
      setPendingAction('');
    }
  };

  const runLifecycleAction = async (action: LifecycleAction) => {
    if (!selected) return;
    if (action === 'delete' && !window.confirm(`Delete ${templateNames[selected.template] ?? selected.template} lab ${selected.id.slice(0, 8)}?`)) return;

    setPendingAction(action);
    setActionError('');
    try {
      if (mockMode) {
        if (action === 'delete') {
          setEnvironments((current) => current.filter((environment) => environment.id !== selected.id));
          setSelectedId('');
        } else {
          const status = action === 'start' || action === 'restart' ? 'running' : 'exited';
          setEnvironments((current) => current.map((environment) => (
            environment.id === selected.id ? { ...environment, status } : environment
          )));
        }
        return;
      }

      const response = await fetch(`/api/environments/${selected.id}${action === 'delete' ? '' : `/${action}`}`, {
        method: action === 'delete' ? 'DELETE' : 'POST',
      });
      if (!response.ok) {
        const result = await response.json().catch(() => undefined);
        throw new Error(result?.error ?? `Could not ${action} the lab.`);
      }

      if (action === 'delete') setSelectedId('');
      await refreshEnvironments();
      if (action === 'restart') setTerminalSessionKey((current) => current + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : `Could not ${action} the lab.`);
    } finally {
      setPendingAction('');
    }
  };

  const disconnect = () => {
    transport.current?.close();
    transport.current = null;
    setConnection('disconnected');
    if (terminal.current) terminal.current.options.disableStdin = true;
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="OSHub home">
          <span className="brand-mark" aria-hidden="true">O</span>
          <span>OSHub</span>
        </a>
        <div className="topbar-divider" />
        <span className="product-label">VIRTUAL LABS <span>/</span> TERMINAL</span>
        <div className="topbar-right">
          <span className="local-indicator"><span />LOCAL SESSION</span>
          {mockMode && <span className="mode-badge">MOCK MODE</span>}
        </div>
      </header>

      <section className="workspace">
        <div className="workspace-heading">
          <div>
            <p className="eyebrow">INTERACTIVE ENVIRONMENT</p>
            <h1>Terminal</h1>
          </div>
          <a className="tester-link" href="/api/environments/test" target="_blank" rel="noreferrer">
            Environment tester <span aria-hidden="true">↗</span>
          </a>
        </div>

        <div className="lab-toolbar">
          <label className="lab-picker">
            <span className="picker-label">LAB ENVIRONMENT</span>
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} aria-label="Lab environment">
              <option value="">Select a lab</option>
              {environments.map((environment) => (
                <option key={environment.id} value={environment.id}>
                  {(templateNames[environment.template] ?? environment.template)} · {environment.id.slice(0, 8)} · {environment.status}
                </option>
              ))}
            </select>
          </label>
          <div className="lab-meta">
            <span className={`status-dot ${isRunning ? 'is-running' : ''}`} />
            <span>{selected ? selected.status.toUpperCase() : 'NO LAB SELECTED'}</span>
            {selected && <span className="lab-id">{selected.id}</span>}
          </div>
          <button className="quiet-button" type="button" onClick={() => void refreshEnvironments()}>
            Reload labs
          </button>
        </div>

        <div className="environment-controls">
          <label className="template-picker">
            <span className="picker-label">NEW LAB TEMPLATE</span>
            <select value={createTemplate} onChange={(event) => setCreateTemplate(event.target.value)} aria-label="New lab template">
              {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
            </select>
          </label>
          <button className="primary-button" type="button" disabled={pendingAction !== ''} onClick={() => void createLab()}>
            {pendingAction === 'create' ? 'Creating…' : 'Create lab'}
          </button>
          <div className="lifecycle-actions" aria-label="Selected lab actions">
            <button type="button" disabled={!selected || !['created', 'exited'].includes(selected.status) || pendingAction !== ''} onClick={() => void runLifecycleAction('start')}>Start</button>
            <button type="button" disabled={!selected || selected.status !== 'running' || pendingAction !== ''} onClick={() => void runLifecycleAction('stop')}>Stop</button>
            <button type="button" disabled={!selected || selected.status !== 'running' || pendingAction !== ''} onClick={() => void runLifecycleAction('restart')}>Restart</button>
            <button type="button" disabled={!selected || selected.status === 'running' || pendingAction !== ''} onClick={() => void runLifecycleAction('delete')}>Delete</button>
          </div>
        </div>

        {loadError && <p className="notice" role="status">{loadError}</p>}
        {actionError && <p className="notice notice-error" role="alert">{actionError}</p>}
        {!loadError && environments.length === 0 && (
          <p className="notice">No labs yet. Choose a template above to create one.</p>
        )}

        <section className="terminal-frame" aria-label="Interactive terminal">
          <div className="terminal-bar">
            <div className="terminal-title">
              <span className="terminal-glyph" aria-hidden="true">&gt;_</span>
              <span>{selected ? templateNames[selected.template] ?? selected.template : 'No environment'}</span>
            </div>
            <div className="terminal-controls">
              <span className={`connection-state state-${connection}`}><i />{connection.toUpperCase()}</span>
              {mockMode && <button className="quiet-button compact" type="button" onClick={() => transport.current?.simulateFailure?.()}>Simulate error</button>}
              {selected && isRunning && connection !== 'connected' && connection !== 'connecting' && (
                <button className="quiet-button compact" type="button" onClick={() => setTerminalSessionKey((current) => current + 1)}>Reconnect</button>
              )}
              {connection === 'connected' && <button className="quiet-button compact" type="button" onClick={disconnect}>Disconnect</button>}
            </div>
          </div>
          <div className="terminal-screen" ref={terminalHost} />
          <div className="terminal-footer">
            <span>{selected ? `ID ${selected.id.slice(0, 8)}` : 'OSHub terminal'}</span>
            <span>{selected ? `${selected.limits.cpuCores} CPU · ${selected.limits.memoryMiB} MiB RAM` : 'Waiting for a lab'}</span>
          </div>
        </section>

        {mockMode && (
          <div className="mock-tools" aria-label="Mock terminal controls">
            <span>MOCK TRANSPORT</span>
            <span>Try Python <code>print("Hello, world!")</code> or Node.js <code>console.log("Hello World")</code></span>
            <button type="button" className="quiet-button compact" onClick={disconnect}>Simulate disconnect</button>
          </div>
        )}
      </section>

      <footer className="page-footer">
        <span>OSHub <span className="footer-separator">/</span> LOCAL DEVELOPMENT</span>
        <span>Docker stays server-side</span>
      </footer>
    </main>
  );
}

export default TerminalApp;

import type { IncomingMessage, Server } from 'node:http';
import { findEnvironmentContainer } from '../environments/docker.js';
import { findTemplate } from '../../templates/catalog.js';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import {
  createTerminalActivityReporter,
  type TerminalActivityReporter,
  type TerminalActivityReporterOptions,
} from './activity.js';

const templateLabel = 'oshub.template';
const environmentPath = /^\/api\/terminal\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i;
const launchCommands = {
  ubuntu: ['bash'],
  debian: ['bash'],
  arch: ['bash'],
  python: ['python3'],
  nodejs: ['node'],
} as const;
const localHosts = new Set(['127.0.0.1', 'localhost', '::1']);
const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

type TerminalMessage =
  | { type: 'input'; data: string }
  | { type: 'resize'; cols: number; rows: number };

function isLocalUrl(value: string | undefined) {
  if (!value) return false;

  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && localHosts.has(url.hostname);
  } catch {
    return false;
  }
}

function rejectUpgrade(socket: NodeJS.Socket, status: number, message: string) {
  const body = `${message}\n`;
  socket.end(
    `HTTP/1.1 ${status} ${status === 404 ? 'Not Found' : status === 409 ? 'Conflict' : 'Service Unavailable'}\r\n` +
      'Connection: close\r\n' +
      'Content-Type: text/plain; charset=utf-8\r\n' +
      `Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`,
  );
}

function sendMessage(socket: WebSocket, message: object) {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
}

function parseMessage(data: Buffer) {
  try {
    const value: unknown = JSON.parse(data.toString('utf8'));
    if (!value || typeof value !== 'object' || !('type' in value)) return undefined;
    return value as TerminalMessage;
  } catch {
    return undefined;
  }
}

function rawDataToBuffer(data: RawData) {
  if (Array.isArray(data)) return Buffer.concat(data);
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  return data;
}

async function startSession(
  client: WebSocket,
  environmentId: string,
  activityReporter: TerminalActivityReporter,
) {
  let execStream: NodeJS.ReadWriteStream | undefined;
  let sessionClosed = false;
  client.on('close', () => {
    sessionClosed = true;
    execStream?.end();
  });

  const fail = (code: string, message: string, closeCode: number) => {
    sendMessage(client, { type: 'error', code, message });
    client.close(closeCode, message);
  };

  try {
    const container = await findEnvironmentContainer(environmentId);
    if (!container) {
      fail('ENVIRONMENT_NOT_FOUND', 'Environment not found.', 4404);
      return;
    }

    const inspection = await container.inspect();
    if (!inspection.State.Running) {
      fail('ENVIRONMENT_NOT_RUNNING', 'Start the environment before opening its terminal.', 4409);
      return;
    }

    const template = findTemplate(inspection.Config.Labels?.[templateLabel]);
    if (!template) {
      fail('TEMPLATE_NOT_APPROVED', 'Environment template is not approved.', 4409);
      return;
    }

    const terminalExec = await container.exec({
      Cmd: [...launchCommands[template.id]],
      AttachStdin: true,
      AttachStdout: true,
      AttachStderr: true,
      Tty: true,
      User: '1000:1000',
      WorkingDir: '/tmp',
      Env: ['HOME=/tmp'],
    });
    execStream = await terminalExec.start({ hijack: true, stdin: true, Tty: true });
    if (sessionClosed || client.readyState !== client.OPEN) {
      execStream.end();
      return;
    }

    const stream = execStream;
    sendMessage(client, { type: 'ready' });
    activityReporter.sessionOpened(environmentId);

    stream.on('data', (chunk: Buffer) => {
      sendMessage(client, { type: 'output', data: chunk.toString('utf8') });
    });
    stream.on('end', async () => {
      const containerState = await container.inspect().catch(() => undefined);
      if (!containerState?.State.Running) {
        fail('ENVIRONMENT_NOT_RUNNING', 'The lab stopped. Start it again to reconnect.', 4409);
        return;
      }

      const result = await terminalExec.inspect().catch(() => undefined);
      sendMessage(client, { type: 'exit', code: result?.ExitCode ?? null });
      client.close(1000, 'Terminal process exited.');
    });
    stream.on('error', () => {
      sendMessage(client, { type: 'error', code: 'STREAM_FAILED', message: 'Terminal stream failed.' });
      client.close(1011, 'Terminal stream failed.');
    });

    client.on('message', (rawData, isBinary) => {
      if (isBinary) {
        fail('INVALID_MESSAGE', 'Expected a JSON text message.', 1008);
        return;
      }

      const message = parseMessage(rawDataToBuffer(rawData));
      if (!message) {
        fail('INVALID_MESSAGE', 'Invalid terminal message.', 1008);
        return;
      }

      if (message.type === 'input' && typeof message.data === 'string' && message.data.length <= 8192) {
        if (message.data.length > 0) {
          stream.write(message.data);
          activityReporter.terminalInput(environmentId, message.data);
        }
        return;
      }

      if (message.type === 'resize' && Number.isInteger(message.cols) && Number.isInteger(message.rows)
        && message.cols >= 1 && message.cols <= 300 && message.rows >= 1 && message.rows <= 120) {
        void terminalExec.resize({ w: message.cols, h: message.rows }).catch(() => {
          sendMessage(client, { type: 'error', code: 'RESIZE_FAILED', message: 'Could not resize the terminal.' });
        });
        return;
      }

      fail('INVALID_MESSAGE', 'Invalid terminal message.', 1008);
    });
  } catch (error) {
    execStream?.end();
    console.error('Terminal session failed:', error instanceof Error ? error.message : error);
    fail('SESSION_FAILED', 'Could not open terminal session.', 1011);
  }
}

export function attachTerminalWebSocket(
  server: Server,
  options: TerminalActivityReporterOptions = {},
) {
  const activityReporter = createTerminalActivityReporter(options);

  server.on('upgrade', (request: IncomingMessage, socket, head) => {
    const requestUrl = new URL(request.url ?? '/', 'http://127.0.0.1');
    const match = environmentPath.exec(requestUrl.pathname);

    if (!match) {
      rejectUpgrade(socket, 404, 'Terminal endpoint not found.');
      return;
    }

    const requestHost = request.headers.host;
    const origin = request.headers.origin;
    if (!isLocalUrl(origin) || !isLocalUrl(requestHost ? `http://${requestHost}` : undefined)) {
      rejectUpgrade(socket, 404, 'Terminal endpoint not found.');
      return;
    }

    webSocketServer.handleUpgrade(request, socket, head, (client) => {
      void startSession(client, match[1], activityReporter);
    });
  });
}
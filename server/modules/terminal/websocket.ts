import { findEnvironmentContainer } from '../environments/docker.js';
import { findTemplate } from '../../templates/catalog.js';
import { type RawData, type WebSocket } from 'ws';
import {
  createTerminalActivityReporter,
  type TerminalActivityReporter,
  type TerminalActivityReporterOptions,
} from './activity.js';

const templateLabel = 'oshub.template';
const launchCommands = {
  ubuntu: ['bash'],
  debian: ['bash'],
  arch: ['bash'],
  python: ['python3'],
  nodejs: ['node'],
  java: ['jshell', '--execution', 'local'],
} as const;

type TerminalMessage =
  | { type: 'input'; data: string }
  | { type: 'resize'; cols: number; rows: number };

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

export function createTerminalSessionHandler(options: TerminalActivityReporterOptions = {}) {
  const activityReporter = createTerminalActivityReporter(options);
  return (client: WebSocket, id: string) => startSession(client, id, activityReporter);
}

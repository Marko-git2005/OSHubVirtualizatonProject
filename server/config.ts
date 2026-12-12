import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

export function loadConfig() {
  if (existsSync('.env')) {
    loadEnvFile('.env');
  }

  const rawPort = process.env.OSHUB_SERVER_PORT ?? '3001';
  const port = Number(rawPort);

  if (!/^\d+$/.test(rawPort) || port < 1 || port > 65535) {
    throw new Error('OSHUB_SERVER_PORT must be a whole number from 1 to 65535.');
  }

  const host = process.env.OSHUB_SERVER_HOST ?? '127.0.0.1';
  if (!['127.0.0.1', '0.0.0.0'].includes(host)) {
    throw new Error('OSHUB_SERVER_HOST must be 127.0.0.1 or 0.0.0.0.');
  }

  const rawIdleMinutes = process.env.OSHUB_INACTIVITY_TIMEOUT_MINUTES ?? '30';
  const idleMinutes = Number(rawIdleMinutes);

  if (!/^\d+$/.test(rawIdleMinutes) || idleMinutes < 1 || idleMinutes > 1440) {
    throw new Error('OSHUB_INACTIVITY_TIMEOUT_MINUTES must be a whole number from 1 to 1440.');
  }

  return { host, port, idleTimeoutMs: idleMinutes * 60 * 1000 };
}

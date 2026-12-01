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

  return { host: '127.0.0.1', port };
}

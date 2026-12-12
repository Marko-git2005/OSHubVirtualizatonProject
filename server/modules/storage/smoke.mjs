import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { WebSocket } from 'ws';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:3001');
assert(
  origin.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(origin.hostname),
  'Run this smoke test against a local OSHub server.',
);
const json = { 'Content-Type': 'application/json' };
const backupNames = [];
let lab;

async function api(path, status, options) {
  const response = await fetch(new URL(path, origin), {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(45_000),
  });
  const body = await response.text();
  assert.equal(response.status, status, `${options?.method ?? 'GET'} ${path}: ${body}`);
  return body ? JSON.parse(body) : undefined;
}

async function runInTerminal(id, command, expected) {
  const endpoint = new URL(`/api/terminal/${id}`, origin);
  endpoint.protocol = 'ws:';
  const socket = new WebSocket(endpoint, { origin: origin.origin, handshakeTimeout: 5000 });
  let output = '';

  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for "${expected}". Output: ${output}`)), 15_000);
      socket.on('error', reject);
      socket.on('message', (data) => {
        const message = JSON.parse(data.toString());
        if (message.type === 'ready') socket.send(JSON.stringify({ type: 'input', data: `${command}\n` }));
        if (message.type === 'output') output += message.data;
        if (message.type === 'error') reject(new Error(message.message));
        if (output.includes(expected)) {
          clearTimeout(timer);
          resolve();
        }
      });
    });
  } finally {
    socket.close();
  }
}

try {
  lab = await api('/api/environments', 201, { method: 'POST', headers: json, body: JSON.stringify({ template: 'ubuntu' }) });
  const id = lab.id;
  await api(`/api/environments/${id}/start`, 204, { method: 'POST' });

  await runInTerminal(id, 'echo "version 1" > notes.txt && echo saved-$((40+2))', 'saved-42');

  const backup = await api(`/api/backups/${id}`, 201, { method: 'POST' });
  backupNames.push(backup.name);
  assert(backup.name.startsWith(id) && backup.sizeBytes > 0, JSON.stringify(backup));
  assert.equal((await api(`/api/backups/${id}`, 200))[0].name, backup.name);

  await runInTerminal(id, 'echo broken > notes.txt && echo changed-$((40+2))', 'changed-42');

  const restore = (name, status) => api(`/api/backups/${id}/restore`, status, { method: 'POST', headers: json, body: JSON.stringify({ name }) });
  await restore('../package.json', 404);
  await restore(backup.name.replace(id, randomUUID()), 404);

  await restore(backup.name, 204);
  await runInTerminal(id, 'cat notes.txt', 'version 1');

  await api(`/api/environments/${id}/stop`, 204, { method: 'POST' });
  await api(`/api/environments/${id}`, 204, { method: 'DELETE' });
  lab = undefined;
  await api(`/api/backups/${id}`, 404);

  console.log('Passed: write, backup, list, unsafe names rejected, restore, and deleted lab.');
} catch (error) {
  process.exitCode = 1;
  console.error('Backup smoke test failed:', error);
} finally {
  if (lab) {
    await api(`/api/environments/${lab.id}/stop`, 204, { method: 'POST' }).catch(() => {});
    await api(`/api/environments/${lab.id}`, 204, { method: 'DELETE' }).catch(() => {});
  }
  for (const name of backupNames) await rm(join('backups', name), { force: true });
}

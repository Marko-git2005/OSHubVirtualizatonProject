import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { WebSocket } from 'ws';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:3001');
assert(origin.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(origin.hostname));
let lab;

async function api(path, status, options) {
  const response = await fetch(new URL(path, origin), {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(45_000),
  });
  const body = await response.text();
  assert.equal(response.status, status, body);
  return body ? JSON.parse(body) : undefined;
}

async function withSocket(route, id, check) {
  const endpoint = new URL(`/api/${route}/${id}`, origin);
  endpoint.protocol = 'ws:';
  const socket = new WebSocket(endpoint, { origin: origin.origin, handshakeTimeout: 5000 });
  const frames = [];
  let failure;
  socket.on('message', (data) => frames.push(JSON.parse(data.toString())));
  socket.on('error', (error) => { failure = error; });

  const next = async () => {
    const deadline = Date.now() + 12000;
    while (frames.length === 0) {
      if (failure) throw failure;
      assert(socket.readyState !== WebSocket.CLOSED, 'Socket closed before the expected frame.');
      assert(Date.now() < deadline, 'Timed out waiting for a WebSocket frame.');
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return frames.shift();
  };
  try {
    await check(next);
  } finally {
    socket.close();
  }
}

try {
  lab = await api('/api/environments', 201, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ template: 'ubuntu' }),
  });
  const path = `/api/environments/${lab.id}`;
  assert.deepEqual(lab.limits, { cpuCores: 0.5, memoryMiB: 256, pids: 64 });
  await withSocket('monitoring', lab.id, async (next) => assert.equal((await next()).type, 'stopped'));
  await api(`${path}/start`, 204, { method: 'POST' });
  await withSocket('monitoring', lab.id, async (next) => {
    const sample = await next();
    assert.equal(sample.type, 'sample');
    for (const value of [sample.timestamp, sample.cpuCores, sample.memoryMiB, sample.pids]) {
      assert(Number.isFinite(value) && value >= 0, JSON.stringify(sample));
    }
    assert((await next()).timestamp > sample.timestamp);
    await withSocket('terminal', lab.id, async (terminalNext) => assert.equal((await terminalNext()).type, 'ready'));
    await api(`${path}/stop`, 204, { method: 'POST' });
    let reading;
    do {
      reading = await next();
    } while (reading.type === 'sample');
    assert.equal(reading.type, 'stopped');
  });
  await api(`${path}/start`, 204, { method: 'POST' });
  await withSocket('monitoring', lab.id, async (next) => assert.equal((await next()).type, 'sample'));
  await api(`${path}/stop`, 204, { method: 'POST' });
  await api(path, 204, { method: 'DELETE' });
  const deletedId = lab.id;
  lab = undefined;
  for (const id of [deletedId, randomUUID()]) {
    await withSocket('monitoring', id, async (next) => assert.equal((await next()).type, 'missing'));
  }
  console.log('Passed: fixed limits, live samples, concurrent terminal, stop, start again, and missing lab.');
} finally {
  if (lab) {
    const path = `/api/environments/${lab.id}`;
    await api(`${path}/stop`, 204, { method: 'POST' }).catch(() => {});
    await api(path, 204, { method: 'DELETE' });
  }
}

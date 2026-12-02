import assert from 'node:assert/strict';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:3001');
assert(
  origin.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(origin.hostname),
  'Run this smoke test against a local OSHub server.',
);
const environments = '/api/environments';
const template = process.argv[3] ?? 'ubuntu';
let id;

async function request(path, status, options) {
  const response = await fetch(new URL(path, origin), {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(45_000),
  });
  const body = await response.text();
  assert.equal(response.status, status, `${options?.method ?? 'GET'} ${path}: ${body}`);
  return body ? JSON.parse(body) : undefined;
}

async function listedLab() {
  const labs = await request(environments, 200);
  return labs.find((lab) => lab.id === id);
}

try {
  const health = await request('/api/health', 200);
  assert.deepEqual(health, { status: 'ok', service: 'oshub' });

  const created = await request(environments, 201, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ template }),
  });
  assert.match(created.id, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/);
  id = created.id;
  const path = `${environments}/${id}`;
  assert.equal(created.template, template);
  assert.equal((await listedLab())?.status, 'created');

  await request(`${path}/start`, 204, { method: 'POST' });
  assert.equal((await listedLab())?.status, 'running');
  await request(`${path}/restart`, 204, { method: 'POST' });
  assert.equal((await listedLab())?.status, 'running');
  await request(`${path}/stop`, 204, { method: 'POST' });
  assert.equal((await listedLab())?.status, 'exited');
  await request(path, 204, { method: 'DELETE' });
  assert.equal(await listedLab(), undefined);
  id = undefined;

  console.log(`Passed for ${template}: health, create, list, start, restart, stop, and delete.`);
} catch (error) {
  process.exitCode = 1;
  console.error('Lifecycle smoke test failed:', error);
} finally {
  if (id) {
    const path = `${environments}/${id}`;
    try {
      // Attempt deletion even when stop fails, such as when the lab is already gone.
      await request(`${path}/stop`, 204, { method: 'POST' }).catch(() => {});
      if (await listedLab()) await request(path, 204, { method: 'DELETE' });
    } catch (error) {
      console.error(`Could not confirm cleanup for lab ${id}:`, error.message);
    }
  }
}

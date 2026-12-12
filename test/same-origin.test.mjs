import assert from 'node:assert/strict';
import test from 'node:test';
import { hasSameOrigin } from '../server/same-origin.ts';

function request(origin, host = 'oshub.villadiva.mk') {
  return { get: (name) => name === 'origin' ? origin : name === 'host' ? host : undefined };
}

test('accepts HTTPS and development origins on the request host', () => {
  assert.equal(hasSameOrigin(request('https://oshub.villadiva.mk')), true);
  assert.equal(hasSameOrigin(request('http://127.0.0.1:5173', '127.0.0.1:5173')), true);
  assert.equal(hasSameOrigin(request(undefined)), true);
});

test('rejects foreign, deceptive, and malformed origins', () => {
  assert.equal(hasSameOrigin(request('https://evil.example')), false);
  assert.equal(hasSameOrigin(request('https://oshub.villadiva.mk.evil.example')), false);
  assert.equal(hasSameOrigin(request('not a URL')), false);
});

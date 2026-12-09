import assert from 'node:assert/strict';
import test from 'node:test';
import { createTerminalActivityReporter } from '../server/modules/terminal/activity.ts';

test('session openings emit immediately and empty input is ignored', () => {
  let timestamp = 1000;
  const events = [];
  const reporter = createTerminalActivityReporter({
    now: () => timestamp,
    onTerminalActivity: (event) => events.push(event),
  });

  reporter.sessionOpened('lab-a');
  reporter.terminalInput('lab-a', '');
  reporter.terminalInput('lab-a', 'echo hi');
  timestamp += 100;
  reporter.sessionOpened('lab-a');

  assert.deepEqual(events, [
    { labId: 'lab-a', timestamp: 1000, reason: 'session_opened' },
    { labId: 'lab-a', timestamp: 1000, reason: 'terminal_input' },
    { labId: 'lab-a', timestamp: 1100, reason: 'session_opened' },
  ]);
});

test('input activity is throttled per lab using the injected clock', () => {
  let timestamp = 5000;
  const events = [];
  const reporter = createTerminalActivityReporter({
    now: () => timestamp,
    inputThrottleMs: 12_000,
    onTerminalActivity: (event) => events.push(event),
  });

  reporter.terminalInput('lab-a', 'first');
  timestamp += 11_999;
  reporter.terminalInput('lab-a', 'too soon');
  reporter.terminalInput('lab-b', 'independent lab');
  timestamp += 1;
  reporter.terminalInput('lab-a', 'at throttle boundary');

  assert.deepEqual(events, [
    { labId: 'lab-a', timestamp: 5000, reason: 'terminal_input' },
    { labId: 'lab-b', timestamp: 16999, reason: 'terminal_input' },
    { labId: 'lab-a', timestamp: 17000, reason: 'terminal_input' },
  ]);
});
import assert from 'node:assert/strict';
import test from 'node:test';
import { createIdleTracker } from '../server/modules/automation/idle.ts';


const minute = 60_000;

test('a running lab with no activity becomes idle after the timeout', () => {

  const tracker = createIdleTracker(30 * minute);

  assert.deepEqual(tracker.findIdleLabs(['lab-a'], 0), []);
  assert.deepEqual(tracker.findIdleLabs(['lab-a'], 29 * minute), []);
  assert.deepEqual(tracker.findIdleLabs(['lab-a'], 30 * minute), ['lab-a']);

});

test('terminal activity keeps a lab running', () => {

  const tracker = createIdleTracker(30 * minute);

  tracker.findIdleLabs(['lab-a', 'lab-b'], 0);
  tracker.recordActivity('lab-a', 20 * minute);

  assert.deepEqual(tracker.findIdleLabs(['lab-a', 'lab-b'], 30 * minute), ['lab-b']);
  assert.deepEqual(tracker.findIdleLabs(['lab-a', 'lab-b'], 50 * minute), ['lab-a', 'lab-b']);

});

test('an older event does not replace a newer one', () => {

  const tracker = createIdleTracker(30 * minute);

  tracker.recordActivity('lab-a', 10 * minute);
  tracker.recordActivity('lab-a', 5 * minute);

  assert.deepEqual(tracker.findIdleLabs(['lab-a'], 39 * minute), []);
  assert.deepEqual(tracker.findIdleLabs(['lab-a'], 40 * minute), ['lab-a']);
  
});

test('a stopped lab is forgotten and gets a fresh timer when it runs again', () => {

  const tracker = createIdleTracker(30 * minute);

  tracker.findIdleLabs(['lab-a'], 0);
  tracker.findIdleLabs([], 10 * minute);

  assert.deepEqual(tracker.findIdleLabs(['lab-a'], 35 * minute), []);
  assert.deepEqual(tracker.findIdleLabs(['lab-a'], 65 * minute), ['lab-a']);

});
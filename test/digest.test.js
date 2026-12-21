import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestWindow } from '../server/lib/digest.js';

test('digest window uses India midnight boundaries regardless of server timezone', () => {
  const now = new Date('2026-12-22T09:00:00+05:30');
  const window = digestWindow(now);

  assert.equal(window.ymd, '2026-12-21');
  assert.equal(window.start.toISOString(), '2026-12-20T18:30:00.000Z');
  assert.equal(window.end.toISOString(), '2026-12-21T18:29:59.999Z');
});

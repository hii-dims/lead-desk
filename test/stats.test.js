import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test("today's lead count comes from persisted database records", async () => {
  const clock = () => new Date('2026-12-22T04:00:00.000Z');
  const t = await startTestServer({ clock });

  try {
    t.db.prepare(`
      INSERT INTO leads (name, email, message, team, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      'Existing Lead',
      'existing@mail.example',
      'Previously submitted enquiry',
      'sales',
      '2026-12-21T19:00:00.000Z'
    );

    const res = await t.request('/api/stats');

    assert.equal(res.status, 200);
    assert.equal(res.body.leadsToday, 1);
  } finally {
    await t.close();
  }
});

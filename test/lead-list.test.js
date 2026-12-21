import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('leads list returns owner names and notes counts correctly', async () => {
  const t = await startTestServer();

  try {
    addUser(t.db, {
      id: 1,
      role: 'admin',
      team: 'sales',
    });

    const lead = t.db.prepare(`
      INSERT INTO leads (name, email, message, team, owner_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      'Test Lead',
      'lead@test.example',
      'Test enquiry',
      'sales',
      1,
    );

    t.db.prepare(`
      INSERT INTO notes (lead_id, author_id, body, content)
      VALUES (?, ?, ?, ?)
    `).run(Number(lead.lastInsertRowid), 1, 'First note', 'First note');

    t.db.prepare(`
      INSERT INTO notes (lead_id, author_id, body, content)
      VALUES (?, ?, ?, ?)
    `).run(Number(lead.lastInsertRowid), 1, 'Second note', 'Second note');

    const res = await t.request('/api/leads', { userId: 1 });

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].name, 'Test Lead');
    assert.equal(res.body[0].owner_name, 'User 1');
    assert.equal(res.body[0].notes_count, 2);

    const indexes = t.db.prepare(`
      SELECT name FROM sqlite_master
      WHERE type = 'index'
    `).all().map((row) => row.name);

    assert.ok(indexes.includes('idx_leads_created_at'));
    assert.ok(indexes.includes('idx_leads_team_created_at'));
    assert.ok(indexes.includes('idx_notes_lead_id'));
  } finally {
    await t.close();
  }
});

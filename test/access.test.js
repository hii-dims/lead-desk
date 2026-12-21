import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

function createLead(db, team) {
  return Number(db.prepare(`
    INSERT INTO leads (name, email, message, team)
    VALUES (?, ?, ?, ?)
  `).run(
    `${team} Lead`,
    `${team}@test.example`,
    `${team} enquiry`,
    team,
  ).lastInsertRowid);
}

test('sales manager sees only sales leads', async () => {
  const t = await startTestServer();

  try {
    addUser(t.db, { id: 1, role: 'manager', team: 'sales' });

    createLead(t.db, 'sales');
    createLead(t.db, 'accounts');

    const res = await t.request('/api/leads', { userId: 1 });

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].name, 'sales Lead');
    assert.equal(res.body[0].team, 'sales');
  } finally {
    await t.close();
  }
});

test('admin can still see leads from both teams', async () => {
  const t = await startTestServer();

  try {
    addUser(t.db, { id: 1, role: 'admin', team: 'sales' });

    createLead(t.db, 'sales');
    createLead(t.db, 'accounts');

    const res = await t.request('/api/leads', { userId: 1 });

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
  } finally {
    await t.close();
  }
});

test('sales manager cannot view an accounts lead directly', async () => {
  const t = await startTestServer();

  try {
    addUser(t.db, { id: 1, role: 'manager', team: 'sales' });
    const accountsLeadId = createLead(t.db, 'accounts');

    const res = await t.request(`/api/leads/${accountsLeadId}`, {
      userId: 1,
    });

    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'Lead not found');
  } finally {
    await t.close();
  }
});

test('sales manager cannot add a note to an accounts lead', async () => {
  const t = await startTestServer();

  try {
    addUser(t.db, { id: 1, role: 'manager', team: 'sales' });
    const accountsLeadId = createLead(t.db, 'accounts');

    const res = await t.request(`/api/leads/${accountsLeadId}/notes`, {
      method: 'POST',
      userId: 1,
      body: { text: 'Unauthorized note' },
    });

    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'Lead not found');

    const notes = t.db.prepare(
      'SELECT * FROM notes WHERE lead_id = ?'
    ).all(accountsLeadId);

    assert.equal(notes.length, 0);
  } finally {
    await t.close();
  }
});

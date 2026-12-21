import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

const enquiry = {
  name: 'Test Customer',
  email: 'customer@example.com',
  phone: '1234567890',
  message: 'I would like to know more.',
  team: 'sales',
  submission_id: 'test-submission-001',
};

test('repeated submission creates only one lead and one thank-you message', async () => {
  const t = await startTestServer();

  try {
    const first = await t.request('/api/leads', {
      method: 'POST',
      body: enquiry,
    });

    const second = await t.request('/api/leads', {
      method: 'POST',
      body: enquiry,
    });

    assert.equal(first.status, 201);
    assert.equal(second.status, 200);
    assert.equal(second.body.duplicate, true);
    assert.equal(second.body.id, first.body.id);

    const leads = t.db.prepare(`
      SELECT * FROM leads WHERE submission_id = ?
    `).all(enquiry.submission_id);

    const messages = t.db.prepare(`
      SELECT * FROM outbox WHERE to_addr = ?
    `).all(enquiry.email);

    assert.equal(leads.length, 1);
    assert.equal(messages.length, 1);
  } finally {
    await t.close();
  }
});

test('simultaneous requests with the same submission ID create one lead and message', async () => {
  const t = await startTestServer();

  try {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        t.request('/api/leads', {
          method: 'POST',
          body: enquiry,
        })
      )
    );

    const ids = responses.map((response) => response.body.id);

    assert.ok(responses.every((response) =>
      response.status === 201 || response.status === 200
    ));

    assert.equal(new Set(ids).size, 1);

    const leads = t.db.prepare(`
      SELECT * FROM leads WHERE submission_id = ?
    `).all(enquiry.submission_id);

    const messages = t.db.prepare(`
      SELECT * FROM outbox WHERE to_addr = ?
    `).all(enquiry.email);

    assert.equal(leads.length, 1);
    assert.equal(messages.length, 1);
  } finally {
    await t.close();
  }
});

test('enquiries without a submission ID remain supported', async () => {
  const t = await startTestServer();

  try {
    const { submission_id, ...legacyEnquiry } = enquiry;

    const first = await t.request('/api/leads', {
      method: 'POST',
      body: legacyEnquiry,
    });

    const second = await t.request('/api/leads', {
      method: 'POST',
      body: legacyEnquiry,
    });

    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.notEqual(first.body.id, second.body.id);

    const leads = t.db.prepare(`
      SELECT * FROM leads WHERE email = ?
    `).all(legacyEnquiry.email);

    assert.equal(leads.length, 2);
  } finally {
    await t.close();
  }
});

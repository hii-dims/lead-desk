import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  copyFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, migrate } from '../server/db.js';

test('repair migration copies existing note bodies into content', () => {
  const migrationsDir = mkdtempSync(
    join(tmpdir(), 'lead-desk-migrations-')
  );
  const db = openDb(':memory:');

  const projectMigrationsDir = join(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    'server',
    'migrations'
  );

  try {
    // Simulate a production database where migrations 001–003
    // have already been applied.
    for (const file of [
      '001_init.sql',
      '002_notes.sql',
      '003_notes_content.sql',
    ]) {
      copyFileSync(
        join(projectMigrationsDir, file),
        join(migrationsDir, file)
      );
    }

    const firstRun = migrate(db, migrationsDir);

    assert.deepEqual(firstRun, [
      '001_init.sql',
      '002_notes.sql',
      '003_notes_content.sql',
    ]);

    // Create a user, lead and existing note.
    db.prepare(`
      INSERT INTO users (id, name, email, role, team)
      VALUES (1, 'Test User', 'test@example.com', 'admin', 'sales')
    `).run();

    const leadId = Number(
      db.prepare(`
        INSERT INTO leads (name, email, message, team)
        VALUES ('Test Lead', 'lead@example.com', 'Enquiry', 'sales')
      `).run().lastInsertRowid
    );

    db.prepare(`
      INSERT INTO notes (lead_id, author_id, body)
      VALUES (?, 1, ?)
    `).run(leadId, 'Original note that must survive');

    // Confirm the original migration left content empty.
    const before = db
      .prepare('SELECT body, content FROM notes WHERE lead_id = ?')
      .get(leadId);

    assert.equal(before.body, 'Original note that must survive');
    assert.equal(before.content, null);

    // Add and apply the corrective migration.
    copyFileSync(
      join(projectMigrationsDir, '005_repair_note_content.sql'),
      join(migrationsDir, '005_repair_note_content.sql')
    );

    const secondRun = migrate(db, migrationsDir);

    assert.deepEqual(secondRun, [
      '005_repair_note_content.sql',
    ]);

    // Confirm the original note is preserved in both columns.
    const after = db
      .prepare('SELECT body, content FROM notes WHERE lead_id = ?')
      .get(leadId);

    assert.equal(after.body, 'Original note that must survive');
    assert.equal(after.content, 'Original note that must survive');

    // Confirm the migration runner does not apply it again.
    assert.deepEqual(migrate(db, migrationsDir), []);
  } finally {
    db.close();
    rmSync(migrationsDir, { recursive: true, force: true });
  }
});

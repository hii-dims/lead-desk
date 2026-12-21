# Lead Desk — Incident Investigation Report

## Overview

This report documents the investigation, fixes, and regression tests for the six reported Lead Desk incidents.

All six fixes were implemented and committed to the `main` branch. The full automated test suite passes (15 tests), and the Vite production build completes successfully.

---

## Incident 1 — Late-night leads missing from the daily summary

**Root cause**

The digest window constructed its start timestamp without an explicit timezone offset. This made the result dependent on the server's local timezone rather than reliably representing midnight in India Standard Time (IST).

**Fix**

Updated `server/lib/digest.js` to construct the start timestamp with the explicit `+05:30` offset. The end timestamp already used the IST offset.

**Regression test**

`test/digest.test.js`

The test verifies the expected UTC timestamps for an IST business-day window while running with `TZ=UTC`.

**Validation**

```bash
TZ=UTC node --test test/digest.test.js
```

---

## Incident 2 — Today's lead counter resets

**Root cause**

The daily lead counter was held in application memory. Application restarts or separate application instances could therefore lose or disagree about the count.

**Fix**

Updated the `/api/stats` endpoint in `server/app.js` to calculate the daily count directly from persisted lead records. The query uses IST day boundaries and a half-open timestamp range.

**Regression test**

`test/stats.test.js`

The test inserts an existing lead into the database and verifies that the stats endpoint includes it in the daily count.

---

## Incident 3 — Leads list takes several seconds to load

**Root cause**

The leads endpoint performed separate lookups for related information, creating unnecessary database round trips. The relevant lookup columns also lacked supporting indexes.

**Fix**

- Reworked the leads list query to retrieve leads, owner names, and note counts using joins and aggregation.
- Added migration `004_lead_list_indexes.sql`.
- Added indexes for lead creation time, team and creation time, and note-to-lead lookup.

**Regression test**

`test/lead-list.test.js`

The test verifies the returned lead data, owner name, note count, and the presence of the expected indexes.

---

## Incident 4 — Sales manager can see Accounts team's leads

**Root cause**

The access-control logic treated managers like administrators and returned unrestricted lead access.

**Fix**

Updated `server/lib/access.js`:

- Administrators can view all leads.
- Managers can view leads belonging to their own team.
- Members can view leads in their own team that are assigned to them or unassigned.

Applied the same access scope to individual lead retrieval and note creation endpoints in `server/app.js`.

**Regression test**

`test/access.test.js`

The tests verify that:
- Sales managers see only Sales leads.
- Administrators can still see leads from both teams.
- Sales managers cannot retrieve another team's lead directly.
- Sales managers cannot add notes to another team's lead.

---

## Incident 5 — Lead notes become empty after migration

**Root cause**

Migration `003_notes_content.sql` added a new `content` column but used the condition `WHERE content IS NOT NULL` when copying existing note bodies. Newly added column values were NULL, so existing note text was not copied.

**Fix**

Added migration `005_repair_note_content.sql`:

```sql
UPDATE notes
SET content = body
WHERE content IS NULL;
```

The original migrations were left unchanged because they may already have been applied in production.

**Regression test**

`test/note-migration.test.js`

The test simulates a database with migrations 001–003 already applied, creates an existing note, applies migration 005, and verifies that the original note text is preserved in both columns. It also verifies that the migration is not applied twice.

---

## Incident 6 — Duplicate leads and thank-you messages

**Root cause**

The enquiry form generated a submission ID, but the backend did not enforce its uniqueness. Repeated submissions could therefore create multiple lead records and send multiple thank-you messages.

**Fix**

- Added migration `006_unique_submission_id.sql` with a partial unique index for non-NULL submission IDs.
- The migration preserves existing lead records and clears duplicate historical submission IDs from all but the earliest lead.
- Updated the enquiry endpoint to insert a lead only once for a given submission ID.
- Duplicate requests return the existing lead ID without sending another thank-you message.
- Updated the enquiry form to disable the Send button while a submission is in progress.
- Requests without a submission ID remain supported.

**Regression test**

`test/idempotency.test.js`

The tests verify:
- Repeated submissions create one lead and one thank-you message.
- Five simultaneous requests with the same submission ID create one lead and one message.
- Requests without a submission ID remain supported.

---

## Final validation

The following checks were completed:

```bash
npm test
npm run build
```

**Test result:** 15 passed, 0 failed.

**Build result:** Vite production build completed successfully.

## Git history

The six incident fixes were committed separately:

- `36c2f54` — fix: calculate digest window using IST boundaries
- `89a82ab` — fix: calculate daily lead stats from database
- `c8fb2c7` — perf: optimize leads list database query
- `59eb4ac` — fix: enforce team-based lead access
- `d8f3e4f` — fix: preserve existing notes during migration
- `21d3bf7` — fix: prevent duplicate lead submissions

# Lead Desk
## Technical Debugging and Incident Investigation Record

**Project:** Lead Desk  
**Repository:** https://github.com/hii-dims/lead-desk  
**Branch:** `main`  
**Scope:** Six completed debugging incidents, code fixes, regression testing, and Git history.

---

## 1. Project Overview

This document records the technical debugging and corrective work completed for the Lead Desk project as part of a software developer internship assignment.

The work covered six application incidents involving timezone handling, database-backed statistics, query performance, authorization, database migration integrity, and duplicate form submissions.

Each incident was investigated, corrected, and supported by regression tests. The changes were committed to Git and pushed to the repository.

## 2. Incident Investigations

### Incident 1: Late-night leads missing from the daily summary

**Root cause**

The digest window's starting timestamp did not specify a timezone offset. Consequently, its interpretation depended on the server's local timezone instead of consistently representing midnight in India Standard Time (IST).

**Code changes**

- Modified `server/lib/digest.js`.
- Added the explicit `+05:30` timezone offset when constructing the start timestamp.
- Retained the existing IST offset for the end timestamp.

**Regression test**

File: `test/digest.test.js`

Verified that the digest window produces the expected UTC timestamps for an IST business day, even when the environment runs with `TZ=UTC`.

**Validation command**

```bash
TZ=UTC node --test test/digest.test.js
```

**Git commit**

`36c2f54` — `fix: calculate digest window using IST boundaries`

---

### Incident 2: Today's lead counter resets

**Root cause**

The daily lead counter was maintained in application memory. Application restarts and multiple application instances could therefore cause the count to reset or become inconsistent.

**Code changes**

- Updated the `/api/stats` endpoint in `server/app.js`.
- Replaced the in-memory daily count with a database query.
- Used IST day boundaries and a half-open timestamp range to calculate the daily count from persisted lead records.

**Regression test**

File: `test/stats.test.js`

Inserted an existing lead into the database and verified that the statistics endpoint included it in the daily count.

**Git commit**

`89a82ab` — `fix: calculate daily lead stats from database`

---

### Incident 3: Leads list takes several seconds to load

**Root cause**

The leads endpoint performed separate database lookups for related information. This created unnecessary database round trips. Relevant lookup columns also lacked supporting indexes.

**Code changes**

- Optimized the leads list query.
- Used joins and aggregation to retrieve leads, owner names, and note counts together.
- Added database migration `004_lead_list_indexes.sql`.
- Added indexes for:
  - Lead creation time.
  - Team and creation time.
  - Note-to-lead lookup.

**Regression test**

File: `test/lead-list.test.js`

Verified:
- Returned lead data.
- Correct owner names.
- Correct note counts.
- Presence of the expected database indexes.

**Git commit**

`c8fb2c7` — `perf: optimize leads list database query`

---

### Incident 4: Sales manager can see Accounts team's leads

**Root cause**

The access-control logic treated managers like administrators, allowing unrestricted access to leads across teams.

**Code changes**

Updated `server/lib/access.js` to enforce role-based access:

- Administrators can view all leads.
- Managers can view leads belonging to their own team.
- Members can view leads in their own team that are assigned to them or remain unassigned.

Updated `server/app.js` to apply the same access restrictions to:
- Individual lead retrieval.
- Note creation endpoints.

**Regression test**

File: `test/access.test.js`

Verified:
- Sales managers can see only Sales team leads.
- Administrators can still access leads from both teams.
- Sales managers cannot retrieve another team's lead directly.
- Sales managers cannot add notes to another team's lead.

**Git commit**

`59eb4ac` — `fix: enforce team-based lead access`

---

### Incident 5: Lead notes become empty after migration

**Root cause**

Migration `003_notes_content.sql` introduced a new `content` column but attempted to copy existing note bodies using:

```sql
WHERE content IS NOT NULL
```

Because the newly added column contained NULL values, existing note text was not copied.

**Code changes**

Created a new migration:

`005_repair_note_content.sql`

The migration repairs existing records using:

```sql
UPDATE notes
SET content = body
WHERE content IS NULL;
```

The original migrations were deliberately left unchanged because they may already have been applied in production.

**Regression test**

File: `test/note-migration.test.js`

The test:
- Simulates a database where migrations 001–003 have already been applied.
- Creates an existing note.
- Applies migration 005.
- Verifies that the original note text is preserved in both columns.
- Verifies that the migration is not applied twice.

**Git commit**

`d8f3e4f` — `fix: preserve existing notes during migration`

---

### Incident 6: Duplicate leads and thank-you messages

**Root cause**

The enquiry form generated a submission ID, but the backend did not enforce its uniqueness.

Repeated submissions could therefore create duplicate lead records and send multiple thank-you messages.

**Code changes**

Database:
- Added migration `006_unique_submission_id.sql`.
- Introduced a partial unique index for non-NULL submission IDs.
- Preserved existing lead records.
- Cleared duplicate historical submission IDs from all but the earliest lead.

Backend:
- Updated the enquiry endpoint to insert a lead only once for a given submission ID.
- Duplicate requests return the existing lead ID.
- Duplicate requests do not trigger another thank-you message.
- Requests without a submission ID remain supported.

Frontend:
- Updated the enquiry form to disable the Send button while a submission is in progress.

**Regression test**

File: `test/idempotency.test.js`

Verified:
- Repeated submissions create one lead and one thank-you message.
- Five simultaneous requests with the same submission ID create one lead and one message.
- Requests without a submission ID remain supported.

**Git commit**

`21d3bf7` — `fix: prevent duplicate lead submissions`

---

## 3. Regression Testing Summary

Regression tests were added for all six incidents.

| Incident | Test file | Main verification |
|---|---|---|
| 1 | `test/digest.test.js` | IST timezone boundaries |
| 2 | `test/stats.test.js` | Database-backed daily statistics |
| 3 | `test/lead-list.test.js` | Query results and indexes |
| 4 | `test/access.test.js` | Team-based authorization |
| 5 | `test/note-migration.test.js` | Existing note preservation |
| 6 | `test/idempotency.test.js` | Duplicate submission prevention |

### Final test results

The complete automated test suite was executed.

```bash
npm test
```

**Result:**
- Total tests: 15
- Passed: 15
- Failed: 0

### Production build verification

Executed:

```bash
npm run build
```

**Result:** Vite production build completed successfully.

---

## 4. Git Commit History

The following commits represent the six incident fixes and the final documentation addition, in chronological order.

| Commit | Description |
|---|---|
| `36c2f54` | fix: calculate digest window using IST boundaries |
| `89a82ab` | fix: calculate daily lead stats from database |
| `c8fb2c7` | perf: optimize leads list database query |
| `59eb4ac` | fix: enforce team-based lead access |
| `d8f3e4f` | fix: preserve existing notes during migration |
| `21d3bf7` | fix: prevent duplicate lead submissions |
| `90effbc` | docs: add incident investigation report |

All listed changes were pushed to the repository.

---

## 5. Final Project Status

The six reported incidents have been addressed.

The completed technical work includes:

1. Consistent IST timezone handling for digest calculations.
2. Database-backed daily lead statistics.
3. Optimized leads list queries and supporting indexes.
4. Team-based lead access restrictions.
5. Preservation of existing note content during database migration.
6. Prevention of duplicate lead submissions and thank-you messages.

Regression tests were added to protect the corrected functionality.

**Final verification:**
- Six incident fixes completed.
- Regression tests added.
- 15 automated tests passed.
- Production build completed successfully.
- Changes committed and pushed.
- `INCIDENTS.md` added to the repository.

## 6. Repository References

- Project repository: https://github.com/hii-dims/lead-desk
- Incident investigation report: https://github.com/hii-dims/lead-desk/blob/main/INCIDENTS.md
- Git commit history: https://github.com/hii-dims/lead-desk/commits/main

---

**Document purpose:** Technical record of completed debugging and software maintenance work for the Lead Desk internship assignment.

This is an organized project report based on the repository's incident documentation and supplied Git and validation details. It is not presented as an unedited conversation transcript.
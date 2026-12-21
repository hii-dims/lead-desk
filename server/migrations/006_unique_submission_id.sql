-- Preserve every existing lead. If historical submission IDs are duplicated,
-- keep the ID on the earliest lead and clear it from the later records.
UPDATE leads
SET submission_id = NULL
WHERE submission_id IS NOT NULL
  AND id NOT IN (
    SELECT MIN(id)
    FROM leads
    WHERE submission_id IS NOT NULL
    GROUP BY submission_id
  );

-- Prevent future duplicate submissions while allowing NULL IDs.
CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_submission_id_unique
ON leads(submission_id)
WHERE submission_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_leads_created_at
ON leads(created_at);

CREATE INDEX IF NOT EXISTS idx_leads_team_created_at
ON leads(team, created_at);

CREATE INDEX IF NOT EXISTS idx_notes_lead_id
ON notes(lead_id);
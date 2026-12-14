CREATE TABLE activities (
  id           UUID PRIMARY KEY,
  workspace_id UUID         NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  type         VARCHAR(16)  NOT NULL,
  title        VARCHAR(200) NOT NULL,
  notes        TEXT,
  due_at       TIMESTAMPTZ,
  customer_id  UUID         REFERENCES customers (id),
  contact_id   UUID         REFERENCES contacts (id),
  lead_id      UUID         REFERENCES leads (id),
  deal_id      UUID         REFERENCES deals (id),
  assignee_id  UUID         REFERENCES users (id) ON DELETE SET NULL,
  completed_at TIMESTAMPTZ,
  archived_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT ck_activities_type CHECK (type IN ('TASK', 'CALL', 'MEETING', 'NOTE')),
  CONSTRAINT ck_activities_note CHECK (type <> 'NOTE' OR (due_at IS NULL AND completed_at IS NULL))
);
CREATE INDEX idx_activities_workspace_type ON activities (workspace_id, type) WHERE archived_at IS NULL;
CREATE INDEX idx_activities_workspace_assignee ON activities (workspace_id, assignee_id) WHERE archived_at IS NULL;
CREATE INDEX idx_activities_workspace_due ON activities (workspace_id, due_at) WHERE archived_at IS NULL;

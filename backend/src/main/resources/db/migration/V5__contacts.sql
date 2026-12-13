CREATE TABLE contacts (
  id           UUID PRIMARY KEY,
  workspace_id UUID         NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  customer_id  UUID         NOT NULL REFERENCES customers (id),
  name         VARCHAR(200) NOT NULL,
  email        VARCHAR(254),
  phone        VARCHAR(50),
  job_title    VARCHAR(200),
  notes        TEXT,
  status       VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE',
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT ck_contacts_status CHECK (status IN ('ACTIVE', 'ARCHIVED'))
);
CREATE INDEX idx_contacts_workspace_customer ON contacts (workspace_id, customer_id);
CREATE INDEX idx_contacts_workspace_status_name ON contacts (workspace_id, status, name, id);

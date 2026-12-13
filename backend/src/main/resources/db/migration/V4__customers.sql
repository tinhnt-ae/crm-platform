CREATE TABLE customers (
  id           UUID PRIMARY KEY,
  workspace_id UUID         NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  name         VARCHAR(200) NOT NULL,
  email        VARCHAR(254),
  phone        VARCHAR(50),
  company      VARCHAR(200),
  notes        TEXT,
  status       VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE',
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT ck_customers_status CHECK (status IN ('ACTIVE', 'ARCHIVED'))
);
CREATE INDEX idx_customers_workspace_status_name ON customers (workspace_id, status, name, id);

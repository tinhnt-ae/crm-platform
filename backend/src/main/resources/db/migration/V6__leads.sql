CREATE TABLE leads (
  id           UUID PRIMARY KEY,
  workspace_id UUID         NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  name         VARCHAR(200) NOT NULL,
  email        VARCHAR(254),
  phone        VARCHAR(50),
  company      VARCHAR(200),
  source       VARCHAR(16)  NOT NULL,
  status       VARCHAR(16)  NOT NULL DEFAULT 'NEW',
  owner_id     UUID         REFERENCES users (id) ON DELETE SET NULL,
  notes        TEXT,
  archived_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT ck_leads_source CHECK (source IN ('WEBSITE', 'REFERRAL', 'TRADE_SHOW', 'EMAIL_CAMPAIGN', 'OTHER')),
  CONSTRAINT ck_leads_status CHECK (status IN ('NEW', 'CONTACTED', 'QUALIFIED', 'LOST'))
);
CREATE INDEX idx_leads_workspace_status_name ON leads (workspace_id, status, name, id) WHERE archived_at IS NULL;
CREATE INDEX idx_leads_workspace_owner ON leads (workspace_id, owner_id) WHERE archived_at IS NULL;

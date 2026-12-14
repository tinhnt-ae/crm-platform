CREATE TABLE deals (
  id                  UUID PRIMARY KEY,
  workspace_id        UUID          NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  title               VARCHAR(200)  NOT NULL,
  customer_id         UUID          NOT NULL REFERENCES customers (id),
  contact_id          UUID          REFERENCES contacts (id),
  lead_id             UUID          REFERENCES leads (id),
  owner_id            UUID          REFERENCES users (id) ON DELETE SET NULL,
  amount              NUMERIC(12, 2),
  expected_close_date DATE,
  stage               VARCHAR(16)   NOT NULL DEFAULT 'PROSPECTING',
  won_at              TIMESTAMPTZ,
  lost_at             TIMESTAMPTZ,
  archived_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT ck_deals_stage CHECK (stage IN ('PROSPECTING', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST')),
  CONSTRAINT ck_deals_amount CHECK (amount IS NULL OR amount >= 0),
  CONSTRAINT ck_deals_won_at CHECK ((stage = 'WON') = (won_at IS NOT NULL)),
  CONSTRAINT ck_deals_lost_at CHECK ((stage = 'LOST') = (lost_at IS NOT NULL))
);
CREATE INDEX idx_deals_workspace_stage ON deals (workspace_id, stage) WHERE archived_at IS NULL;
CREATE INDEX idx_deals_workspace_owner ON deals (workspace_id, owner_id) WHERE archived_at IS NULL;
CREATE INDEX idx_deals_workspace_customer ON deals (workspace_id, customer_id) WHERE archived_at IS NULL;

CREATE TABLE deal_stage_history (
  id           UUID PRIMARY KEY,
  workspace_id UUID        NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  deal_id      UUID        NOT NULL REFERENCES deals (id) ON DELETE CASCADE,
  from_stage   VARCHAR(16) NOT NULL,
  to_stage     VARCHAR(16) NOT NULL,
  changed_by   UUID        REFERENCES users (id) ON DELETE SET NULL,
  changed_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_deal_history_from CHECK (from_stage IN ('PROSPECTING', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST')),
  CONSTRAINT ck_deal_history_to CHECK (to_stage IN ('PROSPECTING', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'))
);
CREATE INDEX idx_deal_history_deal ON deal_stage_history (deal_id, changed_at);

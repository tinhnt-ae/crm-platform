CREATE TABLE tickets (
  id           UUID PRIMARY KEY,
  workspace_id UUID          NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  subject      VARCHAR(200)  NOT NULL,
  description  TEXT,
  customer_id  UUID          NOT NULL REFERENCES customers (id),
  contact_id   UUID          REFERENCES contacts (id),
  assignee_id  UUID          REFERENCES users (id) ON DELETE SET NULL,
  status       VARCHAR(16)   NOT NULL DEFAULT 'OPEN',
  priority     VARCHAR(16)   NOT NULL DEFAULT 'MEDIUM',
  resolved_at  TIMESTAMPTZ,
  closed_at    TIMESTAMPTZ,
  archived_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT ck_tickets_status CHECK (status IN ('OPEN', 'IN_PROGRESS', 'WAITING', 'RESOLVED', 'CLOSED')),
  CONSTRAINT ck_tickets_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
  CONSTRAINT ck_tickets_resolved_at CHECK (resolved_at IS NULL OR status IN ('RESOLVED', 'CLOSED')),
  CONSTRAINT ck_tickets_closed_at CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL))
);
CREATE INDEX idx_tickets_workspace_status ON tickets (workspace_id, status) WHERE archived_at IS NULL;
CREATE INDEX idx_tickets_workspace_priority ON tickets (workspace_id, priority) WHERE archived_at IS NULL;
CREATE INDEX idx_tickets_workspace_assignee ON tickets (workspace_id, assignee_id) WHERE archived_at IS NULL;
CREATE INDEX idx_tickets_workspace_customer ON tickets (workspace_id, customer_id) WHERE archived_at IS NULL;

CREATE TABLE ticket_messages (
  id           UUID PRIMARY KEY,
  workspace_id UUID         NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  ticket_id    UUID         NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
  author_id    UUID         REFERENCES users (id) ON DELETE SET NULL,
  body         VARCHAR(5000) NOT NULL,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_ticket_messages_ticket ON ticket_messages (ticket_id, created_at);

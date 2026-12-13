CREATE TABLE workspaces (
  id         UUID PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE workspace_members (
  id           UUID PRIMARY KEY,
  workspace_id UUID        NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role         VARCHAR(16) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_workspace_members_workspace_user UNIQUE (workspace_id, user_id),
  CONSTRAINT ck_workspace_members_role CHECK (role IN ('OWNER', 'ADMIN', 'SALES', 'SUPPORT', 'VIEWER'))
);
CREATE INDEX idx_workspace_members_user ON workspace_members (user_id);

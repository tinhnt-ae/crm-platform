-- Per-workspace integration API keys. Only the SHA-256 hash of the secret is stored, never the secret itself.
CREATE TABLE api_keys (
  id           UUID PRIMARY KEY,
  workspace_id UUID         NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  name         VARCHAR(100) NOT NULL,
  role         VARCHAR(16)  NOT NULL,
  prefix       VARCHAR(16)  NOT NULL,
  secret_hash  BYTEA        NOT NULL,
  created_by   UUID         REFERENCES users (id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ  NOT NULL,
  last_used_at TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ,
  CONSTRAINT uq_api_keys_secret_hash UNIQUE (secret_hash),
  CONSTRAINT ck_api_keys_hash_length CHECK (octet_length(secret_hash) = 32),
  -- Keys never get Owner or Admin: a leaked key must not manage members, keys or the workspace.
  CONSTRAINT ck_api_keys_role CHECK (role IN ('SALES', 'SUPPORT', 'VIEWER'))
);
CREATE INDEX idx_api_keys_workspace ON api_keys (workspace_id, created_at DESC, id DESC);

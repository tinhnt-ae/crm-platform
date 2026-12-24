-- Keys clients send with a create, so a retry returns the first record instead of making a second one. Only the hash
-- of the request is stored, never its content. Rows are kept: a client may retry after days offline.
CREATE TABLE idempotency_keys (
  id              UUID PRIMARY KEY,
  workspace_id    UUID         NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  idempotency_key VARCHAR(100) NOT NULL,
  request_hash    BYTEA        NOT NULL,
  -- A customer, order, activity, ticket or ticket message, so there is no foreign key.
  entity_id       UUID         NOT NULL,
  created_at      TIMESTAMPTZ  NOT NULL,
  CONSTRAINT uq_idempotency_keys UNIQUE (workspace_id, idempotency_key),
  CONSTRAINT ck_idempotency_keys_hash CHECK (octet_length(request_hash) = 32)
);

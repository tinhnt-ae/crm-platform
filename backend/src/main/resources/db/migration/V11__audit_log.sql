-- Append-only audit trail. No foreign keys on purpose: entries must outlive the users and entities they describe.
CREATE TABLE audit_log (
  id             UUID PRIMARY KEY,
  workspace_id   UUID         NOT NULL,
  actor_user_id  UUID         NOT NULL,
  occurred_at    TIMESTAMPTZ  NOT NULL,
  entity_type    VARCHAR(16)  NOT NULL,
  entity_id      UUID         NOT NULL,
  action         VARCHAR(32)  NOT NULL,
  changed_fields VARCHAR(500) NOT NULL DEFAULT ''
);
CREATE INDEX idx_audit_log_workspace_time ON audit_log (workspace_id, occurred_at DESC, id DESC);
CREATE INDEX idx_audit_log_workspace_entity ON audit_log (workspace_id, entity_type, entity_id);

CREATE FUNCTION audit_log_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_log_immutable
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();

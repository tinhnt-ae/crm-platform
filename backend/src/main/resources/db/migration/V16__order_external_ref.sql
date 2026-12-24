-- The client's own reference for an order, e.g. paperora:co-dau:3f9a1c2e. Not unique: one project may have many orders.
ALTER TABLE orders ADD COLUMN external_ref VARCHAR(200);
CREATE INDEX idx_orders_workspace_external_ref ON orders (workspace_id, external_ref)
  WHERE external_ref IS NOT NULL AND archived_at IS NULL;

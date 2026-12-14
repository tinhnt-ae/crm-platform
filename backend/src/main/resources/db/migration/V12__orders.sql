-- Per-workspace order number allocation. The row is locked while a number is taken, so numbers never repeat.
-- A trigger gives every new workspace its counter, so there is no first-use insert race.
CREATE TABLE order_counters (
  workspace_id UUID PRIMARY KEY REFERENCES workspaces (id) ON DELETE CASCADE,
  next_number  INTEGER NOT NULL DEFAULT 1001
);
INSERT INTO order_counters (workspace_id) SELECT id FROM workspaces;

CREATE FUNCTION create_order_counter() RETURNS trigger AS $$
BEGIN
  INSERT INTO order_counters (workspace_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_workspaces_order_counter
  AFTER INSERT ON workspaces
  FOR EACH ROW EXECUTE FUNCTION create_order_counter();

CREATE TABLE orders (
  id           UUID PRIMARY KEY,
  workspace_id UUID          NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  number       INTEGER       NOT NULL,
  customer_id  UUID          NOT NULL REFERENCES customers (id),
  deal_id      UUID          REFERENCES deals (id),
  status       VARCHAR(16)   NOT NULL DEFAULT 'DRAFT',
  notes        VARCHAR(2000),
  total        NUMERIC(16,2) NOT NULL,
  paid_at      TIMESTAMPTZ,
  fulfilled_at TIMESTAMPTZ,
  archived_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT ck_orders_status CHECK (status IN ('DRAFT', 'PAID', 'FULFILLED', 'CANCELLED')),
  CONSTRAINT ck_orders_total CHECK (total >= 0),
  CONSTRAINT uq_orders_workspace_number UNIQUE (workspace_id, number)
);
CREATE INDEX idx_orders_workspace_status ON orders (workspace_id, status) WHERE archived_at IS NULL;
CREATE INDEX idx_orders_workspace_customer ON orders (workspace_id, customer_id) WHERE archived_at IS NULL;
-- One live order per deal. A cancelled order frees the deal; an archived one never counted.
CREATE UNIQUE INDEX uq_orders_active_deal ON orders (deal_id)
  WHERE deal_id IS NOT NULL AND archived_at IS NULL AND status <> 'CANCELLED';

CREATE TABLE order_items (
  id           UUID PRIMARY KEY,
  workspace_id UUID          NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  order_id     UUID          NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  position     INTEGER       NOT NULL,
  product_name VARCHAR(200)  NOT NULL,
  quantity     INTEGER       NOT NULL,
  unit_price   NUMERIC(12,2) NOT NULL,
  line_total   NUMERIC(16,2) NOT NULL,
  CONSTRAINT ck_order_items_quantity CHECK (quantity BETWEEN 1 AND 10000),
  CONSTRAINT ck_order_items_unit_price CHECK (unit_price BETWEEN 0 AND 1000000)
);
CREATE INDEX idx_order_items_order ON order_items (order_id, position);

-- ============================================================
-- Migration 004 — Inventory & Orders
-- ============================================================

-- ---- ITEMS TABLE ----
CREATE TABLE items (
  id             BIGSERIAL PRIMARY KEY,
  name           TEXT NOT NULL,
  price          NUMERIC(10,2) NOT NULL CHECK (price > 0),
  stock_quantity INT  NOT NULL CHECK (stock_quantity >= 0),
  status         item_status NOT NULL DEFAULT 'active',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only one active item may share a name (inactive duplicates allowed)
CREATE UNIQUE INDEX idx_items_name_active ON items(name) WHERE status = 'active';

-- ---- ORDERS TABLE ----
CREATE TABLE orders (
  id           BIGSERIAL PRIMARY KEY,
  student_id   BIGINT NOT NULL REFERENCES students(id),
  session_id   INT    NOT NULL REFERENCES academic_sessions(id),
  total_amount NUMERIC(12,2) NOT NULL,
  performed_by UUID NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- ORDER ITEMS TABLE ----
CREATE TABLE order_items (
  id         BIGSERIAL PRIMARY KEY,
  order_id   BIGINT NOT NULL REFERENCES orders(id),
  item_id    BIGINT NOT NULL REFERENCES items(id),
  quantity   INT           NOT NULL CHECK (quantity >= 1),
  unit_price NUMERIC(10,2) NOT NULL,
  line_total NUMERIC(12,2) NOT NULL
);

-- ---- DEFERRED FK: transactions.order_id → orders ----
-- Now that orders exists we can add the FK constraint.
ALTER TABLE transactions
  ADD CONSTRAINT fk_transactions_order_id
  FOREIGN KEY (order_id) REFERENCES orders(id);

-- ---- INDEXES ----
CREATE INDEX idx_orders_student ON orders(student_id, created_at DESC);

-- Raise the unit price cap from 1,000,000 to 1,000,000,000 so prices in currencies without minor units (VND) fit.
-- The largest line is 10,000 x 1,000,000,000.00 = 10^13, which NUMERIC(16,2) holds. The largest order is 100 such
-- lines, 10^15, which needs NUMERIC(18,2). Only precision grows (same scale), so existing values are unchanged.
ALTER TABLE order_items DROP CONSTRAINT ck_order_items_unit_price;
ALTER TABLE order_items ADD CONSTRAINT ck_order_items_unit_price CHECK (unit_price BETWEEN 0 AND 1000000000);
ALTER TABLE orders ALTER COLUMN total TYPE NUMERIC(18,2);

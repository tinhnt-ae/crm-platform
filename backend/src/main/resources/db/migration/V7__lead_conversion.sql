ALTER TABLE leads DROP CONSTRAINT ck_leads_status;
ALTER TABLE leads ADD CONSTRAINT ck_leads_status CHECK (status IN ('NEW', 'CONTACTED', 'QUALIFIED', 'LOST', 'CONVERTED'));
ALTER TABLE leads
  ADD COLUMN converted_at          TIMESTAMPTZ,
  ADD COLUMN converted_customer_id UUID REFERENCES customers (id),
  ADD COLUMN converted_contact_id  UUID REFERENCES contacts (id),
  ADD CONSTRAINT ck_leads_converted CHECK (
    (status = 'CONVERTED') = (converted_at IS NOT NULL AND converted_customer_id IS NOT NULL AND converted_contact_id IS NOT NULL)
  );

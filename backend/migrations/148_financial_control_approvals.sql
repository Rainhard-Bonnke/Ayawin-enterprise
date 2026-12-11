ALTER TABLE erp_customer_invoices
  ADD COLUMN IF NOT EXISTS written_off_amount NUMERIC(18,2) NOT NULL DEFAULT 0;

DO $$
DECLARE constraint_name TEXT;
BEGIN
  FOR constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'erp_customer_invoices'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE erp_customer_invoices DROP CONSTRAINT %I', constraint_name);
  END LOOP;

  ALTER TABLE erp_customer_invoices
    ADD CONSTRAINT erp_customer_invoices_status_chk
    CHECK (status IN ('draft','posted','paid','partial','overdue','credited','cancelled','void','written_off'));
END $$;

CREATE TABLE IF NOT EXISTS erp_financial_control_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  request_type TEXT NOT NULL CHECK (request_type IN ('bad_debt_writeoff','petty_cash_replenishment')),
  invoice_id UUID REFERENCES erp_customer_invoices(id),
  debit_account_id UUID NOT NULL REFERENCES erp_chart_of_accounts(id),
  credit_account_id UUID NOT NULL REFERENCES erp_chart_of_accounts(id),
  amount NUMERIC(18,2) NOT NULL CHECK (amount > 0),
  reference_no TEXT,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_approval'
    CHECK (status IN ('pending_approval','posted','rejected','returned_for_changes')),
  journal_id UUID REFERENCES erp_journals(id),
  created_by UUID REFERENCES erp_users(id),
  approved_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT erp_financial_control_request_accounts_chk CHECK (debit_account_id <> credit_account_id),
  CONSTRAINT erp_financial_control_request_invoice_chk CHECK (
    (request_type = 'bad_debt_writeoff' AND invoice_id IS NOT NULL)
    OR (request_type = 'petty_cash_replenishment' AND invoice_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS erp_financial_control_requests_company_type_idx
  ON erp_financial_control_requests (company_id, request_type, created_at DESC);

CREATE INDEX IF NOT EXISTS erp_financial_control_requests_invoice_pending_idx
  ON erp_financial_control_requests (company_id, invoice_id)
  WHERE request_type = 'bad_debt_writeoff' AND status = 'pending_approval';

ALTER TABLE erp_import_jobs
  ADD COLUMN IF NOT EXISTS import_type TEXT,
  ADD COLUMN IF NOT EXISTS source_file TEXT,
  ADD COLUMN IF NOT EXISTS row_count INTEGER,
  ADD COLUMN IF NOT EXISTS error_count INTEGER,
  ADD COLUMN IF NOT EXISTS report JSONB,
  ADD COLUMN IF NOT EXISTS backup_key TEXT,
  ADD COLUMN IF NOT EXISTS applied_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rolled_back_at TIMESTAMPTZ;

UPDATE erp_import_jobs
SET import_type = COALESCE(import_type, entity_type),
    source_file = COALESCE(source_file, file_name),
    row_count = COALESCE(row_count, total_rows),
    error_count = COALESCE(error_count, error_rows),
    report = COALESCE(report, errors, '{}'::jsonb)
WHERE entity_type IS NOT NULL OR file_name IS NOT NULL;

ALTER TABLE erp_import_jobs
  ALTER COLUMN report SET DEFAULT '{}'::jsonb,
  ALTER COLUMN row_count SET DEFAULT 0,
  ALTER COLUMN error_count SET DEFAULT 0;

ALTER TABLE erp_journal_lines
  ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES erp_branches(id),
  ADD COLUMN IF NOT EXISTS cost_centre_id UUID REFERENCES erp_cost_centres(id),
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES erp_org_departments(id);

CREATE INDEX IF NOT EXISTS erp_journal_lines_dimension_idx
  ON erp_journal_lines(company_id, branch_id, cost_centre_id, department_id);

DO $$
DECLARE constraint_name TEXT;
BEGIN
  FOR constraint_name IN
    SELECT conname FROM pg_constraint
    WHERE conrelid='erp_import_jobs'::regclass
      AND contype='c' AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE erp_import_jobs DROP CONSTRAINT %I', constraint_name);
  END LOOP;
  ALTER TABLE erp_import_jobs
    ADD CONSTRAINT erp_import_jobs_status_chk
    CHECK(status IN ('pending','processing','completed','failed','dry_run','validated','applied','rolled_back'));
END $$;

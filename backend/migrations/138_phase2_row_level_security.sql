-- Phase 2 database tenant isolation for Phase 2 persistent tables.
ALTER TABLE erp_approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_approval_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_approval_delegations ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_document_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_org_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_org_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_org_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_cost_centres ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_import_jobs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE table_name TEXT;
DECLARE policy_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'erp_approval_requests','erp_approval_actions','erp_approval_delegations','erp_document_attachments',
    'erp_org_departments','erp_org_positions','erp_org_grades','erp_cost_centres','erp_documents','erp_notifications','erp_import_jobs'
  ] LOOP
    policy_name := table_name || '_company_isolation';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (company_id::text = current_setting(''app.company_id'', true)) WITH CHECK (company_id::text = current_setting(''app.company_id'', true))',
      policy_name,
      table_name
    );
  END LOOP;
END $$;

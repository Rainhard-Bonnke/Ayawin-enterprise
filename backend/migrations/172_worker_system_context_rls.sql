DO $$
DECLARE table_record RECORD;
DECLARE policy_name TEXT;
BEGIN
  FOR table_record IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name = 'company_id'
      AND table_name LIKE 'erp_%'
    GROUP BY table_name
  LOOP
    policy_name := table_record.table_name || '_tenant_company';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, table_record.table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL
       USING (company_id::text = current_setting(''app.company_id'', true)
         OR (current_user = ''ayawin_worker''
           AND COALESCE(current_setting(''app.system_context'', true), '''') <> ''''))
       WITH CHECK (company_id::text = current_setting(''app.company_id'', true)
         OR (current_user = ''ayawin_worker''
           AND COALESCE(current_setting(''app.system_context'', true), '''') <> ''''))',
      policy_name,
      table_record.table_name
    );
  END LOOP;
END $$;

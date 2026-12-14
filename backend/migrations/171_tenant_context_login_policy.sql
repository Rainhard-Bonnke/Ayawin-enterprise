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
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_record.table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_record.table_name);
    policy_name := table_record.table_name || '_tenant_company';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, table_record.table_name);

    IF table_record.table_name = 'erp_users' THEN
      EXECUTE format(
        'CREATE POLICY %I ON %I FOR ALL
         USING (company_id::text = current_setting(''app.company_id'', true))
         WITH CHECK (company_id::text = current_setting(''app.company_id'', true))',
        policy_name,
        table_record.table_name
      );
      EXECUTE format(
        'CREATE POLICY %I ON %I FOR SELECT
         USING (company_id::text = current_setting(''app.company_id'', true)
           OR lower(email) = lower(current_setting(''app.login_identifier'', true))
           OR lower(username) = lower(current_setting(''app.login_identifier'', true)))',
        table_record.table_name || '_login_lookup',
        table_record.table_name
      );
    ELSIF table_record.table_name = 'erp_refresh_tokens' THEN
      EXECUTE format(
        'CREATE POLICY %I ON %I
         USING (company_id::text = current_setting(''app.company_id'', true))
         WITH CHECK (company_id::text = current_setting(''app.company_id'', true))',
        policy_name,
        table_record.table_name
      );
      EXECUTE format(
        'CREATE POLICY %I ON %I FOR SELECT
         USING (company_id::text = current_setting(''app.company_id'', true)
           OR token_hash = current_setting(''app.refresh_token_hash'', true))',
        table_record.table_name || '_token_lookup',
        table_record.table_name
      );
    ELSE
      EXECUTE format(
        'CREATE POLICY %I ON %I
         USING (company_id::text = current_setting(''app.company_id'', true))
         WITH CHECK (company_id::text = current_setting(''app.company_id'', true))',
        policy_name,
        table_record.table_name
      );
    END IF;
  END LOOP;
END $$;

GRANT SELECT ON erp_schema_migrations TO ayawin_app, ayawin_worker;

DO $$
DECLARE object_record RECORD;
BEGIN
  FOR object_record IN
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name LIKE 'erp_%'
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO ayawin_app, ayawin_worker', object_record.table_name);
  END LOOP;

  FOR object_record IN
    SELECT sequence_name
    FROM information_schema.sequences
    WHERE sequence_schema = 'public'
      AND sequence_name LIKE 'erp_%'
  LOOP
    EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE %I TO ayawin_app, ayawin_worker', object_record.sequence_name);
  END LOOP;
END $$;

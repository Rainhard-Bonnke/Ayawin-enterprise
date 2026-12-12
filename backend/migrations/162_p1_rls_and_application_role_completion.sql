DO $$
DECLARE table_record RECORD;
DECLARE policy_name TEXT;
BEGIN
  FOR table_record IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema='public'
      AND column_name='company_id'
      AND table_name LIKE 'erp_%'
    GROUP BY table_name
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_record.table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_record.table_name);
    policy_name := table_record.table_name || '_tenant_company';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, table_record.table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I
       USING (company_id::text = current_setting(''app.company_id'', true))
       WITH CHECK (company_id::text = current_setting(''app.company_id'', true))',
      policy_name,
      table_record.table_name
    );
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='ayawin_app') THEN
    CREATE ROLE ayawin_app NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='ayawin_worker') THEN
    CREATE ROLE ayawin_worker NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='ayawin_migrations') THEN
    CREATE ROLE ayawin_migrations NOLOGIN BYPASSRLS;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO ayawin_app, ayawin_worker;

DO $$
DECLARE table_record RECORD;
BEGIN
  FOR table_record IN
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema='public' AND table_name LIKE 'erp_%'
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO ayawin_app, ayawin_worker', table_record.table_name);
  END LOOP;
END $$;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ayawin_app, ayawin_worker;

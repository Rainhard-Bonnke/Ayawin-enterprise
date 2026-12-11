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

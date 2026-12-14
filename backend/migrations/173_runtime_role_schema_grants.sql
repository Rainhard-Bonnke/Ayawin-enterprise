GRANT USAGE ON SCHEMA public TO ayawin_app, ayawin_worker;

DO $$
DECLARE table_record RECORD;
BEGIN
  FOR table_record IN
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name LIKE 'erp_%'
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO ayawin_app, ayawin_worker', table_record.table_name);
  END LOOP;

  FOR table_record IN
    SELECT sequence_name AS table_name
    FROM information_schema.sequences
    WHERE sequence_schema = 'public'
      AND sequence_name LIKE 'erp_%'
  LOOP
    EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE %I TO ayawin_app, ayawin_worker', table_record.table_name);
  END LOOP;
END $$;

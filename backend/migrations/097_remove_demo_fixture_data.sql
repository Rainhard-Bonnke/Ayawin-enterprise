-- Phase 2 safety guard: migration 097 is intentionally a no-op.
-- Demo cleanup must run only through scripts/cleanup-demo-data.cjs with
-- an explicit company code, --confirm, and an existing backup.
-- Business rows are never deleted or hidden automatically by migrations.
SELECT 1;
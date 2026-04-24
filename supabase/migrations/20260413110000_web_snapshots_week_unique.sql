-- CREATE TABLE IF NOT EXISTS does not add constraints to an already-existing table.
-- Sync upserts require a unique index on week for ON CONFLICT(week).
DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_class rel ON rel.oid = c.conrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = rel.relnamespace
    WHERE n.nspname = 'public'
      AND rel.relname = 'web_snapshots'
      AND c.conname = 'web_snapshots_week_unique'
  ) THEN
    ALTER TABLE public.web_snapshots
      ADD CONSTRAINT web_snapshots_week_unique UNIQUE (week);
  END IF;
END;
$migration$;

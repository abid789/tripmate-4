-- Non-destructive migration for TRIPMATE 4 12-Feature Upgrade
-- Preserves 100% of existing rows in tm4_trips, tm4_trip_memberships, and tm4_entities.
-- Run in Supabase SQL Editor on project rdbtapmmbbaprdgpcmxv.

DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  SELECT conname INTO v_constraint
  FROM pg_constraint
  WHERE conrelid = 'public.tm4_entities'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%entity_type%';

  IF v_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.tm4_entities DROP CONSTRAINT %I', v_constraint);
  END IF;
END $$;

ALTER TABLE public.tm4_entities
  ADD CONSTRAINT tm4_entities_entity_type_check
  CHECK (
    entity_type IN (
      'expense',
      'settlement',
      'itinerary',
      'activity',
      'audit',
      'note',
      'checklist',
      'gallery',
      'member',
      'poll',
      'attachment',
      'location',
      'notification'
    )
  );

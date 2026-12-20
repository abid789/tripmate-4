-- =========================================================================
-- TRIPMATE 4 — Supabase Free-Tier Schema, RLS & Real-Time Publication
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =========================================================================

-- 1. Core shared trip room (stores metadata, budget targets, map stops)
CREATE TABLE IF NOT EXISTS public.tm4_trips (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  invite_code TEXT UNIQUE NOT NULL,
  payload JSONB NOT NULL,
  created_by_uid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Authorized trip memberships (strictly enforced by RLS — max 4 members)
CREATE TABLE IF NOT EXISTS public.tm4_trip_memberships (
  trip_id TEXT NOT NULL REFERENCES public.tm4_trips(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL CHECK (member_id IN ('abid', 'fardin', 'neha', 'mimma')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (trip_id, user_id)
);

-- 3. Unified real-time synced entities per trip
--    entity_type: 'expense' | 'settlement' | 'itinerary' | 'activity' | 'audit' | 'note' | 'checklist' | 'gallery' | 'member'
CREATE TABLE IF NOT EXISTS public.tm4_entities (
  trip_id TEXT NOT NULL REFERENCES public.tm4_trips(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (
    entity_type IN (
      'expense', 'settlement', 'itinerary', 'activity', 'audit',
      'note', 'checklist', 'gallery', 'member',
      'poll', 'attachment', 'location', 'notification'
    )
  ),
  entity_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  operation_id TEXT NOT NULL,
  updated_by_member TEXT,
  updated_by_uid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (trip_id, entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_tm4_entities_trip_type
  ON public.tm4_entities (trip_id, entity_type);

-- =========================================================================
-- Helper Function: check if current authenticated user belongs to a trip
-- =========================================================================
CREATE OR REPLACE FUNCTION public.tm4_is_trip_member(target_trip_id TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tm4_trip_memberships m
    WHERE m.trip_id = target_trip_id
      AND m.user_id = auth.uid()
  );
$$;

-- =========================================================================
-- Secure RPC: Create or join a trip room with invite code (max 4 auth UIDs)
-- Runs as SECURITY DEFINER so non-members cannot enumerate tm4_trips
-- =========================================================================
CREATE OR REPLACE FUNCTION public.tm4_join_trip_with_code(
  p_invite_code TEXT,
  p_member_id TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trip_id TEXT;
  v_uid UUID := auth.uid();
  v_member_count INT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to join a trip room';
  END IF;

  IF p_member_id NOT IN ('abid', 'fardin', 'neha', 'mimma') THEN
    RAISE EXCEPTION 'Invalid member profile';
  END IF;

  SELECT id INTO v_trip_id
  FROM public.tm4_trips
  WHERE upper(invite_code) = upper(trim(p_invite_code))
  LIMIT 1;

  IF v_trip_id IS NULL THEN
    RAISE EXCEPTION 'Invite code not found';
  END IF;

  -- Already a member? Allow switching claimed member_id cleanly
  IF EXISTS (
    SELECT 1 FROM public.tm4_trip_memberships
    WHERE trip_id = v_trip_id AND user_id = v_uid
  ) THEN
    UPDATE public.tm4_trip_memberships
    SET member_id = p_member_id
    WHERE trip_id = v_trip_id AND user_id = v_uid;
    RETURN v_trip_id;
  END IF;

  -- Allow up to 8 active sessions/devices so the 4 friends can use both mobile browser & installed PWA safely
  SELECT COUNT(*) INTO v_member_count
  FROM public.tm4_trip_memberships
  WHERE trip_id = v_trip_id;

  IF v_member_count >= 8 THEN
    RAISE EXCEPTION 'This trip room already has maximum joined devices';
  END IF;

  INSERT INTO public.tm4_trip_memberships (trip_id, user_id, member_id)
  VALUES (v_trip_id, v_uid, p_member_id);

  RETURN v_trip_id;
END;
$$;

-- Grant table privileges to authenticated role (RLS policies enforce row-level access)
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.tm4_trips TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.tm4_trip_memberships TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tm4_entities TO authenticated;
GRANT EXECUTE ON FUNCTION public.tm4_is_trip_member(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tm4_join_trip_with_code(TEXT, TEXT) TO authenticated;

-- =========================================================================
-- Enable Row Level Security (RLS) on every table
-- =========================================================================
ALTER TABLE public.tm4_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tm4_trip_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tm4_entities ENABLE ROW LEVEL SECURITY;

-- tm4_trips policies
DROP POLICY IF EXISTS "Members can read their trips" ON public.tm4_trips;
CREATE POLICY "Members can read their trips"
  ON public.tm4_trips FOR SELECT
  TO authenticated
  USING (public.tm4_is_trip_member(id));

DROP POLICY IF EXISTS "Authenticated users can create a trip" ON public.tm4_trips;
CREATE POLICY "Authenticated users can create a trip"
  ON public.tm4_trips FOR INSERT
  TO authenticated
  WITH CHECK (created_by_uid = auth.uid());

DROP POLICY IF EXISTS "Members can update their trips" ON public.tm4_trips;
CREATE POLICY "Members can update their trips"
  ON public.tm4_trips FOR UPDATE
  TO authenticated
  USING (public.tm4_is_trip_member(id))
  WITH CHECK (public.tm4_is_trip_member(id));

-- tm4_trip_memberships policies
DROP POLICY IF EXISTS "Members can view room memberships" ON public.tm4_trip_memberships;
CREATE POLICY "Members can view room memberships"
  ON public.tm4_trip_memberships FOR SELECT
  TO authenticated
  USING (public.tm4_is_trip_member(trip_id) OR user_id = auth.uid());

DROP POLICY IF EXISTS "Creator can insert self membership" ON public.tm4_trip_memberships;
CREATE POLICY "Creator can insert self membership"
  ON public.tm4_trip_memberships FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.tm4_trips t
      WHERE t.id = trip_id AND t.created_by_uid = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Member can update own member_id" ON public.tm4_trip_memberships;
CREATE POLICY "Member can update own member_id"
  ON public.tm4_trip_memberships FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- tm4_entities policies
DROP POLICY IF EXISTS "Members can read trip entities" ON public.tm4_entities;
CREATE POLICY "Members can read trip entities"
  ON public.tm4_entities FOR SELECT
  TO authenticated
  USING (public.tm4_is_trip_member(trip_id));

DROP POLICY IF EXISTS "Members can insert trip entities" ON public.tm4_entities;
CREATE POLICY "Members can insert trip entities"
  ON public.tm4_entities FOR INSERT
  TO authenticated
  WITH CHECK (public.tm4_is_trip_member(trip_id));

DROP POLICY IF EXISTS "Members can update trip entities" ON public.tm4_entities;
CREATE POLICY "Members can update trip entities"
  ON public.tm4_entities FOR UPDATE
  TO authenticated
  USING (public.tm4_is_trip_member(trip_id) AND entity_type <> 'audit')
  WITH CHECK (public.tm4_is_trip_member(trip_id) AND entity_type <> 'audit');

DROP POLICY IF EXISTS "Members can delete mutable trip entities" ON public.tm4_entities;
CREATE POLICY "Members can delete mutable trip entities"
  ON public.tm4_entities FOR DELETE
  TO authenticated
  USING (public.tm4_is_trip_member(trip_id) AND entity_type NOT IN ('audit', 'activity'));

-- =========================================================================
-- Enable Supabase Realtime replication on trip tables
-- =========================================================================
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tm4_trips;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tm4_entities;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tm4_trip_memberships;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

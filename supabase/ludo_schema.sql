-- =========================================================================
-- TRIPMATE 4 — PRIVATE MULTIPLAYER LUDO (ADDITIVE & ZERO-DATA-LOSS SCHEMA)
-- =========================================================================
-- SAFETY GUARANTEE:
--   * Strictly ADDITIVE: Creates only new ludo_* tables, functions, & RLS.
--   * ZERO modifications to tm4_trips, tm4_trip_memberships, or tm4_entities.
--   * NO DROP TABLE, NO TRUNCATE, NO DELETE on any existing TRIPMATE 4 data.
--   * 100% server-authoritative dice (pgcrypto gen_random_bytes) & rule engine.
--   * Direct client INSERT/UPDATE/DELETE on ludo_* tables is blocked by RLS;
--     all mutations go strictly through validated SECURITY DEFINER RPCs.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. Pure helper functions (deterministic board constants & rules)
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ludo_player_color(p_member_id TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT CASE p_member_id
    WHEN 'abid' THEN 'red'
    WHEN 'fardin' THEN 'blue'
    WHEN 'neha' THEN 'green'
    WHEN 'mimma' THEN 'yellow'
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.ludo_start_track_index(p_member_id TEXT)
RETURNS INT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT CASE p_member_id
    WHEN 'abid' THEN 26    -- Red (Bottom-right)
    WHEN 'mimma' THEN 39   -- Yellow (Bottom-left)
    WHEN 'neha' THEN 0     -- Green (Top-left)
    WHEN 'fardin' THEN 13  -- Blue (Top-right)
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.ludo_next_turn_member(p_member_id TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
  -- Clockwise: abid (red) -> mimma (yellow) -> neha (green) -> fardin (blue)
  SELECT CASE p_member_id
    WHEN 'abid' THEN 'mimma'
    WHEN 'mimma' THEN 'neha'
    WHEN 'neha' THEN 'fardin'
    WHEN 'fardin' THEN 'abid'
    ELSE 'abid'
  END;
$$;

CREATE OR REPLACE FUNCTION public.ludo_is_safe_track(p_track_index INT)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT p_track_index IN (0, 8, 13, 21, 26, 34, 39, 47);
$$;

CREATE OR REPLACE FUNCTION public.ludo_crypto_roll_die()
RETURNS INT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_byte INT;
BEGIN
  -- Rejection sampling (252 = 42 * 6) for zero modulo bias using CSPRNG
  LOOP
    v_byte := get_byte(gen_random_bytes(1), 0);
    EXIT WHEN v_byte < 252;
  END LOOP;
  RETURN (v_byte % 6) + 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.ludo_compute_legal_tokens(
  p_member_id TEXT,
  p_tokens JSONB,
  p_dice INT,
  p_mode TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_arr JSONB := p_tokens -> p_member_id;
  v_pos INT;
  v_idx INT;
  v_legal JSONB := '[]'::jsonb;
  v_can_exit BOOLEAN;
BEGIN
  v_can_exit := (p_dice = 6) OR (p_mode = 'quick' AND p_dice = 1);
  FOR v_idx IN 0..3 LOOP
    v_pos := (v_arr ->> v_idx)::int;
    IF v_pos = 56 THEN
      CONTINUE;
    ELSIF v_pos = -1 THEN
      IF v_can_exit THEN
        v_legal := v_legal || to_jsonb(v_idx);
      END IF;
    ELSIF v_pos + p_dice <= 56 THEN
      v_legal := v_legal || to_jsonb(v_idx);
    END IF;
  END LOOP;
  RETURN v_legal;
END;
$$;

-- -------------------------------------------------------------------------
-- 2. New Ludo-Specific Tables (Strictly Additive)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ludo_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id TEXT NOT NULL UNIQUE REFERENCES public.tm4_trips(id) ON DELETE CASCADE,
  room_name TEXT NOT NULL DEFAULT 'TRIPMATE LUDO',
  room_status TEXT NOT NULL DEFAULT 'open' CHECK (room_status IN ('open', 'in_match', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ludo_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.ludo_rooms(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES public.tm4_trips(id) ON DELETE CASCADE,
  game_mode TEXT NOT NULL CHECK (game_mode IN ('classic', 'quick')),
  match_status TEXT NOT NULL DEFAULT 'waiting' CHECK (match_status IN ('waiting', 'active', 'paused', 'finished', 'abandoned')),
  host_member_id TEXT NOT NULL CHECK (host_member_id IN ('abid', 'fardin', 'neha', 'mimma')),
  current_player_id TEXT CHECK (current_player_id IN ('abid', 'fardin', 'neha', 'mimma')),
  current_turn_number INT NOT NULL DEFAULT 1,
  game_state JSONB NOT NULL,
  winner_id TEXT CHECK (winner_id IN ('abid', 'fardin', 'neha', 'mimma')),
  stats_recorded BOOLEAN NOT NULL DEFAULT false,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ludo_matches_room_status
  ON public.ludo_matches (room_id, match_status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.ludo_match_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.ludo_matches(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES public.tm4_trips(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL CHECK (member_id IN ('abid', 'fardin', 'neha', 'mimma')),
  player_color TEXT NOT NULL CHECK (player_color IN ('red', 'blue', 'green', 'yellow')),
  ready_status BOOLEAN NOT NULL DEFAULT false,
  connection_status TEXT NOT NULL DEFAULT 'online' CHECK (connection_status IN ('online', 'reconnecting', 'offline')),
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (match_id, member_id)
);

CREATE INDEX IF NOT EXISTS idx_ludo_match_players_match
  ON public.ludo_match_players (match_id);

CREATE TABLE IF NOT EXISTS public.ludo_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.ludo_matches(id) ON DELETE CASCADE,
  trip_id TEXT NOT NULL REFERENCES public.tm4_trips(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL CHECK (member_id IN ('abid', 'fardin', 'neha', 'mimma')),
  action_id TEXT NOT NULL,
  action_type TEXT NOT NULL,
  action_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  server_timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  action_status TEXT NOT NULL DEFAULT 'accepted' CHECK (action_status IN ('accepted', 'rejected')),
  UNIQUE (match_id, action_id)
);

CREATE INDEX IF NOT EXISTS idx_ludo_actions_match_time
  ON public.ludo_actions (match_id, server_timestamp DESC);

CREATE TABLE IF NOT EXISTS public.ludo_statistics (
  trip_id TEXT NOT NULL REFERENCES public.tm4_trips(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL CHECK (member_id IN ('abid', 'fardin', 'neha', 'mimma')),
  total_matches INT NOT NULL DEFAULT 0,
  total_wins INT NOT NULL DEFAULT 0,
  total_losses INT NOT NULL DEFAULT 0,
  classic_wins INT NOT NULL DEFAULT 0,
  quick_wins INT NOT NULL DEFAULT 0,
  total_captures INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (trip_id, member_id)
);

-- -------------------------------------------------------------------------
-- 3. Enable RLS (SELECT only for authorized trip members; NO direct writes)
-- -------------------------------------------------------------------------
ALTER TABLE public.ludo_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_match_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_statistics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Trip members read ludo rooms" ON public.ludo_rooms;
CREATE POLICY "Trip members read ludo rooms"
  ON public.ludo_rooms FOR SELECT TO authenticated
  USING (public.tm4_is_trip_member(trip_id));

DROP POLICY IF EXISTS "Trip members read ludo matches" ON public.ludo_matches;
CREATE POLICY "Trip members read ludo matches"
  ON public.ludo_matches FOR SELECT TO authenticated
  USING (public.tm4_is_trip_member(trip_id));

DROP POLICY IF EXISTS "Trip members read ludo match players" ON public.ludo_match_players;
CREATE POLICY "Trip members read ludo match players"
  ON public.ludo_match_players FOR SELECT TO authenticated
  USING (public.tm4_is_trip_member(trip_id));

DROP POLICY IF EXISTS "Trip members read ludo actions" ON public.ludo_actions;
CREATE POLICY "Trip members read ludo actions"
  ON public.ludo_actions FOR SELECT TO authenticated
  USING (public.tm4_is_trip_member(trip_id));

DROP POLICY IF EXISTS "Trip members read ludo statistics" ON public.ludo_statistics;
CREATE POLICY "Trip members read ludo statistics"
  ON public.ludo_statistics FOR SELECT TO authenticated
  USING (public.tm4_is_trip_member(trip_id));

-- -------------------------------------------------------------------------
-- 4. Internal helper: build initial game state
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ludo_build_initial_state(
  p_mode TEXT,
  p_turn_timer INT
)
RETURNS JSONB
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'tokens',
    CASE WHEN p_mode = 'quick' THEN
      jsonb_build_object(
        'abid', jsonb_build_array(0, 0, -1, -1),
        'fardin', jsonb_build_array(0, 0, -1, -1),
        'neha', jsonb_build_array(0, 0, -1, -1),
        'mimma', jsonb_build_array(0, 0, -1, -1)
      )
    ELSE
      jsonb_build_object(
        'abid', jsonb_build_array(-1, -1, -1, -1),
        'fardin', jsonb_build_array(-1, -1, -1, -1),
        'neha', jsonb_build_array(-1, -1, -1, -1),
        'mimma', jsonb_build_array(-1, -1, -1, -1)
      )
    END,
    'turnPhase', 'roll',
    'diceValue', NULL,
    'diceSeq', 0,
    'consecutiveSixes', 0,
    'legalTokenIndices', '[]'::jsonb,
    'turnDeadlineAt', NULL,
    'turnTimerSeconds', p_turn_timer,
    'winTargetTokens', CASE WHEN p_mode = 'quick' THEN 2 ELSE 4 END,
    'moveCount', 0,
    'eventSeq', 0,
    'moveCountsByMember', jsonb_build_object('abid', 0, 'fardin', 0, 'neha', 0, 'mimma', 0),
    'capturesByMember', jsonb_build_object('abid', 0, 'fardin', 0, 'neha', 0, 'mimma', 0),
    'rankings', '[]'::jsonb,
    'lastEvent', NULL
  );
$$;

-- -------------------------------------------------------------------------
-- 5. Server-Authoritative Multiplayer RPC Functions
-- -------------------------------------------------------------------------

-- 5a. Ensure the private Ludo room exists for a TRIPMATE 4 trip
CREATE OR REPLACE FUNCTION public.ludo_get_or_create_room(p_trip_id TEXT)
RETURNS public.ludo_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_room public.ludo_rooms;
BEGIN
  IF auth.uid() IS NULL OR NOT public.tm4_is_trip_member(p_trip_id) THEN
    RAISE EXCEPTION 'Unauthorized: only authorized TRIPMATE 4 members can access Ludo';
  END IF;

  INSERT INTO public.ludo_rooms (trip_id, room_name, room_status)
  VALUES (p_trip_id, 'TRIPMATE LUDO', 'open')
  ON CONFLICT (trip_id) DO NOTHING;

  SELECT * INTO v_room FROM public.ludo_rooms WHERE trip_id = p_trip_id;
  RETURN v_room;
END;
$$;

-- 5b. Create a new private match in the room (waiting lobby)
CREATE OR REPLACE FUNCTION public.ludo_create_match(
  p_trip_id TEXT,
  p_member_id TEXT,
  p_mode TEXT,
  p_turn_timer INT DEFAULT NULL
)
RETURNS public.ludo_matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_room public.ludo_rooms;
  v_existing public.ludo_matches;
  v_match public.ludo_matches;
  v_timer INT;
BEGIN
  IF v_uid IS NULL OR NOT public.tm4_is_trip_member(p_trip_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_member_id NOT IN ('abid', 'fardin', 'neha', 'mimma') THEN
    RAISE EXCEPTION 'Invalid member id';
  END IF;

  IF p_mode NOT IN ('classic', 'quick') THEN
    RAISE EXCEPTION 'Invalid game mode';
  END IF;

  -- Verify caller is bound to this member profile in tm4_trip_memberships
  IF NOT EXISTS (
    SELECT 1 FROM public.tm4_trip_memberships
    WHERE trip_id = p_trip_id AND user_id = v_uid AND member_id = p_member_id
  ) THEN
    RAISE EXCEPTION 'Profile mismatch: switch your active profile first';
  END IF;

  v_room := public.ludo_get_or_create_room(p_trip_id);

  -- Reuse an already waiting or active match so friends never split lobbies
  SELECT * INTO v_existing
  FROM public.ludo_matches
  WHERE room_id = v_room.id
    AND match_status IN ('waiting', 'active', 'paused')
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    RETURN v_existing;
  END IF;

  v_timer := COALESCE(
    GREATEST(10, LEAST(120, p_turn_timer)),
    CASE WHEN p_mode = 'quick' THEN 20 ELSE 45 END
  );

  INSERT INTO public.ludo_matches (
    room_id, trip_id, game_mode, match_status, host_member_id,
    current_player_id, current_turn_number, game_state
  ) VALUES (
    v_room.id, p_trip_id, p_mode, 'waiting', p_member_id,
    'abid', 1, public.ludo_build_initial_state(p_mode, v_timer)
  )
  RETURNING * INTO v_match;

  -- Host joins automatically
  INSERT INTO public.ludo_match_players (
    match_id, trip_id, user_id, member_id, player_color, ready_status, connection_status
  ) VALUES (
    v_match.id, p_trip_id, v_uid, p_member_id, public.ludo_player_color(p_member_id), true, 'online'
  );

  RETURN v_match;
END;
$$;

-- 5c. Join a match lobby (enforces private membership + anti-impersonation)
CREATE OR REPLACE FUNCTION public.ludo_join_match(
  p_match_id UUID,
  p_member_id TEXT
)
RETURNS public.ludo_match_players
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches;
  v_slot public.ludo_match_players;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.id IS NULL THEN
    RAISE EXCEPTION 'Match not found';
  END IF;

  IF NOT public.tm4_is_trip_member(v_match.trip_id) THEN
    RAISE EXCEPTION 'Unauthorized: not a TRIPMATE 4 member';
  END IF;

  IF p_member_id NOT IN ('abid', 'fardin', 'neha', 'mimma') THEN
    RAISE EXCEPTION 'Invalid member id';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tm4_trip_memberships
    WHERE trip_id = v_match.trip_id AND user_id = v_uid AND member_id = p_member_id
  ) THEN
    RAISE EXCEPTION 'Profile mismatch: switch your active profile first';
  END IF;

  SELECT * INTO v_slot
  FROM public.ludo_match_players
  WHERE match_id = p_match_id AND member_id = p_member_id
  FOR UPDATE;

  IF v_slot.id IS NOT NULL THEN
    IF v_slot.user_id <> v_uid THEN
      RAISE EXCEPTION 'This player seat is already occupied by another session';
    END IF;
    UPDATE public.ludo_match_players
    SET connection_status = 'online', last_heartbeat_at = now()
    WHERE id = v_slot.id
    RETURNING * INTO v_slot;
    RETURN v_slot;
  END IF;

  IF v_match.match_status <> 'waiting' THEN
    RAISE EXCEPTION 'Match already started';
  END IF;

  -- Ensure same user doesn't hijack two seats in one match
  IF EXISTS (
    SELECT 1 FROM public.ludo_match_players
    WHERE match_id = p_match_id AND user_id = v_uid AND member_id <> p_member_id
  ) THEN
    RAISE EXCEPTION 'Your device is already seated as another player in this match';
  END IF;

  INSERT INTO public.ludo_match_players (
    match_id, trip_id, user_id, member_id, player_color, ready_status, connection_status
  ) VALUES (
    p_match_id, v_match.trip_id, v_uid, p_member_id, public.ludo_player_color(p_member_id), false, 'online'
  )
  RETURNING * INTO v_slot;

  RETURN v_slot;
END;
$$;

-- 5d. Toggle player ready status
CREATE OR REPLACE FUNCTION public.ludo_set_ready(
  p_match_id UUID,
  p_member_id TEXT,
  p_ready BOOLEAN
)
RETURNS public.ludo_match_players
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_slot public.ludo_match_players;
BEGIN
  SELECT * INTO v_slot
  FROM public.ludo_match_players
  WHERE match_id = p_match_id AND member_id = p_member_id
  FOR UPDATE;

  IF v_slot.id IS NULL OR v_slot.user_id <> v_uid THEN
    RAISE EXCEPTION 'Unauthorized: cannot change another player ready status';
  END IF;

  UPDATE public.ludo_match_players
  SET ready_status = p_ready, connection_status = 'online', last_heartbeat_at = now()
  WHERE id = v_slot.id
  RETURNING * INTO v_slot;

  RETURN v_slot;
END;
$$;

-- 5e. Switch waiting lobby mode (host only)
CREATE OR REPLACE FUNCTION public.ludo_set_match_mode(
  p_match_id UUID,
  p_member_id TEXT,
  p_mode TEXT,
  p_turn_timer INT DEFAULT NULL
)
RETURNS public.ludo_matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches;
  v_timer INT;
BEGIN
  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.id IS NULL OR v_match.match_status <> 'waiting' THEN
    RAISE EXCEPTION 'Cannot change mode after match starts';
  END IF;
  IF v_match.host_member_id <> p_member_id THEN
    RAISE EXCEPTION 'Only the match host can change game mode';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.ludo_match_players
    WHERE match_id = p_match_id AND member_id = p_member_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_mode NOT IN ('classic', 'quick') THEN
    RAISE EXCEPTION 'Invalid mode';
  END IF;

  v_timer := COALESCE(
    GREATEST(10, LEAST(120, p_turn_timer)),
    CASE WHEN p_mode = 'quick' THEN 20 ELSE 45 END
  );

  UPDATE public.ludo_matches
  SET game_mode = p_mode,
      game_state = public.ludo_build_initial_state(p_mode, v_timer),
      updated_at = now()
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  RETURN v_match;
END;
$$;

-- 5f. Start match (strictly requires all 4 authorized players joined & ready!)
CREATE OR REPLACE FUNCTION public.ludo_start_match(
  p_match_id UUID,
  p_member_id TEXT,
  p_action_id TEXT
)
RETURNS public.ludo_matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches;
  v_ready_count INT;
  v_state JSONB;
  v_timer INT;
BEGIN
  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.id IS NULL THEN
    RAISE EXCEPTION 'Match not found';
  END IF;
  IF v_match.match_status <> 'waiting' THEN
    RAISE EXCEPTION 'Match already started or finished';
  END IF;
  IF v_match.host_member_id <> p_member_id THEN
    RAISE EXCEPTION 'Only the host can start the match';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.ludo_match_players
    WHERE match_id = p_match_id AND member_id = p_member_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Idempotency check
  IF EXISTS (SELECT 1 FROM public.ludo_actions WHERE match_id = p_match_id AND action_id = p_action_id) THEN
    RETURN v_match;
  END IF;

  SELECT COUNT(*) INTO v_ready_count
  FROM public.ludo_match_players
  WHERE match_id = p_match_id AND ready_status = true;

  IF v_ready_count <> 4 THEN
    RAISE EXCEPTION 'All 4 players (Abid, Fardin, Neha, Mimma) must join and be Ready to start';
  END IF;

  v_timer := COALESCE((v_match.game_state ->> 'turnTimerSeconds')::int, CASE WHEN v_match.game_mode = 'quick' THEN 20 ELSE 45 END);
  v_state := jsonb_set(
    v_match.game_state,
    '{turnDeadlineAt}',
    to_jsonb((now() + make_interval(secs => v_timer))::text)
  );
  v_state := jsonb_set(v_state, '{eventSeq}', to_jsonb(1));
  v_state := jsonb_set(
    v_state,
    '{lastEvent}',
    jsonb_build_object(
      'type', 'match_started',
      'memberId', 'abid',
      'at', now()::text,
      'seq', 1
    )
  );

  UPDATE public.ludo_matches
  SET match_status = 'active',
      current_player_id = 'abid',
      current_turn_number = 1,
      game_state = v_state,
      started_at = now(),
      updated_at = now()
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  UPDATE public.ludo_rooms SET room_status = 'in_match', updated_at = now() WHERE id = v_match.room_id;

  INSERT INTO public.ludo_actions (match_id, trip_id, user_id, member_id, action_id, action_type, action_payload)
  VALUES (p_match_id, v_match.trip_id, v_uid, p_member_id, p_action_id, 'start_match', jsonb_build_object('mode', v_match.game_mode));

  RETURN v_match;
END;
$$;

-- 5g. Server-Authoritative Dice Roll (CSPRNG, anti-cheat, idempotent)
CREATE OR REPLACE FUNCTION public.ludo_roll_dice(
  p_match_id UUID,
  p_member_id TEXT,
  p_action_id TEXT
)
RETURNS public.ludo_matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches;
  v_state JSONB;
  v_dice INT;
  v_dice_seq INT;
  v_event_seq INT;
  v_sixes INT;
  v_legal JSONB;
  v_next_member TEXT;
  v_timer INT;
  v_next_turn INT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.id IS NULL THEN
    RAISE EXCEPTION 'Match not found';
  END IF;

  IF NOT public.tm4_is_trip_member(v_match.trip_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Idempotency: return current state if already processed
  IF EXISTS (SELECT 1 FROM public.ludo_actions WHERE match_id = p_match_id AND action_id = p_action_id) THEN
    RETURN v_match;
  END IF;

  IF v_match.match_status <> 'active' THEN
    RAISE EXCEPTION 'Match is not active';
  END IF;

  IF v_match.current_player_id <> p_member_id THEN
    RAISE EXCEPTION 'Not your turn';
  END IF;

  -- Strict ownership check: caller UID must own this member's seat!
  IF NOT EXISTS (
    SELECT 1 FROM public.ludo_match_players
    WHERE match_id = p_match_id AND member_id = p_member_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Unauthorized: cannot roll for another player';
  END IF;

  v_state := v_match.game_state;
  IF (v_state ->> 'turnPhase') <> 'roll' THEN
    RAISE EXCEPTION 'Dice already rolled this turn — select a token to move';
  END IF;

  -- Cryptographically secure server-side dice roll (1..6)
  v_dice := public.ludo_crypto_roll_die();
  v_dice_seq := COALESCE((v_state ->> 'diceSeq')::int, 0) + 1;
  v_event_seq := COALESCE((v_state ->> 'eventSeq')::int, 0) + 1;
  v_sixes := COALESCE((v_state ->> 'consecutiveSixes')::int, 0);
  v_timer := COALESCE((v_state ->> 'turnTimerSeconds')::int, 45);
  v_next_turn := v_match.current_turn_number;

  IF v_dice = 6 THEN
    v_sixes := v_sixes + 1;
  ELSE
    v_sixes := 0;
  END IF;

  -- Three consecutive 6s voids turn (classic anti-loop rule)
  IF v_sixes >= 3 THEN
    v_next_member := public.ludo_next_turn_member(p_member_id);
    v_state := v_state || jsonb_build_object(
      'turnPhase', 'roll',
      'diceValue', v_dice,
      'diceSeq', v_dice_seq,
      'consecutiveSixes', 0,
      'legalTokenIndices', '[]'::jsonb,
      'turnDeadlineAt', (now() + make_interval(secs => v_timer))::text,
      'eventSeq', v_event_seq,
      'lastEvent', jsonb_build_object(
        'type', 'three_sixes',
        'memberId', p_member_id,
        'dice', v_dice,
        'at', now()::text,
        'seq', v_event_seq
      )
    );
    v_next_turn := v_next_turn + 1;
  ELSE
    v_legal := public.ludo_compute_legal_tokens(p_member_id, v_state -> 'tokens', v_dice, v_match.game_mode);

    IF jsonb_array_length(v_legal) = 0 THEN
      -- No legal move: pass turn immediately (keep diceValue visible for animation)
      v_next_member := public.ludo_next_turn_member(p_member_id);
      v_state := v_state || jsonb_build_object(
        'turnPhase', 'roll',
        'diceValue', v_dice,
        'diceSeq', v_dice_seq,
        'consecutiveSixes', 0,
        'legalTokenIndices', '[]'::jsonb,
        'turnDeadlineAt', (now() + make_interval(secs => v_timer))::text,
        'eventSeq', v_event_seq,
        'lastEvent', jsonb_build_object(
          'type', 'turn_passed',
          'memberId', p_member_id,
          'dice', v_dice,
          'at', now()::text,
          'seq', v_event_seq
        )
      );
      v_next_turn := v_next_turn + 1;
    ELSE
      -- Player must choose one of the legal tokens
      v_next_member := p_member_id;
      v_state := v_state || jsonb_build_object(
        'turnPhase', 'move',
        'diceValue', v_dice,
        'diceSeq', v_dice_seq,
        'consecutiveSixes', v_sixes,
        'legalTokenIndices', v_legal,
        'turnDeadlineAt', (now() + make_interval(secs => v_timer))::text,
        'eventSeq', v_event_seq,
        'lastEvent', jsonb_build_object(
          'type', 'dice_rolled',
          'memberId', p_member_id,
          'dice', v_dice,
          'at', now()::text,
          'seq', v_event_seq
        )
      );
    END IF;
  END IF;

  UPDATE public.ludo_matches
  SET current_player_id = v_next_member,
      current_turn_number = v_next_turn,
      game_state = v_state,
      updated_at = now()
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  INSERT INTO public.ludo_actions (match_id, trip_id, user_id, member_id, action_id, action_type, action_payload)
  VALUES (
    p_match_id, v_match.trip_id, v_uid, p_member_id, p_action_id, 'roll_dice',
    jsonb_build_object('dice', v_dice, 'nextPlayer', v_next_member, 'threeSixes', (v_sixes >= 3))
  );

  RETURN v_match;
END;
$$;

-- 5h. Server-Authoritative Token Move (validates ownership, rules, captures, win & stats)
CREATE OR REPLACE FUNCTION public.ludo_move_token(
  p_match_id UUID,
  p_member_id TEXT,
  p_token_index INT,
  p_action_id TEXT
)
RETURNS public.ludo_matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches;
  v_state JSONB;
  v_tokens JSONB;
  v_my_tokens JSONB;
  v_dice INT;
  v_from INT;
  v_to INT;
  v_dest_track INT;
  v_opp TEXT;
  v_opp_tokens JSONB;
  v_opp_pos INT;
  v_opp_track INT;
  v_captured JSONB := '[]'::jsonb;
  v_cap_count INT := 0;
  v_finished_token BOOLEAN := false;
  v_finished_count INT := 0;
  v_win_target INT;
  v_won BOOLEAN := false;
  v_extra_turn BOOLEAN := false;
  v_next_member TEXT;
  v_next_turn INT;
  v_event_seq INT;
  v_move_count INT;
  v_move_counts JSONB;
  v_cap_counts JSONB;
  v_timer INT;
  v_legal JSONB;
  v_i INT;
  v_event_type TEXT;
  v_rankings JSONB;
  v_all_members TEXT[] := ARRAY['abid', 'mimma', 'neha', 'fardin'];
  v_m TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.id IS NULL THEN
    RAISE EXCEPTION 'Match not found';
  END IF;
  IF NOT public.tm4_is_trip_member(v_match.trip_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Idempotency check
  IF EXISTS (SELECT 1 FROM public.ludo_actions WHERE match_id = p_match_id AND action_id = p_action_id) THEN
    RETURN v_match;
  END IF;

  IF v_match.match_status <> 'active' THEN
    RAISE EXCEPTION 'Match is not active';
  END IF;
  IF v_match.current_player_id <> p_member_id THEN
    RAISE EXCEPTION 'Not your turn';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.ludo_match_players
    WHERE match_id = p_match_id AND member_id = p_member_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Unauthorized: cannot move another player token';
  END IF;
  IF p_token_index < 0 OR p_token_index > 3 THEN
    RAISE EXCEPTION 'Invalid token index';
  END IF;

  v_state := v_match.game_state;
  IF (v_state ->> 'turnPhase') <> 'move' THEN
    RAISE EXCEPTION 'Roll the dice first';
  END IF;

  v_dice := (v_state ->> 'diceValue')::int;
  v_tokens := v_state -> 'tokens';
  v_legal := public.ludo_compute_legal_tokens(p_member_id, v_tokens, v_dice, v_match.game_mode);

  IF NOT (v_legal @> to_jsonb(p_token_index)) THEN
    RAISE EXCEPTION 'Illegal token move';
  END IF;

  v_my_tokens := v_tokens -> p_member_id;
  v_from := (v_my_tokens ->> p_token_index)::int;
  v_to := CASE WHEN v_from = -1 THEN 0 ELSE v_from + v_dice END;
  v_my_tokens := jsonb_set(v_my_tokens, ARRAY[p_token_index::text], to_jsonb(v_to));
  v_tokens := jsonb_set(v_tokens, ARRAY[p_member_id], v_my_tokens);

  -- Capture logic strictly on non-safe outer track squares (0..50)
  IF v_to >= 0 AND v_to <= 50 THEN
    v_dest_track := (public.ludo_start_track_index(p_member_id) + v_to) % 52;
    IF NOT public.ludo_is_safe_track(v_dest_track) THEN
      FOREACH v_opp IN ARRAY v_all_members LOOP
        IF v_opp = p_member_id THEN
          CONTINUE;
        END IF;
        v_opp_tokens := v_tokens -> v_opp;
        FOR v_i IN 0..3 LOOP
          v_opp_pos := (v_opp_tokens ->> v_i)::int;
          IF v_opp_pos >= 0 AND v_opp_pos <= 50 THEN
            v_opp_track := (public.ludo_start_track_index(v_opp) + v_opp_pos) % 52;
            IF v_opp_track = v_dest_track THEN
              v_opp_tokens := jsonb_set(v_opp_tokens, ARRAY[v_i::text], to_jsonb(-1));
              v_captured := v_captured || jsonb_build_object(
                'memberId', v_opp,
                'tokenIndex', v_i,
                'trackIndex', v_dest_track
              );
              v_cap_count := v_cap_count + 1;
            END IF;
          END IF;
        END LOOP;
        v_tokens := jsonb_set(v_tokens, ARRAY[v_opp], v_opp_tokens);
      END LOOP;
    END IF;
  END IF;

  v_finished_token := (v_to = 56);
  FOR v_i IN 0..3 LOOP
    IF (v_my_tokens ->> v_i)::int = 56 THEN
      v_finished_count := v_finished_count + 1;
    END IF;
  END LOOP;

  v_win_target := COALESCE((v_state ->> 'winTargetTokens')::int, CASE WHEN v_match.game_mode = 'quick' THEN 2 ELSE 4 END);
  v_won := (v_finished_count >= v_win_target);

  v_move_count := COALESCE((v_state ->> 'moveCount')::int, 0) + 1;
  v_event_seq := COALESCE((v_state ->> 'eventSeq')::int, 0) + 1;
  v_move_counts := COALESCE(v_state -> 'moveCountsByMember', jsonb_build_object('abid', 0, 'fardin', 0, 'neha', 0, 'mimma', 0));
  v_move_counts := jsonb_set(v_move_counts, ARRAY[p_member_id], to_jsonb(COALESCE((v_move_counts ->> p_member_id)::int, 0) + 1));

  v_cap_counts := COALESCE(v_state -> 'capturesByMember', jsonb_build_object('abid', 0, 'fardin', 0, 'neha', 0, 'mimma', 0));
  IF v_cap_count > 0 THEN
    v_cap_counts := jsonb_set(v_cap_counts, ARRAY[p_member_id], to_jsonb(COALESCE((v_cap_counts ->> p_member_id)::int, 0) + v_cap_count));
  END IF;

  v_event_type := CASE
    WHEN v_won THEN 'match_won'
    WHEN v_finished_token THEN 'token_finished'
    WHEN v_cap_count > 0 THEN 'token_captured'
    WHEN v_from = -1 THEN 'token_entered'
    ELSE 'token_moved'
  END;

  v_timer := COALESCE((v_state ->> 'turnTimerSeconds')::int, 45);
  v_extra_turn := (NOT v_won) AND (v_dice = 6 OR v_cap_count > 0 OR v_finished_token);
  v_next_turn := v_match.current_turn_number;

  IF v_won THEN
    v_next_member := p_member_id;
    -- Compute final rankings by finished count DESC, then progress sum DESC
    SELECT COALESCE(jsonb_agg(r.mid ORDER BY r.fin DESC, r.prog DESC), '[]'::jsonb)
    INTO v_rankings
    FROM (
      SELECT
        m AS mid,
        (
          SELECT COUNT(*)
          FROM jsonb_array_elements_text(v_tokens -> m) AS elem(val)
          WHERE elem.val::int = 56
        ) AS fin,
        (
          SELECT COALESCE(SUM(CASE WHEN elem.val::int < 0 THEN 0 ELSE elem.val::int + 1 END), 0)
          FROM jsonb_array_elements_text(v_tokens -> m) AS elem(val)
        ) AS prog
      FROM unnest(v_all_members) AS m
    ) r;
  ELSIF v_extra_turn THEN
    v_next_member := p_member_id;
  ELSE
    v_next_member := public.ludo_next_turn_member(p_member_id);
    v_next_turn := v_next_turn + 1;
  END IF;

  v_state := v_state || jsonb_build_object(
    'tokens', v_tokens,
    'turnPhase', 'roll',
    'legalTokenIndices', '[]'::jsonb,
    'consecutiveSixes', CASE WHEN v_dice = 6 AND NOT v_won THEN COALESCE((v_state ->> 'consecutiveSixes')::int, 0) ELSE 0 END,
    'turnDeadlineAt', CASE WHEN v_won THEN NULL ELSE (now() + make_interval(secs => v_timer))::text END,
    'moveCount', v_move_count,
    'eventSeq', v_event_seq,
    'moveCountsByMember', v_move_counts,
    'capturesByMember', v_cap_counts,
    'rankings', CASE WHEN v_won THEN v_rankings ELSE '[]'::jsonb END,
    'lastEvent', jsonb_build_object(
      'type', v_event_type,
      'memberId', p_member_id,
      'tokenIndex', p_token_index,
      'fromProgress', v_from,
      'toProgress', v_to,
      'dice', v_dice,
      'captured', v_captured,
      'at', now()::text,
      'seq', v_event_seq
    )
  );

  UPDATE public.ludo_matches
  SET match_status = CASE WHEN v_won THEN 'finished' ELSE 'active' END,
      winner_id = CASE WHEN v_won THEN p_member_id ELSE NULL END,
      finished_at = CASE WHEN v_won THEN now() ELSE NULL END,
      current_player_id = v_next_member,
      current_turn_number = v_next_turn,
      game_state = v_state,
      stats_recorded = CASE WHEN v_won THEN true ELSE stats_recorded END,
      updated_at = now()
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  -- Record player statistics atomically ONCE per finished match
  IF v_won THEN
    UPDATE public.ludo_rooms SET room_status = 'open', updated_at = now() WHERE id = v_match.room_id;

    FOREACH v_m IN ARRAY v_all_members LOOP
      INSERT INTO public.ludo_statistics (
        trip_id, member_id, total_matches, total_wins, total_losses, classic_wins, quick_wins, total_captures, updated_at
      ) VALUES (
        v_match.trip_id,
        v_m,
        1,
        CASE WHEN v_m = p_member_id THEN 1 ELSE 0 END,
        CASE WHEN v_m = p_member_id THEN 0 ELSE 1 END,
        CASE WHEN v_m = p_member_id AND v_match.game_mode = 'classic' THEN 1 ELSE 0 END,
        CASE WHEN v_m = p_member_id AND v_match.game_mode = 'quick' THEN 1 ELSE 0 END,
        COALESCE((v_cap_counts ->> v_m)::int, 0),
        now()
      )
      ON CONFLICT (trip_id, member_id) DO UPDATE SET
        total_matches = public.ludo_statistics.total_matches + 1,
        total_wins = public.ludo_statistics.total_wins + EXCLUDED.total_wins,
        total_losses = public.ludo_statistics.total_losses + EXCLUDED.total_losses,
        classic_wins = public.ludo_statistics.classic_wins + EXCLUDED.classic_wins,
        quick_wins = public.ludo_statistics.quick_wins + EXCLUDED.quick_wins,
        total_captures = public.ludo_statistics.total_captures + EXCLUDED.total_captures,
        updated_at = now();
    END LOOP;
  END IF;

  INSERT INTO public.ludo_actions (match_id, trip_id, user_id, member_id, action_id, action_type, action_payload)
  VALUES (
    p_match_id, v_match.trip_id, v_uid, p_member_id, p_action_id, 'move_token',
    jsonb_build_object(
      'tokenIndex', p_token_index, 'from', v_from, 'to', v_to,
      'dice', v_dice, 'captured', v_captured, 'won', v_won
    )
  );

  RETURN v_match;
END;
$$;

-- 5i. Server-Verified Turn Timeout Auto-Pass
CREATE OR REPLACE FUNCTION public.ludo_pass_timeout(
  p_match_id UUID,
  p_member_id TEXT,
  p_action_id TEXT
)
RETURNS public.ludo_matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches;
  v_state JSONB;
  v_deadline TIMESTAMPTZ;
  v_next_member TEXT;
  v_timer INT;
  v_event_seq INT;
  v_timed_out_player TEXT;
BEGIN
  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.id IS NULL OR v_match.match_status <> 'active' THEN
    RETURN v_match;
  END IF;
  IF NOT public.tm4_is_trip_member(v_match.trip_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF EXISTS (SELECT 1 FROM public.ludo_actions WHERE match_id = p_match_id AND action_id = p_action_id) THEN
    RETURN v_match;
  END IF;

  v_state := v_match.game_state;
  IF v_state ->> 'turnDeadlineAt' IS NULL THEN
    RETURN v_match;
  END IF;

  v_deadline := (v_state ->> 'turnDeadlineAt')::timestamptz;
  IF now() < v_deadline + interval '1 second' THEN
    -- Not actually expired yet on server clock
    RETURN v_match;
  END IF;

  v_timed_out_player := v_match.current_player_id;
  v_next_member := public.ludo_next_turn_member(v_timed_out_player);
  v_timer := COALESCE((v_state ->> 'turnTimerSeconds')::int, 45);
  v_event_seq := COALESCE((v_state ->> 'eventSeq')::int, 0) + 1;

  v_state := v_state || jsonb_build_object(
    'turnPhase', 'roll',
    'consecutiveSixes', 0,
    'legalTokenIndices', '[]'::jsonb,
    'turnDeadlineAt', (now() + make_interval(secs => v_timer))::text,
    'eventSeq', v_event_seq,
    'lastEvent', jsonb_build_object(
      'type', 'turn_timeout',
      'memberId', v_timed_out_player,
      'at', now()::text,
      'seq', v_event_seq
    )
  );

  UPDATE public.ludo_matches
  SET current_player_id = v_next_member,
      current_turn_number = current_turn_number + 1,
      game_state = v_state,
      updated_at = now()
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  INSERT INTO public.ludo_actions (match_id, trip_id, user_id, member_id, action_id, action_type, action_payload)
  VALUES (
    p_match_id, v_match.trip_id, v_uid, p_member_id, p_action_id, 'turn_timeout',
    jsonb_build_object('timedOutPlayer', v_timed_out_player, 'nextPlayer', v_next_member)
  );

  RETURN v_match;
END;
$$;

-- 5j. Player Presence Heartbeat (online / reconnecting / offline)
CREATE OR REPLACE FUNCTION public.ludo_heartbeat(
  p_match_id UUID,
  p_member_id TEXT,
  p_status TEXT DEFAULT 'online'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_status NOT IN ('online', 'reconnecting', 'offline') THEN
    RETURN;
  END IF;
  UPDATE public.ludo_match_players
  SET connection_status = p_status,
      last_heartbeat_at = now()
  WHERE match_id = p_match_id
    AND member_id = p_member_id
    AND user_id = auth.uid();
END;
$$;

-- 5k. Private In-Game Reaction / Emote
CREATE OR REPLACE FUNCTION public.ludo_send_emote(
  p_match_id UUID,
  p_member_id TEXT,
  p_emoji TEXT,
  p_text TEXT,
  p_action_id TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches;
  v_event_seq INT;
  v_state JSONB;
BEGIN
  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.id IS NULL OR NOT public.tm4_is_trip_member(v_match.trip_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.ludo_match_players
    WHERE match_id = p_match_id AND member_id = p_member_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF EXISTS (SELECT 1 FROM public.ludo_actions WHERE match_id = p_match_id AND action_id = p_action_id) THEN
    RETURN;
  END IF;

  v_state := v_match.game_state;
  v_event_seq := COALESCE((v_state ->> 'eventSeq')::int, 0) + 1;
  v_state := v_state || jsonb_build_object(
    'eventSeq', v_event_seq,
    'lastEvent', jsonb_build_object(
      'type', 'emote',
      'memberId', p_member_id,
      'emoteEmoji', left(p_emoji, 8),
      'emoteText', left(p_text, 40),
      'at', now()::text,
      'seq', v_event_seq
    )
  );

  UPDATE public.ludo_matches SET game_state = v_state, updated_at = now() WHERE id = p_match_id;

  INSERT INTO public.ludo_actions (match_id, trip_id, user_id, member_id, action_id, action_type, action_payload)
  VALUES (p_match_id, v_match.trip_id, v_uid, p_member_id, p_action_id, 'emote', jsonb_build_object('emoji', left(p_emoji, 8), 'text', left(p_text, 40)));
END;
$$;

-- 5l. Close/abandon a stalled waiting lobby so host can start a fresh match
CREATE OR REPLACE FUNCTION public.ludo_abandon_match(
  p_match_id UUID,
  p_member_id TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match public.ludo_matches;
BEGIN
  SELECT * INTO v_match FROM public.ludo_matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.id IS NULL THEN
    RETURN;
  END IF;
  IF NOT public.tm4_is_trip_member(v_match.trip_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF v_match.host_member_id <> p_member_id THEN
    RAISE EXCEPTION 'Only the match host can close this match';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.tm4_trip_memberships
    WHERE trip_id = v_match.trip_id AND user_id = v_uid AND member_id = p_member_id
  ) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  UPDATE public.ludo_matches SET match_status = 'abandoned', updated_at = now() WHERE id = p_match_id;
  UPDATE public.ludo_rooms SET room_status = 'open', updated_at = now() WHERE id = v_match.room_id;
END;
$$;

-- -------------------------------------------------------------------------
-- 6. Grants (SELECT only on tables; EXECUTE on validated RPCs)
-- -------------------------------------------------------------------------
GRANT SELECT ON public.ludo_rooms TO authenticated;
GRANT SELECT ON public.ludo_matches TO authenticated;
GRANT SELECT ON public.ludo_match_players TO authenticated;
GRANT SELECT ON public.ludo_actions TO authenticated;
GRANT SELECT ON public.ludo_statistics TO authenticated;

GRANT EXECUTE ON FUNCTION public.ludo_get_or_create_room(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_create_match(TEXT, TEXT, TEXT, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_join_match(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_set_ready(UUID, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_set_match_mode(UUID, TEXT, TEXT, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_start_match(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_roll_dice(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_move_token(UUID, TEXT, INT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_pass_timeout(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_heartbeat(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_send_emote(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ludo_abandon_match(UUID, TEXT) TO authenticated;

-- -------------------------------------------------------------------------
-- 7. Enable Supabase Realtime on Ludo tables (additive, idempotent)
-- -------------------------------------------------------------------------
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.ludo_rooms;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.ludo_matches;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.ludo_match_players;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.ludo_statistics;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

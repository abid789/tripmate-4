import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseClient, ensureSupabaseSession } from '../services/supabase';
import type { MemberId } from '../types/tripmate';
import type {
  LudoConnectionStatus,
  LudoGameState,
  LudoMatch,
  LudoMatchPlayer,
  LudoMode,
  LudoPlayerStat,
  LudoRoom
} from './ludoTypes';
import { LUDO_TURN_ORDER } from './ludoBoard';

function requireClient() {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('ক্লাউড সিঙ্ক (Supabase) কনফিগার করা নেই।');
  return sb;
}

export function newLudoActionId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

function mapRoom(row: Record<string, unknown>): LudoRoom {
  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    roomName: String(row.room_name ?? 'TRIPMATE LUDO'),
    roomStatus: (row.room_status as LudoRoom['roomStatus']) ?? 'open',
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}

function mapMatch(row: Record<string, unknown>): LudoMatch {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    gameMode: row.game_mode as LudoMode,
    matchStatus: row.match_status as LudoMatch['matchStatus'],
    hostMemberId: row.host_member_id as MemberId,
    currentPlayerId: (row.current_player_id as MemberId | null) ?? null,
    currentTurnNumber: Number(row.current_turn_number ?? 1),
    gameState: row.game_state as LudoGameState,
    winnerId: (row.winner_id as MemberId | null) ?? null,
    startedAt: row.started_at ? String(row.started_at) : null,
    finishedAt: row.finished_at ? String(row.finished_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}

function mapMatchPlayer(row: Record<string, unknown>): LudoMatchPlayer {
  return {
    id: String(row.id),
    matchId: String(row.match_id),
    userId: String(row.user_id),
    memberId: row.member_id as MemberId,
    playerColor: row.player_color as LudoMatchPlayer['playerColor'],
    readyStatus: Boolean(row.ready_status),
    connectionStatus: (row.connection_status as LudoConnectionStatus) ?? 'online',
    lastHeartbeatAt: String(row.last_heartbeat_at),
    joinedAt: String(row.joined_at)
  };
}

/** Ensure caller's auth UID is mapped to their currently selected TRIPMATE 4 profile. */
export async function syncCallerMembership(inviteCode: string, memberId: MemberId): Promise<void> {
  const sb = requireClient();
  await ensureSupabaseSession();
  const { error } = await sb.rpc('tm4_join_trip_with_code', {
    p_invite_code: inviteCode.trim().toUpperCase(),
    p_member_id: memberId
  });
  if (error) throw error;
}

export async function getOrCreateLudoRoom(tripId: string): Promise<LudoRoom> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('ludo_get_or_create_room', { p_trip_id: tripId });
  if (error) throw error;
  return mapRoom(data as Record<string, unknown>);
}

export async function fetchLudoSnapshot(tripId: string): Promise<{
  room: LudoRoom;
  activeMatch: LudoMatch | null;
  players: LudoMatchPlayer[];
  history: LudoMatch[];
  stats: LudoPlayerStat[];
}> {
  const sb = requireClient();
  const room = await getOrCreateLudoRoom(tripId);

  const [activeRes, historyRes, statsRes] = await Promise.all([
    sb
      .from('ludo_matches')
      .select('*')
      .eq('room_id', room.id)
      .in('match_status', ['waiting', 'active', 'paused'])
      .order('created_at', { ascending: false })
      .limit(1),
    sb
      .from('ludo_matches')
      .select('*')
      .eq('room_id', room.id)
      .eq('match_status', 'finished')
      .order('finished_at', { ascending: false })
      .limit(20),
    sb.from('ludo_statistics').select('*').eq('trip_id', tripId)
  ]);

  if (activeRes.error) throw activeRes.error;
  if (historyRes.error) throw historyRes.error;
  if (statsRes.error) throw statsRes.error;

  const activeMatch = activeRes.data?.[0] ? mapMatch(activeRes.data[0] as Record<string, unknown>) : null;
  let players: LudoMatchPlayer[] = [];
  if (activeMatch) {
    const pRes = await sb
      .from('ludo_match_players')
      .select('*')
      .eq('match_id', activeMatch.id)
      .order('joined_at', { ascending: true });
    if (pRes.error) throw pRes.error;
    players = (pRes.data ?? []).map((r) => mapMatchPlayer(r as Record<string, unknown>));
  }

  const statMap = new Map<MemberId, LudoPlayerStat>();
  for (const m of LUDO_TURN_ORDER) {
    statMap.set(m, {
      memberId: m,
      totalMatches: 0,
      totalWins: 0,
      totalLosses: 0,
      winPercentage: 0,
      classicWins: 0,
      quickWins: 0,
      totalCaptures: 0
    });
  }
  for (const raw of statsRes.data ?? []) {
    const r = raw as Record<string, unknown>;
    const memberId = r.member_id as MemberId;
    const total = Number(r.total_matches ?? 0);
    const wins = Number(r.total_wins ?? 0);
    statMap.set(memberId, {
      memberId,
      totalMatches: total,
      totalWins: wins,
      totalLosses: Number(r.total_losses ?? 0),
      winPercentage: total > 0 ? Math.round((wins / total) * 100) : 0,
      classicWins: Number(r.classic_wins ?? 0),
      quickWins: Number(r.quick_wins ?? 0),
      totalCaptures: Number(r.total_captures ?? 0)
    });
  }

  return {
    room,
    activeMatch,
    players,
    history: (historyRes.data ?? []).map((r) => mapMatch(r as Record<string, unknown>)),
    stats: Array.from(statMap.values())
  };
}

export async function createLudoMatch(
  tripId: string,
  memberId: MemberId,
  mode: LudoMode,
  turnTimer?: number
): Promise<LudoMatch> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('ludo_create_match', {
    p_trip_id: tripId,
    p_member_id: memberId,
    p_mode: mode,
    p_turn_timer: turnTimer ?? null
  });
  if (error) throw error;
  return mapMatch(data as Record<string, unknown>);
}

export async function joinLudoMatch(matchId: string, memberId: MemberId): Promise<LudoMatchPlayer> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('ludo_join_match', {
    p_match_id: matchId,
    p_member_id: memberId
  });
  if (error) throw error;
  return mapMatchPlayer(data as Record<string, unknown>);
}

export async function setLudoReady(matchId: string, memberId: MemberId, ready: boolean): Promise<LudoMatchPlayer> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('ludo_set_ready', {
    p_match_id: matchId,
    p_member_id: memberId,
    p_ready: ready
  });
  if (error) throw error;
  return mapMatchPlayer(data as Record<string, unknown>);
}

export async function setLudoMatchMode(
  matchId: string,
  memberId: MemberId,
  mode: LudoMode,
  turnTimer?: number
): Promise<LudoMatch> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('ludo_set_match_mode', {
    p_match_id: matchId,
    p_member_id: memberId,
    p_mode: mode,
    p_turn_timer: turnTimer ?? null
  });
  if (error) throw error;
  return mapMatch(data as Record<string, unknown>);
}

export async function startLudoMatch(matchId: string, memberId: MemberId): Promise<LudoMatch> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('ludo_start_match', {
    p_match_id: matchId,
    p_member_id: memberId,
    p_action_id: newLudoActionId('start')
  });
  if (error) throw error;
  return mapMatch(data as Record<string, unknown>);
}

export async function rollLudoDice(matchId: string, memberId: MemberId): Promise<LudoMatch> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('ludo_roll_dice', {
    p_match_id: matchId,
    p_member_id: memberId,
    p_action_id: newLudoActionId('roll')
  });
  if (error) throw error;
  return mapMatch(data as Record<string, unknown>);
}

export async function moveLudoToken(matchId: string, memberId: MemberId, tokenIndex: number): Promise<LudoMatch> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('ludo_move_token', {
    p_match_id: matchId,
    p_member_id: memberId,
    p_token_index: tokenIndex,
    p_action_id: newLudoActionId('move')
  });
  if (error) throw error;
  return mapMatch(data as Record<string, unknown>);
}

export async function triggerLudoTimeout(matchId: string, memberId: MemberId): Promise<LudoMatch | null> {
  const sb = requireClient();
  const { data, error } = await sb.rpc('ludo_pass_timeout', {
    p_match_id: matchId,
    p_member_id: memberId,
    p_action_id: newLudoActionId('timeout')
  });
  if (error) return null;
  return data ? mapMatch(data as Record<string, unknown>) : null;
}

export async function sendLudoHeartbeat(
  matchId: string,
  memberId: MemberId,
  status: LudoConnectionStatus = 'online'
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.rpc('ludo_heartbeat', {
    p_match_id: matchId,
    p_member_id: memberId,
    p_status: status
  });
}

export async function sendLudoEmote(
  matchId: string,
  memberId: MemberId,
  emoji: string,
  text: string
): Promise<void> {
  const sb = requireClient();
  const { error } = await sb.rpc('ludo_send_emote', {
    p_match_id: matchId,
    p_member_id: memberId,
    p_emoji: emoji,
    p_text: text,
    p_action_id: newLudoActionId('emote')
  });
  if (error) throw error;
}

export async function abandonLudoMatch(matchId: string, memberId: MemberId): Promise<void> {
  const sb = requireClient();
  const { error } = await sb.rpc('ludo_abandon_match', {
    p_match_id: matchId,
    p_member_id: memberId
  });
  if (error) throw error;
}

export function subscribeLudoRealtime(
  tripId: string,
  handlers: {
    onMatchChange: (match: LudoMatch) => void;
    onPlayerChange: (player: LudoMatchPlayer) => void;
    onStatsChange: () => void;
  }
): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  const channel: RealtimeChannel = sb
    .channel(`ludo-${tripId}-${Date.now()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ludo_matches', filter: `trip_id=eq.${tripId}` },
      (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          handlers.onMatchChange(mapMatch(payload.new as Record<string, unknown>));
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ludo_match_players', filter: `trip_id=eq.${tripId}` },
      (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          handlers.onPlayerChange(mapMatchPlayer(payload.new as Record<string, unknown>));
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ludo_statistics', filter: `trip_id=eq.${tripId}` },
      () => {
        handlers.onStatsChange();
      }
    )
    .subscribe();

  return () => {
    sb.removeChannel(channel).catch(() => {});
  };
}

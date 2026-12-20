import type { MemberId } from '../types/tripmate';

export type LudoColor = 'red' | 'blue' | 'green' | 'yellow';
export type LudoMode = 'classic' | 'quick';
export type LudoMatchStatus = 'waiting' | 'active' | 'paused' | 'finished' | 'abandoned';
export type LudoConnectionStatus = 'online' | 'reconnecting' | 'offline';

export interface LudoPlayerMeta {
  memberId: MemberId;
  color: LudoColor;
  name: string;
  bnName: string;
  boardPosition: 'bottom-right' | 'top-right' | 'top-left' | 'bottom-left';
  hex: string;
  lightHex: string;
  darkHex: string;
  startTrackIndex: number;
  homeLaneEntryAfter: number; // track index after 50 steps
  turnOrderIndex: number; // 0..3 clockwise
}

export interface LudoMatchPlayer {
  id: string;
  matchId: string;
  userId: string;
  memberId: MemberId;
  playerColor: LudoColor;
  readyStatus: boolean;
  connectionStatus: LudoConnectionStatus;
  lastHeartbeatAt: string;
  joinedAt: string;
}

export interface LudoTokenMap {
  abid: [number, number, number, number];
  fardin: [number, number, number, number];
  neha: [number, number, number, number];
  mimma: [number, number, number, number];
}

export interface LudoLastEvent {
  type:
    | 'match_started'
    | 'dice_rolled'
    | 'token_moved'
    | 'token_entered'
    | 'token_captured'
    | 'token_finished'
    | 'turn_passed'
    | 'three_sixes'
    | 'turn_timeout'
    | 'match_won'
    | 'emote';
  memberId?: MemberId;
  tokenIndex?: number;
  fromProgress?: number;
  toProgress?: number;
  dice?: number;
  captured?: Array<{ memberId: MemberId; tokenIndex: number; trackIndex: number }>;
  emoteText?: string;
  emoteEmoji?: string;
  at: string;
  seq: number;
}

export interface LudoGameState {
  tokens: LudoTokenMap; // -1 = yard, 0..50 = outer track steps from player start, 51..55 = home lane, 56 = finished home
  turnPhase: 'roll' | 'move';
  diceValue: number | null;
  diceSeq: number;
  consecutiveSixes: number;
  legalTokenIndices: number[];
  turnDeadlineAt: string | null;
  turnTimerSeconds: number;
  winTargetTokens: number; // 4 for classic, 2 for quick
  moveCount: number;
  eventSeq: number;
  moveCountsByMember: Record<MemberId, number>;
  capturesByMember: Record<MemberId, number>;
  rankings: MemberId[];
  lastEvent: LudoLastEvent | null;
}

export interface LudoMatch {
  id: string;
  roomId: string;
  gameMode: LudoMode;
  matchStatus: LudoMatchStatus;
  hostMemberId: MemberId;
  currentPlayerId: MemberId | null;
  currentTurnNumber: number;
  gameState: LudoGameState;
  winnerId: MemberId | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LudoRoom {
  id: string;
  tripId: string;
  roomName: string;
  roomStatus: 'open' | 'in_match' | 'closed';
  createdAt: string;
  updatedAt: string;
}

export interface LudoPlayerStat {
  memberId: MemberId;
  totalMatches: number;
  totalWins: number;
  totalLosses: number;
  winPercentage: number;
  classicWins: number;
  quickWins: number;
  totalCaptures: number;
}

export interface LudoActionRecord {
  id: string;
  matchId: string;
  memberId: MemberId;
  actionType: string;
  actionPayload: Record<string, unknown>;
  serverTimestamp: string;
  actionStatus: string;
}

export interface LudoSettings {
  soundEnabled: boolean;
  diceAnimation: boolean;
  tokenAnimation: boolean;
  effectsEnabled: boolean;
  reducedMotion: boolean;
  turnTimerClassic: number;
  turnTimerQuick: number;
}

export const DEFAULT_LUDO_SETTINGS: LudoSettings = {
  soundEnabled: true,
  diceAnimation: true,
  tokenAnimation: true,
  effectsEnabled: true,
  reducedMotion: false,
  turnTimerClassic: 45,
  turnTimerQuick: 20
};

export interface LudoPresetEmote {
  id: string;
  emoji: string;
  label: string;
  en: string;
}

export const LUDO_PRESET_EMOTES: LudoPresetEmote[] = [
  { id: 'good', emoji: '👏', label: 'দারুণ চাল!', en: 'Good move!' },
  { id: 'nice', emoji: '🔥', label: 'নাইস!', en: 'Nice!' },
  { id: 'turn', emoji: '🎲', label: 'তোমার পালা!', en: 'Your turn!' },
  { id: 'almost', emoji: '⚡', label: 'প্রায় পৌঁছে গেছো!', en: 'Almost there!' },
  { id: 'congrats', emoji: '🏆', label: 'অভিনন্দন!', en: 'Congratulations!' },
  { id: 'wow', emoji: '😲', label: 'ওয়াও!', en: 'Wow!' }
];

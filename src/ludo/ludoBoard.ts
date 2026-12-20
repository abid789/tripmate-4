import type { MemberId } from '../types/tripmate';
import type { LudoGameState, LudoMode, LudoPlayerMeta, LudoTokenMap } from './ludoTypes';

/**
 * Exact 4 authorized TRIPMATE 4 players mapped to their requested colors & corners:
 *   - Abid:   Red    (Bottom-right)
 *   - Fardin: Blue   (Top-right)
 *   - Neha:   Green  (Top-left)
 *   - Mimma:  Yellow (Bottom-left)
 *
 * Clockwise turn order: Abid (26) -> Mimma (39) -> Neha (0) -> Fardin (13)
 */
export const LUDO_PLAYERS: Record<MemberId, LudoPlayerMeta> = {
  abid: {
    memberId: 'abid',
    color: 'red',
    name: 'Abid',
    bnName: 'আবিদ',
    boardPosition: 'bottom-right',
    hex: '#ef4444',
    lightHex: '#fca5a5',
    darkHex: '#991b1b',
    startTrackIndex: 26,
    homeLaneEntryAfter: 24,
    turnOrderIndex: 0
  },
  mimma: {
    memberId: 'mimma',
    color: 'yellow',
    name: 'Mimma',
    bnName: 'মিম্মা',
    boardPosition: 'bottom-left',
    hex: '#f59e0b',
    lightHex: '#fde68a',
    darkHex: '#b45309',
    startTrackIndex: 39,
    homeLaneEntryAfter: 37,
    turnOrderIndex: 1
  },
  neha: {
    memberId: 'neha',
    color: 'green',
    name: 'Neha',
    bnName: 'নেহা',
    boardPosition: 'top-left',
    hex: '#22c55e',
    lightHex: '#86efac',
    darkHex: '#166534',
    startTrackIndex: 0,
    homeLaneEntryAfter: 50,
    turnOrderIndex: 2
  },
  fardin: {
    memberId: 'fardin',
    color: 'blue',
    name: 'Fardin',
    bnName: 'ফারদিন',
    boardPosition: 'top-right',
    hex: '#3b82f6',
    lightHex: '#93c5fd',
    darkHex: '#1e40af',
    startTrackIndex: 13,
    homeLaneEntryAfter: 11,
    turnOrderIndex: 3
  }
};

export const LUDO_TURN_ORDER: MemberId[] = ['abid', 'mimma', 'neha', 'fardin'];

/**
 * 52-square clockwise outer track on a 15x15 grid [row, col] (0..14).
 * Verified unique coordinates, contiguous clockwise loop:
 *   0  -> Neha (Green) start    (6,1)
 *   13 -> Fardin (Blue) start   (1,8)
 *   26 -> Abid (Red) start      (8,13)
 *   39 -> Mimma (Yellow) start  (13,6)
 */
export const OUTER_TRACK_COORDS: ReadonlyArray<[number, number]> = [
  // Green arm -> up (0..12)
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  // Blue arm -> right (13..25)
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  // Red arm -> down (26..38)
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  // Yellow arm -> left (39..51)
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0]
];

/** 5 colored finishing lane cells for progress 51..55 (progress 56 = center Home). */
export const HOME_LANE_COORDS: Record<MemberId, ReadonlyArray<[number, number]>> = {
  neha: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]], // Green (left -> center)
  fardin: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]], // Blue (top -> center)
  abid: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]], // Red (right -> center)
  mimma: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]] // Yellow (bottom -> center)
};

/** 4 yard slot coordinates inside each player's 6x6 corner house (progress = -1). */
export const YARD_SLOT_COORDS: Record<MemberId, ReadonlyArray<[number, number]>> = {
  neha: [[2.05, 2.05], [2.05, 3.95], [3.95, 2.05], [3.95, 3.95]],
  fardin: [[2.05, 11.05], [2.05, 12.95], [3.95, 11.05], [3.95, 12.95]],
  mimma: [[11.05, 2.05], [11.05, 3.95], [12.95, 2.05], [12.95, 3.95]],
  abid: [[11.05, 11.05], [11.05, 12.95], [12.95, 11.05], [12.95, 12.95]]
};

/** Final home triangle anchor coordinates (progress = 56, centered around 7.5,7.5). */
export const HOME_FINISH_COORDS: Record<MemberId, ReadonlyArray<[number, number]>> = {
  neha: [[7.05, 6.32], [7.5, 6.32], [7.95, 6.32], [7.5, 6.72]],
  fardin: [[6.32, 7.05], [6.32, 7.5], [6.32, 7.95], [6.72, 7.5]],
  abid: [[7.05, 8.68], [7.5, 8.68], [7.95, 8.68], [7.5, 8.28]],
  mimma: [[8.68, 7.05], [8.68, 7.5], [8.68, 7.95], [8.28, 7.5]]
};

/** Safe squares on the 52-square outer track (4 start squares + 4 star squares). */
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);
export const START_TRACK_INDICES = new Set<number>([0, 13, 26, 39]);

export const FINISH_PROGRESS = 56;
export const OUTER_MAX_PROGRESS = 50; // 0..50 are outer track steps; 51..55 home lane; 56 finished

export function getTrackIndex(memberId: MemberId, progress: number): number | null {
  if (progress < 0 || progress > OUTER_MAX_PROGRESS) return null;
  return (LUDO_PLAYERS[memberId].startTrackIndex + progress) % 52;
}

export function isSafeProgress(memberId: MemberId, progress: number): boolean {
  if (progress < 0) return true;
  if (progress > OUTER_MAX_PROGRESS) return true; // entire home lane + finish is safe
  const trackIdx = getTrackIndex(memberId, progress);
  return trackIdx !== null && SAFE_TRACK_INDICES.has(trackIdx);
}

/** Map a token's (memberId, tokenIndex, progress) to [row, col] float center on the 15x15 grid. */
export function getTokenBoardCoord(
  memberId: MemberId,
  tokenIndex: number,
  progress: number
): [number, number] {
  if (progress < 0) {
    return YARD_SLOT_COORDS[memberId][tokenIndex] ?? YARD_SLOT_COORDS[memberId][0];
  }
  if (progress <= OUTER_MAX_PROGRESS) {
    const idx = getTrackIndex(memberId, progress)!;
    const [r, c] = OUTER_TRACK_COORDS[idx];
    return [r + 0.5, c + 0.5];
  }
  if (progress < FINISH_PROGRESS) {
    const laneIdx = progress - 51;
    const [r, c] = HOME_LANE_COORDS[memberId][laneIdx];
    return [r + 0.5, c + 0.5];
  }
  return HOME_FINISH_COORDS[memberId][tokenIndex] ?? [7.5, 7.5];
}

/** Pure rule helper matching PostgreSQL server RPC rules exactly (used for previews & unit tests). */
export function getEntryValuesForMode(mode: LudoMode): number[] {
  return mode === 'quick' ? [1, 6] : [6];
}

export function getWinTargetForMode(mode: LudoMode): number {
  return mode === 'quick' ? 2 : 4;
}

export function createInitialTokens(mode: LudoMode): LudoTokenMap {
  if (mode === 'quick') {
    return {
      abid: [0, 0, -1, -1],
      fardin: [0, 0, -1, -1],
      neha: [0, 0, -1, -1],
      mimma: [0, 0, -1, -1]
    };
  }
  return {
    abid: [-1, -1, -1, -1],
    fardin: [-1, -1, -1, -1],
    neha: [-1, -1, -1, -1],
    mimma: [-1, -1, -1, -1]
  };
}

export function computeLegalTokenIndices(
  memberId: MemberId,
  tokens: LudoTokenMap,
  dice: number,
  mode: LudoMode
): number[] {
  const entryValues = getEntryValuesForMode(mode);
  const myTokens = tokens[memberId];
  const legal: number[] = [];
  for (let i = 0; i < 4; i++) {
    const p = myTokens[i];
    if (p === FINISH_PROGRESS) continue;
    if (p === -1) {
      if (entryValues.includes(dice)) legal.push(i);
    } else if (p + dice <= FINISH_PROGRESS) {
      legal.push(i);
    }
  }
  return legal;
}

export function computeDestinationProgress(currentProgress: number, dice: number): number {
  if (currentProgress === -1) return 0;
  return currentProgress + dice;
}

export function getNextTurnMember(current: MemberId): MemberId {
  const idx = LUDO_TURN_ORDER.indexOf(current);
  return LUDO_TURN_ORDER[(idx + 1) % LUDO_TURN_ORDER.length];
}

export function createInitialGameState(mode: LudoMode, timerSeconds?: number): LudoGameState {
  const defaultTimer = mode === 'quick' ? 20 : 45;
  const dur = timerSeconds ?? defaultTimer;
  return {
    tokens: createInitialTokens(mode),
    turnPhase: 'roll',
    diceValue: null,
    diceSeq: 0,
    consecutiveSixes: 0,
    legalTokenIndices: [],
    turnDeadlineAt: new Date(Date.now() + dur * 1000).toISOString(),
    turnTimerSeconds: dur,
    winTargetTokens: getWinTargetForMode(mode),
    moveCount: 0,
    eventSeq: 1,
    moveCountsByMember: { abid: 0, fardin: 0, neha: 0, mimma: 0 },
    capturesByMember: { abid: 0, fardin: 0, neha: 0, mimma: 0 },
    rankings: [],
    lastEvent: {
      type: 'match_started',
      memberId: 'abid',
      at: new Date().toISOString(),
      seq: 1
    }
  };
}

/** Pure rule simulator mirroring the PostgreSQL RPC (used strictly for unit tests & UI preview). */
export function simulateMoveOnState(
  state: LudoGameState,
  memberId: MemberId,
  tokenIndex: number,
  dice: number,
  mode: LudoMode
): {
  nextTokens: LudoTokenMap;
  fromProgress: number;
  toProgress: number;
  captured: Array<{ memberId: MemberId; tokenIndex: number; trackIndex: number }>;
  finishedToken: boolean;
  won: boolean;
  extraTurn: boolean;
} {
  const legal = computeLegalTokenIndices(memberId, state.tokens, dice, mode);
  if (!legal.includes(tokenIndex)) {
    throw new Error(`Illegal move: token ${tokenIndex} cannot move with dice ${dice}`);
  }

  const nextTokens: LudoTokenMap = {
    abid: [...state.tokens.abid] as [number, number, number, number],
    fardin: [...state.tokens.fardin] as [number, number, number, number],
    neha: [...state.tokens.neha] as [number, number, number, number],
    mimma: [...state.tokens.mimma] as [number, number, number, number]
  };

  const fromProgress = nextTokens[memberId][tokenIndex];
  const toProgress = computeDestinationProgress(fromProgress, dice);
  nextTokens[memberId][tokenIndex] = toProgress;

  const captured: Array<{ memberId: MemberId; tokenIndex: number; trackIndex: number }> = [];
  if (toProgress >= 0 && toProgress <= OUTER_MAX_PROGRESS) {
    const destTrack = getTrackIndex(memberId, toProgress)!;
    if (!SAFE_TRACK_INDICES.has(destTrack)) {
      for (const opp of LUDO_TURN_ORDER) {
        if (opp === memberId) continue;
        for (let t = 0; t < 4; t++) {
          const op = nextTokens[opp][t];
          if (op >= 0 && op <= OUTER_MAX_PROGRESS && getTrackIndex(opp, op) === destTrack) {
            nextTokens[opp][t] = -1;
            captured.push({ memberId: opp, tokenIndex: t, trackIndex: destTrack });
          }
        }
      }
    }
  }

  const finishedToken = toProgress === FINISH_PROGRESS;
  const finishedCount = nextTokens[memberId].filter((p) => p === FINISH_PROGRESS).length;
  const won = finishedCount >= state.winTargetTokens;
  const extraTurn = !won && (dice === 6 || captured.length > 0 || finishedToken);

  return { nextTokens, fromProgress, toProgress, captured, finishedToken, won, extraTurn };
}

export function getMemberProgressTotal(tokens: [number, number, number, number]): number {
  return tokens.reduce((sum, p) => sum + (p < 0 ? 0 : p + 1), 0);
}

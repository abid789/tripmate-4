import { describe, expect, it } from 'vitest';
import {
  computeLegalTokenIndices,
  createInitialGameState,
  FINISH_PROGRESS,
  getTrackIndex,
  HOME_LANE_COORDS,
  LUDO_PLAYERS,
  LUDO_TURN_ORDER,
  OUTER_TRACK_COORDS,
  SAFE_TRACK_INDICES,
  simulateMoveOnState
} from './ludoBoard';

describe('TRIPMATE LUDO Board Geometry & Rules Engine', () => {
  it('has 52 unique, contiguous clockwise outer track squares in 15x15 bounds', () => {
    expect(OUTER_TRACK_COORDS.length).toBe(52);
    const seen = new Set<string>();
    for (let i = 0; i < 52; i++) {
      const [r, c] = OUTER_TRACK_COORDS[i];
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(14);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(14);
      const key = `${r},${c}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);

      const [nr, nc] = OUTER_TRACK_COORDS[(i + 1) % 52];
      const dr = Math.abs(r - nr);
      const dc = Math.abs(c - nc);
      // Every step moves to an orthogonally adjacent square (or diagonal at the 4 inner corners)
      expect(dr).toBeLessThanOrEqual(1);
      expect(dc).toBeLessThanOrEqual(1);
      expect(dr + dc).toBeGreaterThan(0);
    }
  });

  it('connects every player home lane directly from step 50 to center home', () => {
    for (const memberId of LUDO_TURN_ORDER) {
      const step50Track = getTrackIndex(memberId, 50)!;
      expect(step50Track).toBe(LUDO_PLAYERS[memberId].homeLaneEntryAfter);
      const [r50, c50] = OUTER_TRACK_COORDS[step50Track];
      const [lr0, lc0] = HOME_LANE_COORDS[memberId][0];
      expect(Math.abs(r50 - lr0) + Math.abs(c50 - lc0)).toBe(1);
      expect(HOME_LANE_COORDS[memberId].length).toBe(5);
    }
  });

  it('enforces exact requested player colors and board positions', () => {
    expect(LUDO_PLAYERS.abid.color).toBe('red');
    expect(LUDO_PLAYERS.abid.boardPosition).toBe('bottom-right');
    expect(LUDO_PLAYERS.fardin.color).toBe('blue');
    expect(LUDO_PLAYERS.fardin.boardPosition).toBe('top-right');
    expect(LUDO_PLAYERS.neha.color).toBe('green');
    expect(LUDO_PLAYERS.neha.boardPosition).toBe('top-left');
    expect(LUDO_PLAYERS.mimma.color).toBe('yellow');
    expect(LUDO_PLAYERS.mimma.boardPosition).toBe('bottom-left');
  });

  it('Classic mode requires rolling 6 to exit yard', () => {
    const s = createInitialGameState('classic');
    expect(computeLegalTokenIndices('abid', s.tokens, 1, 'classic')).toEqual([]);
    expect(computeLegalTokenIndices('abid', s.tokens, 5, 'classic')).toEqual([]);
    expect(computeLegalTokenIndices('abid', s.tokens, 6, 'classic')).toEqual([0, 1, 2, 3]);
    expect(s.winTargetTokens).toBe(4);
  });

  it('Quick mode starts with 2 tokens on Start, exits on 1 or 6, wins at 2 tokens home', () => {
    const s = createInitialGameState('quick');
    expect(s.tokens.abid).toEqual([0, 0, -1, -1]);
    expect(s.winTargetTokens).toBe(2);
    expect(computeLegalTokenIndices('abid', s.tokens, 1, 'quick')).toEqual([0, 1, 2, 3]);
    expect(computeLegalTokenIndices('abid', s.tokens, 3, 'quick')).toEqual([0, 1]);
    expect(computeLegalTokenIndices('abid', s.tokens, 6, 'quick')).toEqual([0, 1, 2, 3]);
  });

  it('captures opponent token on non-safe square and grants extra turn', () => {
    const s = createInitialGameState('classic');
    // Abid starts at track 26; progress 3 -> track 29 (non-safe)
    // Neha starts at track 0; progress 29 -> track 29 (non-safe)
    expect(SAFE_TRACK_INDICES.has(29)).toBe(false);
    s.tokens.abid = [1, -1, -1, -1];
    s.tokens.neha = [29, -1, -1, -1];

    const res = simulateMoveOnState(s, 'abid', 0, 2, 'classic');
    expect(res.toProgress).toBe(3);
    expect(res.captured.length).toBe(1);
    expect(res.captured[0].memberId).toBe('neha');
    expect(res.nextTokens.neha[0]).toBe(-1);
    expect(res.extraTurn).toBe(true);
  });

  it('protects opponent tokens on safe squares (Start and Star)', () => {
    const s = createInitialGameState('classic');
    // Star square 34: Abid progress 8 -> track 34; Mimma progress 47 -> track (39+47)%52 = 34
    expect(SAFE_TRACK_INDICES.has(34)).toBe(true);
    s.tokens.abid = [5, -1, -1, -1];
    s.tokens.mimma = [47, -1, -1, -1];

    const res = simulateMoveOnState(s, 'abid', 0, 3, 'classic');
    expect(res.toProgress).toBe(8);
    expect(res.captured.length).toBe(0);
    expect(res.nextTokens.mimma[0]).toBe(47);
    expect(res.extraTurn).toBe(false);
  });

  it('requires exact roll to enter final home square (56) and rejects overshoots', () => {
    const s = createInitialGameState('classic');
    s.tokens.abid = [54, -1, -1, -1];
    expect(computeLegalTokenIndices('abid', s.tokens, 3, 'classic')).toEqual([]);
    expect(computeLegalTokenIndices('abid', s.tokens, 2, 'classic')).toEqual([0]);

    const res = simulateMoveOnState(s, 'abid', 0, 2, 'classic');
    expect(res.toProgress).toBe(FINISH_PROGRESS);
    expect(res.finishedToken).toBe(true);
    expect(res.won).toBe(false); // classic needs 4 tokens
    expect(res.extraTurn).toBe(true);
  });

  it('detects win accurately in Quick mode (2 tokens home)', () => {
    const s = createInitialGameState('quick');
    s.tokens.fardin = [56, 54, 0, -1];
    const res = simulateMoveOnState(s, 'fardin', 1, 2, 'quick');
    expect(res.won).toBe(true);
    expect(res.extraTurn).toBe(false);
  });
});

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import type { MemberId } from '../types/tripmate';
import type { LudoGameState, LudoMatchPlayer, LudoMode } from './ludoTypes';
import {
  FINISH_PROGRESS,
  getTokenBoardCoord,
  HOME_LANE_COORDS,
  LUDO_PLAYERS,
  LUDO_TURN_ORDER,
  OUTER_TRACK_COORDS,
  STAR_TRACK_INDICES,
  YARD_SLOT_COORDS
} from './ludoBoard';

interface LudoBoardViewProps {
  gameState: LudoGameState;
  gameMode: LudoMode;
  currentPlayerId: MemberId | null;
  myMemberId: MemberId;
  players: LudoMatchPlayer[];
  canMoveTokens: boolean;
  tokenAnimation: boolean;
  reducedMotion: boolean;
  onTokenClick: (tokenIndex: number) => void;
}

const START_COLORS: Record<number, string> = {
  0: LUDO_PLAYERS.neha.hex,
  13: LUDO_PLAYERS.fardin.hex,
  26: LUDO_PLAYERS.abid.hex,
  39: LUDO_PLAYERS.mimma.hex
};

function StarGlyph({ cx, cy, size = 0.34, fill = '#64748b' }: { cx: number; cy: number; size?: number; fill?: string }) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? size : size * 0.44;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`);
  }
  return <polygon points={pts.join(' ')} fill={fill} opacity={0.9} />;
}

export function LudoBoardView({
  gameState,
  gameMode,
  currentPlayerId,
  myMemberId,
  players,
  canMoveTokens,
  tokenAnimation,
  reducedMotion,
  onTokenClick
}: LudoBoardViewProps) {
  const shouldAnimate = tokenAnimation && !reducedMotion;

  const playerStatusMap = useMemo(() => {
    const m = new Map<MemberId, LudoMatchPlayer>();
    players.forEach((p) => m.set(p.memberId, p));
    return m;
  }, [players]);

  // Compute exact SVG coordinates + fan-out offsets when tokens stack on the same cell
  const placedTokens = useMemo(() => {
    const raw: Array<{
      key: string;
      memberId: MemberId;
      tokenIndex: number;
      progress: number;
      r: number;
      c: number;
      cellKey: string;
    }> = [];

    for (const mid of LUDO_TURN_ORDER) {
      const arr = gameState.tokens[mid];
      for (let t = 0; t < 4; t++) {
        const p = arr[t];
        const [r, c] = getTokenBoardCoord(mid, t, p);
        raw.push({
          key: `${mid}-${t}`,
          memberId: mid,
          tokenIndex: t,
          progress: p,
          r,
          c,
          cellKey: p < 0 || p === FINISH_PROGRESS ? `solo-${mid}-${t}` : `${Math.round(r * 10)}-${Math.round(c * 10)}`
        });
      }
    }

    const groups = new Map<string, typeof raw>();
    for (const tok of raw) {
      const list = groups.get(tok.cellKey) ?? [];
      list.push(tok);
      groups.set(tok.cellKey, list);
    }

    const offsets = [
      [-0.17, -0.17],
      [0.17, -0.17],
      [-0.17, 0.17],
      [0.17, 0.17]
    ];

    return raw.map((tok) => {
      const grp = groups.get(tok.cellKey)!;
      const idx = grp.findIndex((g) => g.key === tok.key);
      const scale = grp.length > 1 ? 0.72 : 1;
      const [dr, dc] = grp.length > 1 ? offsets[idx % offsets.length] : [0, 0];
      const isLegal =
        canMoveTokens &&
        tok.memberId === myMemberId &&
        currentPlayerId === myMemberId &&
        gameState.turnPhase === 'move' &&
        gameState.legalTokenIndices.includes(tok.tokenIndex);

      return {
        ...tok,
        displayR: tok.r + dr,
        displayC: tok.c + dc,
        scale,
        isLegal,
        stackCount: grp.length
      };
    });
  }, [gameState.tokens, gameState.turnPhase, gameState.legalTokenIndices, canMoveTokens, myMemberId, currentPlayerId]);

  const homeHouses: Array<{ memberId: MemberId; x: number; y: number }> = [
    { memberId: 'neha', x: 0, y: 0 }, // Top-left (Green)
    { memberId: 'fardin', x: 9, y: 0 }, // Top-right (Blue)
    { memberId: 'mimma', x: 0, y: 9 }, // Bottom-left (Yellow)
    { memberId: 'abid', x: 9, y: 9 } // Bottom-right (Red)
  ];

  return (
    <div className="relative w-full max-w-[540px] mx-auto select-none">
      {/* Subtle outer frame matching dark luxury theme */}
      <div className="relative rounded-3xl p-2 sm:p-3 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 shadow-[0_24px_60px_rgba(0,0,0,0.6)] border border-white/15">
        {gameMode === 'quick' && (
          <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-0.5 text-[10px] font-extrabold tracking-wider text-slate-950 shadow-lg">
            ⚡ QUICK MODE
          </div>
        )}

        <svg
          viewBox="0 0 15 15"
          className="w-full h-auto block rounded-2xl overflow-hidden bg-[#f8fafc] shadow-inner"
          role="img"
          aria-label="ট্রিপমেট লুডো বোর্ড"
        >
          <defs>
            <radialGradient id="tokenShine" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
              <stop offset="55%" stopColor="rgba(255,255,255,0.0)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.35)" />
            </radialGradient>
            <filter id="tokShadow" x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="0.06" stdDeviation="0.06" floodColor="#0f172a" floodOpacity="0.45" />
            </filter>
          </defs>

          {/* 1. Outer 52 track cells */}
          {OUTER_TRACK_COORDS.map(([r, c], idx) => {
            const startHex = START_COLORS[idx];
            const isStar = STAR_TRACK_INDICES.has(idx);
            return (
              <g key={`track-${idx}`}>
                <rect
                  x={c}
                  y={r}
                  width={1}
                  height={1}
                  fill={startHex ?? '#ffffff'}
                  stroke="#cbd5e1"
                  strokeWidth={0.045}
                />
                {startHex && <StarGlyph cx={c + 0.5} cy={r + 0.5} size={0.33} fill="#ffffff" />}
                {isStar && <StarGlyph cx={c + 0.5} cy={r + 0.5} size={0.31} fill="#64748b" />}
              </g>
            );
          })}

          {/* 2. Four colored home lanes (progress 51..55) */}
          {LUDO_TURN_ORDER.map((mid) =>
            HOME_LANE_COORDS[mid].map(([r, c], i) => (
              <rect
                key={`lane-${mid}-${i}`}
                x={c}
                y={r}
                width={1}
                height={1}
                fill={LUDO_PLAYERS[mid].hex}
                fillOpacity={0.92}
                stroke="rgba(255,255,255,0.55)"
                strokeWidth={0.045}
              />
            ))
          )}

          {/* 3. Four corner home houses */}
          {homeHouses.map(({ memberId, x, y }) => {
            const meta = LUDO_PLAYERS[memberId];
            const isActiveTurn = currentPlayerId === memberId;
            const slot = playerStatusMap.get(memberId);
            const finishedCount = gameState.tokens[memberId].filter((p) => p === FINISH_PROGRESS).length;
            const online = slot?.connectionStatus === 'online';

            return (
              <g key={`house-${memberId}`}>
                <rect x={x} y={y} width={6} height={6} fill={meta.hex} />
                {isActiveTurn && (
                  <rect
                    x={x + 0.14}
                    y={y + 0.14}
                    width={5.72}
                    height={5.72}
                    rx={0.55}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={0.18}
                    opacity={0.95}
                  />
                )}
                {/* Inner white yard square */}
                <rect
                  x={x + 0.9}
                  y={y + 0.9}
                  width={4.2}
                  height={4.2}
                  rx={0.45}
                  fill="#ffffff"
                  stroke={meta.darkHex}
                  strokeOpacity={0.22}
                  strokeWidth={0.06}
                />
                {/* 4 circular yard bases */}
                {YARD_SLOT_COORDS[memberId].map(([sr, sc], i) => (
                  <circle
                    key={`base-${memberId}-${i}`}
                    cx={sc}
                    cy={sr}
                    r={0.52}
                    fill={meta.lightHex}
                    fillOpacity={0.35}
                    stroke={meta.hex}
                    strokeWidth={0.09}
                  />
                ))}

                {/* Corner label pill (Name + Finished count + Online dot) */}
                <rect
                  x={x + 1.05}
                  y={y < 5 ? y + 0.18 : y + 5.22}
                  width={3.9}
                  height={0.6}
                  rx={0.3}
                  fill="rgba(15,23,42,0.78)"
                />
                <circle
                  cx={x + 1.38}
                  cy={y < 5 ? y + 0.48 : y + 5.52}
                  r={0.13}
                  fill={online ? '#34d399' : '#94a3b8'}
                />
                <text
                  x={x + 3.05}
                  y={y < 5 ? y + 0.59 : y + 5.63}
                  textAnchor="middle"
                  fontSize={0.36}
                  fontWeight={700}
                  fill="#ffffff"
                >
                  {meta.bnName} ({finishedCount}/{gameState.winTargetTokens})
                </text>
              </g>
            );
          })}

          {/* 4. Center finishing triangles (6..9, 6..9) */}
          <g>
            {/* Left = Green (Neha) */}
            <polygon points="6,6 7.5,7.5 6,9" fill={LUDO_PLAYERS.neha.hex} stroke="#ffffff" strokeWidth={0.06} />
            {/* Top = Blue (Fardin) */}
            <polygon points="6,6 9,6 7.5,7.5" fill={LUDO_PLAYERS.fardin.hex} stroke="#ffffff" strokeWidth={0.06} />
            {/* Right = Red (Abid) */}
            <polygon points="9,6 9,9 7.5,7.5" fill={LUDO_PLAYERS.abid.hex} stroke="#ffffff" strokeWidth={0.06} />
            {/* Bottom = Yellow (Mimma) */}
            <polygon points="6,9 9,9 7.5,7.5" fill={LUDO_PLAYERS.mimma.hex} stroke="#ffffff" strokeWidth={0.06} />
            {/* Subtle center crown jewel */}
            <circle cx={7.5} cy={7.5} r={0.34} fill="#0f172a" stroke="#ffffff" strokeWidth={0.07} />
            <StarGlyph cx={7.5} cy={7.5} size={0.21} fill="#fbbf24" />
          </g>

          {/* 5. Animated interactive tokens (render legal tokens on top for effortless taps) */}
          {[...placedTokens]
            .sort((a, b) => Number(a.isLegal) - Number(b.isLegal))
            .map((tok) => {
              const meta = LUDO_PLAYERS[tok.memberId];
              const radius = 0.36 * tok.scale;
              return (
                <motion.g
                  key={tok.key}
                  initial={false}
                  animate={{ x: tok.displayC, y: tok.displayR }}
                  transition={
                    shouldAnimate
                      ? { type: 'spring', stiffness: gameMode === 'quick' ? 420 : 260, damping: 24 }
                      : { duration: 0 }
                  }
                  onClick={tok.isLegal ? () => onTokenClick(tok.tokenIndex) : undefined}
                  style={{ cursor: tok.isLegal ? 'pointer' : 'default' }}
                  role={tok.isLegal ? 'button' : undefined}
                  aria-label={tok.isLegal ? `${meta.bnName} ঘুঁটি ${tok.tokenIndex + 1} চালুন` : undefined}
                >
                  {/* Glowing selection ring for legally movable tokens */}
                  {tok.isLegal && (
                    <motion.circle
                      cx={0}
                      cy={0}
                      r={radius + 0.16}
                      fill="none"
                      stroke="#0f172a"
                      strokeWidth={0.09}
                      strokeDasharray="0.18 0.1"
                      animate={shouldAnimate ? { scale: [1, 1.18, 1], opacity: [0.95, 0.55, 0.95] } : {}}
                      transition={{ duration: 1.0, repeat: Infinity }}
                    />
                  )}
                  {tok.isLegal && (
                    <circle
                      cx={0}
                      cy={0}
                      r={radius + 0.1}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={0.08}
                    />
                  )}

                  {/* Outer token body */}
                  <circle
                    cx={0}
                    cy={0}
                    r={radius}
                    fill={meta.hex}
                    stroke="#ffffff"
                    strokeWidth={0.075}
                    filter="url(#tokShadow)"
                  />
                  {/* Gloss overlay */}
                  <circle cx={0} cy={0} r={radius} fill="url(#tokenShine)" />
                  {/* Inner crisp ring */}
                  <circle
                    cx={0}
                    cy={0}
                    r={radius * 0.5}
                    fill="#ffffff"
                    fillOpacity={0.92}
                  />
                  <circle
                    cx={0}
                    cy={0}
                    r={radius * 0.32}
                    fill={meta.darkHex}
                  />

                  {/* Larger invisible touch target on mobile for legal tokens */}
                  {tok.isLegal && <circle cx={0} cy={0} r={0.55} fill="transparent" />}
                </motion.g>
              );
            })}
        </svg>
      </div>
    </div>
  );
}

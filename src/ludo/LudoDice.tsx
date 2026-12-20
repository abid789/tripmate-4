import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[26, 26], [74, 74]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[26, 26], [74, 26], [26, 74], [74, 74]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[26, 22], [74, 22], [26, 50], [74, 50], [26, 78], [74, 78]]
};

interface LudoDiceProps {
  value: number | null;
  diceSeq: number;
  rolling: boolean;
  canRoll: boolean;
  accentHex: string;
  animateEnabled: boolean;
  onRoll: () => void;
}

/**
 * 3D-styled synchronized Ludo dice.
 * STRICT SECURITY: Never generates a local random result!
 * Temporary rolling faces are purely visual while awaiting/animating the
 * cryptographically secure server-confirmed `value`.
 */
export function LudoDice({
  value,
  diceSeq,
  rolling,
  canRoll,
  accentHex,
  animateEnabled,
  onRoll
}: LudoDiceProps) {
  const [displayFace, setDisplayFace] = useState<number>(value ?? 6);
  const [isSpinning, setIsSpinning] = useState(false);

  useEffect(() => {
    if (rolling) {
      setIsSpinning(true);
      if (!animateEnabled) return;
      let tick = 1;
      const timer = window.setInterval(() => {
        tick = (tick % 6) + 1;
        setDisplayFace(tick);
      }, 75);
      return () => window.clearInterval(timer);
    }

    if (value !== null) {
      if (!animateEnabled || diceSeq === 0) {
        setDisplayFace(value);
        setIsSpinning(false);
        return;
      }
      // Brief visual tumble landing STRICTLY on the server-confirmed `value`
      setIsSpinning(true);
      const seq = [1, 4, 2, 5, 3, 6];
      let idx = 0;
      const t = window.setInterval(() => {
        idx++;
        if (idx >= 5) {
          window.clearInterval(t);
          setDisplayFace(value);
          setIsSpinning(false);
        } else {
          setDisplayFace(seq[idx % seq.length]);
        }
      }, 55);
      return () => window.clearInterval(t);
    }

    setIsSpinning(false);
  }, [value, diceSeq, rolling, animateEnabled]);

  const pips = PIP_POSITIONS[displayFace] ?? PIP_POSITIONS[6];

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={!canRoll || rolling}
      aria-label={canRoll ? 'ছক্কা চালুন' : 'অপেক্ষা করুন'}
      className={`group relative flex items-center justify-center rounded-2xl p-2 transition select-none ${
        canRoll && !rolling
          ? 'cursor-pointer hover:scale-105 active:scale-95'
          : 'cursor-not-allowed opacity-75'
      }`}
      style={{
        boxShadow:
          canRoll && !rolling
            ? `0 0 0 2px ${accentHex}, 0 0 24px ${accentHex}66`
            : '0 0 0 1px rgba(255,255,255,0.12)'
      }}
    >
      <motion.div
        animate={
          isSpinning && animateEnabled
            ? { rotate: [0, 90, 180, 270, 360], scale: [1, 1.12, 0.96, 1.08, 1] }
            : canRoll && !rolling && animateEnabled
            ? { scale: [1, 1.04, 1] }
            : { rotate: 0, scale: 1 }
        }
        transition={
          isSpinning
            ? { duration: 0.42, ease: 'easeOut' }
            : canRoll
            ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.2 }
        }
        className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-gradient-to-br from-white via-slate-100 to-slate-300 shadow-[inset_0_-4px_8px_rgba(15,23,42,0.22),0_10px_22px_rgba(0,0,0,0.45)] border border-white/80"
      >
        <svg viewBox="0 0 100 100" className="h-full w-full">
          {pips.map(([cx, cy], i) => (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={displayFace === 1 ? 13 : 9.5}
              fill={displayFace === 1 || displayFace === 6 ? '#dc2626' : '#0f172a'}
            />
          ))}
        </svg>
      </motion.div>

      {canRoll && !rolling && (
        <span
          className="absolute -bottom-2.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow-md"
          style={{ backgroundColor: accentHex }}
        >
          চালুন
        </span>
      )}
    </button>
  );
}

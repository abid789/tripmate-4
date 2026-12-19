import React from 'react';

type BadgeTone = 'cyan' | 'violet' | 'emerald' | 'rose' | 'amber' | 'slate' | 'blue' | 'pink';

const TONES: Record<BadgeTone, string> = {
  cyan: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/25',
  violet: 'bg-violet-500/15 text-violet-300 border-violet-400/25',
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-400/25',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-400/25',
  slate: 'bg-slate-500/15 text-slate-300 border-slate-400/20',
  blue: 'bg-blue-500/15 text-blue-300 border-blue-400/25',
  pink: 'bg-pink-500/15 text-pink-300 border-pink-400/25'
};

export function Badge({
  children,
  tone = 'slate',
  className = ''
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

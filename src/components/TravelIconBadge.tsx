import React from 'react';
import { motion } from 'framer-motion';
import { BedDouble, Bus, Car, Utensils, Waves, Sparkles } from 'lucide-react';
import type { Expense } from '../types/tripmate';

export type TravelVisualKind = 'bus' | 'resort' | 'food' | 'auto' | 'beach' | 'other';

export function getTravelVisualKind(expense: Expense): TravelVisualKind {
  const title = expense.title.toLowerCase();
  if (title.includes('bus') || title.includes('sleeper')) return 'bus';
  if (title.includes('marine drive') || title.includes('inani') || title.includes('patuartek')) return 'beach';
  if (title.includes('auto') || title.includes('transport')) return 'auto';
  if (expense.category === 'Hotel and Resort' || title.includes('resort') || title.includes('hotel')) return 'resort';
  if (expense.category === 'Food' || title.includes('food') || title.includes('lunch') || title.includes('dinner')) return 'food';
  return 'other';
}

const STYLE_MAP: Record<TravelVisualKind, { bg: string; iconColor: string; label: string }> = {
  bus: { bg: 'from-cyan-500/25 to-blue-600/25 border-cyan-400/35', iconColor: 'text-cyan-300', label: 'Bus' },
  resort: { bg: 'from-violet-500/25 to-indigo-600/25 border-violet-400/35', iconColor: 'text-violet-300', label: 'Stay' },
  food: { bg: 'from-amber-500/25 to-orange-600/25 border-amber-400/35', iconColor: 'text-amber-300', label: 'Food' },
  auto: { bg: 'from-emerald-500/25 to-teal-600/25 border-emerald-400/35', iconColor: 'text-emerald-300', label: 'Auto' },
  beach: { bg: 'from-sky-500/25 to-cyan-600/25 border-sky-400/35', iconColor: 'text-sky-300', label: 'Sightseeing' },
  other: { bg: 'from-slate-500/25 to-slate-600/25 border-slate-400/30', iconColor: 'text-slate-300', label: 'Expense' }
};

export function TravelIconBadge({
  expense,
  size = 'md'
}: {
  expense: Expense;
  size?: 'sm' | 'md' | 'lg';
}) {
  const kind = getTravelVisualKind(expense);
  const style = STYLE_MAP[kind];

  const boxClass =
    size === 'lg'
      ? 'h-14 w-14 rounded-2xl'
      : size === 'sm'
      ? 'h-9 w-9 rounded-xl'
      : 'h-11 w-11 rounded-2xl';
  const iconClass =
    size === 'lg' ? 'h-7 w-7' : size === 'sm' ? 'h-4.5 w-4.5' : 'h-5.5 w-5.5';

  const animation =
    kind === 'bus'
      ? { x: [-2, 2, -2], transition: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' as const } }
      : kind === 'auto'
      ? { y: [0, -2, 0], x: [-1, 1, -1], transition: { duration: 1.9, repeat: Infinity, ease: 'easeInOut' as const } }
      : kind === 'food'
      ? { y: [0, -2.5, 0], scale: [1, 1.04, 1], transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' as const } }
      : kind === 'beach'
      ? { rotate: [-4, 4, -4], transition: { duration: 3.1, repeat: Infinity, ease: 'easeInOut' as const } }
      : { scale: [1, 1.05, 1], transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' as const } };

  const Icon =
    kind === 'bus'
      ? Bus
      : kind === 'resort'
      ? BedDouble
      : kind === 'food'
      ? Utensils
      : kind === 'auto'
      ? Car
      : kind === 'beach'
      ? Waves
      : Sparkles;

  return (
    <div
      className={`${boxClass} shrink-0 bg-gradient-to-br ${style.bg} border flex items-center justify-center shadow-inner overflow-hidden`}
      aria-label={style.label}
    >
      <motion.div animate={animation}>
        <Icon className={`${iconClass} ${style.iconColor}`} />
      </motion.div>
    </div>
  );
}

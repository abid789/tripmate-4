import React from 'react';
import { BedDouble, Bus, Car, Receipt, Utensils, Waves } from 'lucide-react';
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
  bus: { bg: 'bg-[#E8F0EC] border-[#D0DFD7]', iconColor: 'text-[#143D32]', label: 'বাস' },
  resort: { bg: 'bg-[#EEF1F3] border-[#D7DFE4]', iconColor: 'text-[#2F4858]', label: 'রিসোর্ট' },
  food: { bg: 'bg-[#FBF3E7] border-[#ECD9BC]', iconColor: 'text-[#9A5B13]', label: 'খাবার' },
  auto: { bg: 'bg-[#ECF2EF] border-[#D2E0D8]', iconColor: 'text-[#2D6A4F]', label: 'অটো' },
  beach: { bg: 'bg-[#EBF2F4] border-[#CFE0E5]', iconColor: 'text-[#2D5F6E]', label: 'ঘোরাঘুরি' },
  other: { bg: 'bg-[#F1F0EA] border-[#E0DDD4]', iconColor: 'text-[#53605B]', label: 'খরচ' }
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
      ? 'h-12 w-12 rounded-xl'
      : size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : 'h-10 w-10 rounded-xl';
  const iconClass =
    size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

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
      : Receipt;

  return (
    <div
      className={`${boxClass} shrink-0 ${style.bg} border flex items-center justify-center`}
      aria-label={style.label}
    >
      <Icon className={`${iconClass} ${style.iconColor}`} strokeWidth={1.85} />
    </div>
  );
}

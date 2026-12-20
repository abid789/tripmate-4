import React from 'react';

type BadgeTone = 'cyan' | 'violet' | 'emerald' | 'rose' | 'amber' | 'slate' | 'blue' | 'pink';

const TONES: Record<BadgeTone, string> = {
  cyan: 'bg-[#E8F0EC] text-[#143D32] border-[#C9DBD2]',
  violet: 'bg-[#EEF1F3] text-[#354B57] border-[#D4DDE2]',
  emerald: 'bg-[#EAF3EE] text-[#2D6A4F] border-[#C5DDD0]',
  rose: 'bg-[#F9ECEC] text-[#A93A3A] border-[#E7C6C6]',
  amber: 'bg-[#FBF3E7] text-[#9A5B13] border-[#EBD5B3]',
  slate: 'bg-[#F1F0EA] text-[#53605B] border-[#E0DDD4]',
  blue: 'bg-[#EBF0F4] text-[#2F4858] border-[#CDD8E0]',
  pink: 'bg-[#F7EEEF] text-[#8E4A53] border-[#E5CFD2]'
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
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-normal whitespace-nowrap ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

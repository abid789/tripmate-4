import React from 'react';
import type { Member, MemberId } from '../../types/tripmate';

interface AvatarProps {
  member: Member;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnline?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-14 h-14 text-lg'
};

/** Refined muted member identity palette (consistent across all screens). */
const MEMBER_BG: Record<MemberId, string> = {
  abid: '#143D32',   // Deep Forest Green
  fardin: '#2F4858', // Muted Slate Navy
  neha: '#4A6B5D',   // Soft Sage
  mimma: '#8C5A3C'   // Warm Terracotta
};

export function Avatar({ member, size = 'md', showOnline = false, className = '' }: AvatarProps) {
  const bg = MEMBER_BG[member.id] ?? '#143D32';
  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} rounded-full flex items-center justify-center font-display font-semibold text-[#FFFFFF] ring-2 ring-white`}
        style={{ backgroundColor: bg }}
        title={member.name}
      >
        {member.initials}
      </div>
      {showOnline && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 block rounded-full border-2 border-white ${
            size === 'xs' || size === 'sm' ? 'w-2.5 h-2.5' : 'w-3 h-3'
          } ${member.online !== false ? 'bg-[#2D6A4F]' : 'bg-[#9AA39E]'}`}
        />
      )}
    </div>
  );
}

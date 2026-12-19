import React from 'react';
import type { Member } from '../../types/tripmate';

interface AvatarProps {
  member: Member;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnline?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-xl'
};

export function Avatar({ member, size = 'md', showOnline = false, className = '' }: AvatarProps) {
  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} rounded-full bg-gradient-to-br ${member.gradient} flex items-center justify-center font-display font-bold text-white shadow-lg ring-2 ring-white/15`}
        title={member.name}
      >
        {member.initials}
      </div>
      {showOnline && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 block rounded-full border-2 border-[#070C17] ${
            size === 'xs' || size === 'sm' ? 'w-2.5 h-2.5' : 'w-3 h-3'
          } ${member.online !== false ? 'bg-emerald-400' : 'bg-slate-500'}`}
        />
      )}
    </div>
  );
}

import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Minimal geometric TRIPMATE 4 brand mark.
 * Deep Forest Green rounded square with editorial "T" path & subtle compass point.
 */
export function BrandMark({ size = 'md', className = '' }: BrandMarkProps) {
  const dim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9';
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      className={`${dim} shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="128" height="128" rx="30" fill="#143D32" />
      <path d="M32 42H78" stroke="#F6F5F0" strokeWidth="9" strokeLinecap="round" />
      <path d="M55 42V88" stroke="#F6F5F0" strokeWidth="9" strokeLinecap="round" />
      <circle cx="84" cy="76" r="14" stroke="#C6A969" strokeWidth="7.5" />
      <path d="M79 76L84 71L89 76L84 81Z" fill="#F6F5F0" />
    </svg>
  );
}

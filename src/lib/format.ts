import { poishaToBdt } from './finance';

export const MONTH_NAMES = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
] as const;

export const SHORT_MONTH_NAMES = [
  'জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'
] as const;

/** Format integer poisha as BDT string with ৳ symbol (e.g. ৳34,500 or ৳100.03). */
export function formatBDT(poisha: number, options?: { showDecimals?: boolean; signed?: boolean }): string {
  const bdt = poishaToBdt(poisha);
  const abs = Math.abs(bdt);
  const hasFraction = Math.round(Math.abs(poisha)) % 100 !== 0;
  const decimals = options?.showDecimals ?? hasFraction ? 2 : 0;

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(abs);

  if (options?.signed) {
    if (poisha > 0) return `+৳${formatted}`;
    if (poisha < 0) return `-৳${formatted}`;
    return `৳${formatted}`;
  }
  return poisha < 0 ? `-৳${formatted}` : `৳${formatted}`;
}

/** Build ISO date string YYYY-MM-DD from configurable tour year, month (1..12), and dayNumber (1..5). */
export function getTourDateISO(tourYear: number, tourMonth: number, dayNumber: number): string {
  const dayOfMonth = 20 + dayNumber; // Day 1 -> 21st ... Day 5 -> 25th
  const m = String(tourMonth).padStart(2, '0');
  const d = String(dayOfMonth).padStart(2, '0');
  return `${tourYear}-${m}-${d}`;
}

/** Human-friendly short tour date, e.g. "21 Dec" */
export function formatShortTourDate(tourYear: number, tourMonth: number, dayNumber: number): string {
  const dayOfMonth = 20 + dayNumber;
  const month = SHORT_MONTH_NAMES[(tourMonth - 1 + 12) % 12];
  return `${dayOfMonth} ${month} ${tourYear}`;
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'এইমাত্র';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 10) return 'এইমাত্র';
  if (diffSec < 60) return `${diffSec} সেকেন্ড আগে`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} মিনিট আগে`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ঘণ্টা আগে`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} দিন আগে`;
  return date.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
}

export function formatClockTime(isoString: string | null): string {
  if (!isoString) return 'এখনো সিঙ্ক হয়নি';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'অজানা';
  return d.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function createId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 10)
    : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${rand}`;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'TM4-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/** Resolve a public asset URL safely under both root (/) and subpath (/tripmate-4/) hosting. */
export function resolveAssetUrl(url?: string): string | undefined {
  if (!url) return url;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  const clean = url.replace(/^\/+/, '');
  return `${base}${clean}`;
}

export function ordinalDay(day: number): string {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1: return `${day}st`;
    case 2: return `${day}nd`;
    case 3: return `${day}rd`;
    default: return `${day}th`;
  }
}

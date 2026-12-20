import type { ExpenseCategory, MemberId, PaymentMethod } from '../types/tripmate';

/** Bangla display names keyed by canonical member ID (never mutates DB IDs!). */
export const BN_MEMBER_NAME: Record<MemberId, string> = {
  abid: 'আবিদ',
  fardin: 'ফারদিন',
  neha: 'নেহা',
  mimma: 'মিম্মা'
};

export const BN_MEMBER_TAGLINE: Record<MemberId, string> = {
  abid: 'রুট পরিকল্পক',
  fardin: 'ব্যবস্থাপনা',
  neha: 'খাবার ও স্পট',
  mimma: 'স্মৃতি সংরক্ষক'
};

export const BN_CATEGORY: Record<ExpenseCategory, string> = {
  Transportation: 'যাতায়াত',
  'Hotel and Resort': 'হোটেল ও রিসোর্ট',
  Food: 'খাবার',
  Shopping: 'কেনাকাটা',
  Activities: 'কার্যক্রম',
  Tickets: 'টিকিট',
  Personal: 'ব্যক্তিগত',
  Miscellaneous: 'অন্যান্য'
};

export const BN_PAYMENT_METHOD: Record<PaymentMethod, string> = {
  Cash: 'নগদ',
  bKash: 'বিকাশ',
  Nagad: 'নগদ (অ্যাপ)',
  Card: 'কার্ড',
  Bank: 'ব্যাংক',
  Other: 'অন্যান্য'
};

/** Exact Bangla titles for the 13 seeded tour expenses (so even existing synced DB rows display cleanly in Bangla!). */
export const BN_EXPENSE_TITLE: Record<string, string> = {
  'plan-d1-hanif': 'ঢাকা থেকে মেরিনজা হানিফ বাস',
  'plan-d2-resort': 'মেরিনজা রিসোর্ট',
  'plan-d2-food': 'দিন ২ খাবার',
  'plan-d3-transport': 'মেরিনজা থেকে বিচ ভ্যালি যাতায়াত',
  'plan-d3-package': 'বিচ ভ্যালি রিসোর্ট থাকা + খাবার প্যাকেজ',
  'plan-d4-auto': 'বিচ ভ্যালি থেকে কক্সবাজার শহর অটো',
  'plan-d4-hotel': 'হোটেল রিগ্যাল পার্ক (বুফে নাস্তাসহ)',
  'plan-d4-lunch': 'দিন ৪ দুপুরের খাবার',
  'plan-d4-dinner': 'দিন ৪ রাতের খাবার',
  'plan-d5-lunch': 'দিন ৫ দুপুরের খাবার',
  'plan-d5-auto': 'রিজার্ভ অটো: মেরিন ড্রাইভ, ইনানী ও পাটুয়ারটেক রাউন্ড ট্রিপ',
  'plan-d5-dinner': 'দিন ৫ রাতের খাবার',
  'plan-d5-sleeper': 'কক্সবাজার থেকে ঢাকা স্লিপার বাস'
};

export const BN_EXPENSE_LOCATION: Record<string, string> = {
  'plan-d1-hanif': 'ঢাকা → মেরিনজা ভ্যালি',
  'plan-d2-resort': 'মেরিনজা ভ্যালি, লামা',
  'plan-d2-food': 'মেরিনজা ভ্যালি',
  'plan-d3-transport': 'মেরিনজা ভ্যালি → মেরিন ড্রাইভ বিচ ভ্যালি',
  'plan-d3-package': 'মেরিন ড্রাইভ বিচ ভ্যালি রিসোর্ট',
  'plan-d4-auto': 'বিচ ভ্যালি → কক্সবাজার শহর',
  'plan-d4-hotel': 'হোটেল রিগ্যাল পার্ক, কক্সবাজার',
  'plan-d4-lunch': 'কক্সবাজার শহর',
  'plan-d4-dinner': 'কক্সবাজার শহর',
  'plan-d5-lunch': 'কক্সবাজার শহর',
  'plan-d5-auto': 'কক্সবাজার → মেরিন ড্রাইভ → ইনানী → পাটুয়ারটেক → ফেরত',
  'plan-d5-dinner': 'কক্সবাজার শহর',
  'plan-d5-sleeper': 'কক্সবাজার → ঢাকা'
};

export const BN_EXPENSE_INCLUDED_NOTE: Record<string, string> = {
  'plan-d3-package': 'থাকা ও খাবার দুটিই অন্তর্ভুক্ত — অতিরিক্ত কিছু না হলে আলাদা দিন ৩-এর খাবার বা থাকার খরচ যোগ করবেন না।',
  'plan-d4-hotel': '২৫শে তারিখের সকালের বুফে নাস্তা অন্তর্ভুক্ত (অতিরিক্ত খরচ ৳০)।'
};

export const BN_EXPENSE_NOTE: Record<string, string> = {
  'plan-d1-hanif': 'রাতে হানিফ বাসে যাত্রা (জনপ্রতি ৳১,১৫০ × ৪ জন = ৳৪,৬০০)।',
  'plan-d2-resort': '৪ জনের রাত্রিযাপনের গ্রুপ রিসোর্ট খরচ।',
  'plan-d2-food': 'মেরিনজা ভ্যালিতে সারাদিনের খাবার (জনপ্রতি ৳৮০০ × ৪ = ৳৩,২০০)।',
  'plan-d3-transport': 'সকালে মেরিন ড্রাইভে যাওয়ার খরচ (জনপ্রতি ৳২০০ × ৪ = ৳৮০০)।',
  'plan-d3-package': 'থাকা ও খাবারসহ সম্পূর্ণ প্যাকেজ (জনপ্রতি ৳১,৭০০ × ৪ = ৳৬,৮০০)।',
  'plan-d4-auto': 'সকালের অটো ভাড়া (জনপ্রতি ৳৫০ × ৪ = ৳২০০)।',
  'plan-d4-hotel': 'মোট গ্রুপ রুম খরচ ৳৫,৫০০। ২৫শে দুপুর ১২:০০ টায় চেকআউট।',
  'plan-d4-lunch': 'কক্সবাজার শহরে দুপুরের খাবার (জনপ্রতি ৳২০০ × ৪ = ৳৮০০)।',
  'plan-d4-dinner': 'কক্সবাজার শহরে রাতের খাবার (জনপ্রতি ৳১০০ × ৪ = ৳৪০০)।',
  'plan-d5-lunch': 'দুপুর ১২:০০ টায় চেকআউটের পর দুপুরের খাবার (জনপ্রতি ৳১৫০ × ৪ = ৳৬০০)।',
  'plan-d5-auto': '৳১,০০০ হলো ৪ জনের মোট গ্রুপ ভাড়া (জনপ্রতি নয়)। সম্পূর্ণ ঘোরাঘুরির রাউন্ড ট্রিপ।',
  'plan-d5-dinner': 'স্লিপার বাসে ওঠার আগে রাতের খাবার (জনপ্রতি ৳১৫০ × ৪ = ৳৬০০)।',
  'plan-d5-sleeper': 'ঢাকা ফেরার রাতের স্লিপার বাস (জনপ্রতি ৳১,০০০ × ৪ = ৳৪,০০০)। যাত্রার শেষ ইভেন্ট।'
};

export function bnMemberName(id: MemberId | string, fallback?: string): string {
  return BN_MEMBER_NAME[id as MemberId] ?? fallback ?? id;
}

export function bnMemberTagline(id: MemberId | string, fallback?: string): string {
  return BN_MEMBER_TAGLINE[id as MemberId] ?? fallback ?? '';
}

export function bnCategory(cat: ExpenseCategory): string {
  return BN_CATEGORY[cat] ?? cat;
}

export function bnPaymentMethod(pm: PaymentMethod): string {
  return BN_PAYMENT_METHOD[pm] ?? pm;
}

export function bnExpenseTitle(id: string, fallback: string): string {
  return BN_EXPENSE_TITLE[id] ?? fallback;
}

export function bnExpenseLocation(id: string, fallback: string): string {
  return BN_EXPENSE_LOCATION[id] ?? fallback;
}

export function bnExpenseIncludedNote(id: string, fallback?: string): string | undefined {
  return BN_EXPENSE_INCLUDED_NOTE[id] ?? fallback;
}

export function bnExpenseNote(id: string, fallback: string): string {
  return BN_EXPENSE_NOTE[id] ?? fallback;
}

export function bnDayOrdinal(dayOfMonth: number): string {
  if (dayOfMonth === 21) return '২১শে';
  if (dayOfMonth === 22) return '২২শে';
  if (dayOfMonth === 23) return '২৩শে';
  if (dayOfMonth === 24) return '২৪শে';
  if (dayOfMonth === 25) return '২৫শে';
  return `${dayOfMonth} তারিখ`;
}

export function toBnDigits(input: string | number): string {
  const map: Record<string, string> = {
    '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
    '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯'
  };
  return String(input).replace(/[0-9]/g, (d) => map[d] ?? d);
}

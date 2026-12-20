import type { AppNotification, NotificationCategory } from '../types/tripmate';

const PREFS_KEY_PREFIX = 'tripmate4_notif_prefs_v1_';

export interface NotificationPrefs {
  browserAlertsEnabled: boolean;
  categories: Record<NotificationCategory, boolean>;
}

export const ALL_NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  'expense',
  'contribution',
  'settlement',
  'itinerary',
  'poll',
  'reminder'
];

export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  expense: 'খরচ',
  contribution: 'জমা',
  settlement: 'নিষ্পত্তি',
  itinerary: 'ভ্রমণসূচি',
  poll: 'পোল',
  reminder: 'রিমাইন্ডার'
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  browserAlertsEnabled: true,
  categories: {
    expense: true,
    contribution: true,
    settlement: true,
    itinerary: true,
    poll: true,
    reminder: true
  }
};

export function loadNotificationPrefs(memberId: string): NotificationPrefs {
  try {
    const raw = localStorage.getItem(`${PREFS_KEY_PREFIX}${memberId}`);
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      browserAlertsEnabled: parsed.browserAlertsEnabled ?? true,
      categories: {
        ...DEFAULT_NOTIFICATION_PREFS.categories,
        ...(parsed.categories ?? {})
      }
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export function saveNotificationPrefs(memberId: string, prefs: NotificationPrefs): void {
  try {
    localStorage.setItem(`${PREFS_KEY_PREFIX}${memberId}`, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * Show a native OS/browser notification via Service Worker when available (works while
 * tab/app is backgrounded), falling back cleanly to the Notification API.
 * Fails silently when unsupported or denied.
 */
export async function showNativeNotification(notif: AppNotification): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body: notif.body,
    tag: notif.eventId ?? notif.id,
    icon: `${import.meta.env.BASE_URL}icons/icon.svg`,
    badge: `${import.meta.env.BASE_URL}icons/icon.svg`,
    data: {
      targetPage: notif.targetPage,
      targetExpenseId: notif.targetExpenseId
    }
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(notif.title, options);
        return;
      }
    }
    new Notification(notif.title, options);
  } catch {
    // never disrupt user workflow on OS notification errors
  }
}

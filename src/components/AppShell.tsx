import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeftRight,
  Bell,
  CalendarDays,
  CheckSquare,
  Cloud,
  CloudOff,
  CloudSun,
  Dices,
  Home,
  Image,
  LogIn,
  MapPin,
  Menu,
  PieChart,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  StickyNote,
  User,
  Users,
  Vote,
  WifiOff,
  X
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { NotificationCategory, PageId } from '../types/tripmate';
import { Avatar } from './ui/Avatar';
import { BrandMark } from './BrandMark';
import { formatClockTime, formatRelativeTime } from '../lib/format';
import { bnMemberName } from '../lib/i18nBn';
import {
  ALL_NOTIFICATION_CATEGORIES,
  getBrowserNotificationPermission,
  loadNotificationPrefs,
  NOTIFICATION_CATEGORY_LABELS,
  requestBrowserNotificationPermission,
  saveNotificationPrefs,
  type NotificationPrefs
} from '../lib/notifications';

interface NavItem {
  id: PageId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'primary' | 'finance' | 'plan' | 'room';
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'হোম ড্যাশবোর্ড', shortLabel: 'হোম', icon: Home, group: 'primary' },
  { id: 'expenses', label: 'খরচের খাতা', shortLabel: 'খরচ', icon: Receipt, group: 'primary' },
  { id: 'activity', label: 'লাইভ কার্যক্রম', shortLabel: 'কার্যক্রম', icon: Activity, group: 'primary' },
  { id: 'gallery', label: 'ভ্রমণ স্মৃতি', shortLabel: 'স্মৃতি', icon: Image, group: 'primary' },
  { id: 'members', label: 'সদস্য ও প্রোফাইল', shortLabel: 'প্রোফাইল', icon: User, group: 'primary' },

  { id: 'progress', label: 'দলের অগ্রগতি', shortLabel: 'অগ্রগতি', icon: Users, group: 'finance' },
  { id: 'settlement', label: 'চূড়ান্ত হিসাব', shortLabel: 'নিষ্পত্তি', icon: ArrowLeftRight, group: 'finance' },
  { id: 'budget', label: 'বাজেট ও বিশ্লেষণ', shortLabel: 'বাজেট', icon: PieChart, group: 'finance' },

  { id: 'itinerary', label: 'ভ্রমণ পরিকল্পনা', shortLabel: 'পরিকল্পনা', icon: CalendarDays, group: 'plan' },
  { id: 'map', label: 'রুট ম্যাপ ও লোকেশন', shortLabel: 'ম্যাপ', icon: MapPin, group: 'plan' },
  { id: 'ludo', label: 'ট্রিপমেট লুডো', shortLabel: 'লুডো', icon: Dices, group: 'plan' },
  { id: 'polls', label: 'ভোট ও পোল', shortLabel: 'পোল', icon: Vote, group: 'plan' },
  { id: 'weather', label: 'আবহাওয়া', shortLabel: 'আবহাওয়া', icon: CloudSun, group: 'plan' },
  { id: 'notes', label: 'শেয়ার্ড নোট', shortLabel: 'নোট', icon: StickyNote, group: 'plan' },
  { id: 'checklist', label: 'প্যাকিং তালিকা', shortLabel: 'তালিকা', icon: CheckSquare, group: 'plan' },

  { id: 'join', label: 'ট্রিপ রুম ও সিঙ্ক', shortLabel: 'রুম', icon: LogIn, group: 'room' },
  { id: 'settings', label: 'সেটিংস', shortLabel: 'সেটিংস', icon: Settings, group: 'room' }
];

const MOBILE_PRIMARY: PageId[] = ['home', 'expenses', 'activity', 'gallery', 'members'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    state,
    activePage,
    setActivePage,
    activeMember,
    activeMemberId,
    setActiveMemberId,
    openAddExpenseModal,
    isOnline,
    syncMode,
    lastSyncedAt,
    pendingQueue,
    isSyncing,
    retrySyncQueue,
    openExpenseDetail,
    markNotificationRead,
    markAllNotificationsRead
  } = useTrip();

  const [moreOpen, setMoreOpen] = useState(false);
  const [memberMenuOpen, setMemberMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<NotificationCategory | 'all'>('all');
  const [showNotifPrefs, setShowNotifPrefs] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs(activeMemberId));
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );

  React.useEffect(() => {
    setNotifPrefs(loadNotificationPrefs(activeMemberId));
  }, [activeMemberId]);

  const updateNotifPrefs = (patch: Partial<NotificationPrefs>) => {
    setNotifPrefs((prev) => {
      const next = {
        ...prev,
        ...patch,
        categories: patch.categories ? { ...prev.categories, ...patch.categories } : prev.categories
      };
      saveNotificationPrefs(activeMemberId, next);
      return next;
    });
  };

  const notifications = state.notifications ?? [];
  const visibleNotifications = notifications.filter((n) => {
    if (notifFilter === 'all') return true;
    return (n.category ?? 'reminder') === notifFilter;
  });
  const unreadCount = notifications.filter(
    (n) => n.createdBy !== activeMemberId && !n.readBy.includes(activeMemberId)
  ).length;

  const navigate = (id: PageId) => {
    setActivePage(id);
    setMoreOpen(false);
    setNotifOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pageTitle =
    activePage === 'expense-detail'
      ? 'খরচের বিস্তারিত'
      : NAV_ITEMS.find((i) => i.id === activePage)?.label ?? 'ট্রিপমেট ৪';

  const activeName = bnMemberName(activeMember.id, activeMember.name);

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#18211E] flex">
      {/* Desktop Editorial Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-[#E4E2DA] z-40">
        <div className="px-5 pt-5 pb-4 border-b border-[#EFECE4]">
          <button onClick={() => navigate('home')} className="flex items-center gap-2.5 text-left cursor-pointer">
            <BrandMark size="md" />
            <div>
              <div className="font-display text-[15px] font-bold tracking-tight text-[#18211E] leading-none">
                TRIPMATE <span className="text-[#143D32]">4</span>
              </div>
              <p className="text-[11px] text-[#76827D] mt-1 leading-none">
                মেরিনজা × কক্সবাজার ২০২৬
              </p>
            </div>
          </button>

          <button
            onClick={() => openAddExpenseModal()}
            className="mt-4 w-full tm-btn-primary flex items-center justify-center gap-2 rounded-lg py-2.5 text-[13px] font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            নতুন খরচ যোগ করুন
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {(['primary', 'finance', 'plan', 'room'] as const).map((grp) => {
            const label =
              grp === 'primary'
                ? 'মূল মেনু'
                : grp === 'finance'
                ? 'হিসাব ও বিশ্লেষণ'
                : grp === 'plan'
                ? 'ভ্রমণ ও টুলস'
                : 'রুম ও সেটিংস';
            return (
              <div key={grp}>
                <p className="px-3 mb-1.5 text-[11px] font-medium text-[#76827D]">
                  {label}
                </p>
                <div className="space-y-0.5">
                  {NAV_ITEMS.filter((i) => i.group === grp).map((item) => {
                    const Icon = item.icon;
                    const active = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => navigate(item.id)}
                        className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition cursor-pointer ${
                          active
                            ? 'bg-[#E8F0EC] text-[#143D32] font-semibold'
                            : 'text-[#53605B] hover:bg-[#F6F5F0] hover:text-[#18211E]'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#143D32]' : 'text-[#76827D]'}`} />
                        <span className="truncate">{item.label}</span>
                        {item.id === 'expenses' && (
                          <span className="ml-auto text-[11px] tabular-nums-bdt text-[#76827D]">
                            {state.expenses.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Sync Status + Active Member */}
        <div className="p-3 border-t border-[#EFECE4] space-y-2">
          <div className="rounded-lg bg-[#F6F5F0] px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 font-medium">
              {!isOnline ? (
                <WifiOff className="h-3.5 w-3.5 text-[#A66316]" />
              ) : syncMode === 'cloud' ? (
                <Cloud className="h-3.5 w-3.5 text-[#2D6A4F]" />
              ) : (
                <CloudOff className="h-3.5 w-3.5 text-[#53605B]" />
              )}
              <span className={!isOnline ? 'text-[#A66316]' : syncMode === 'cloud' ? 'text-[#2D6A4F]' : 'text-[#53605B]'}>
                {!isOnline ? 'অফলাইন কিউ' : syncMode === 'cloud' ? 'লাইভ সিঙ্ক চালু' : 'লোকাল মোড'}
              </span>
            </div>
            {pendingQueue.length > 0 && (
              <button
                onClick={retrySyncQueue}
                className="inline-flex items-center gap-1 rounded bg-[#FBF3E7] px-1.5 py-0.5 text-[10px] font-semibold text-[#A66316] cursor-pointer"
              >
                <RefreshCw className={`h-2.5 w-2.5 ${isSyncing ? 'animate-spin' : ''}`} />
                {pendingQueue.length}
              </button>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => setMemberMenuOpen((v) => !v)}
              className="w-full flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-[#F6F5F0] transition cursor-pointer"
            >
              <Avatar member={activeMember} size="sm" showOnline />
              <div className="min-w-0 flex-1 text-left">
                <p className="text-[13px] font-semibold text-[#18211E] truncate">{activeName}</p>
                <p className="text-[11px] text-[#76827D] truncate">সর্বশেষ সিঙ্ক: {formatClockTime(lastSyncedAt)}</p>
              </div>
            </button>
            <AnimatePresence>
              {memberMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className="absolute bottom-full left-0 right-0 mb-2 bg-white border border-[#E4E2DA] rounded-xl p-1.5 shadow-[0_12px_28px_-10px_rgba(24,33,30,0.18)]"
                >
                  <p className="px-2.5 py-1 text-[10px] font-semibold text-[#76827D]">
                    সদস্য পরিবর্তন করুন
                  </p>
                  {state.members.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setActiveMemberId(m.id);
                        setMemberMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition cursor-pointer ${
                        m.id === activeMemberId
                          ? 'bg-[#E8F0EC] text-[#143D32] font-semibold'
                          : 'text-[#53605B] hover:bg-[#F6F5F0]'
                      }`}
                    >
                      <Avatar member={m} size="xs" />
                      <span>{bnMemberName(m.id, m.name)}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Compact Professional Top Header */}
        <header className="sticky top-0 z-30 glass-nav border-b safe-pt">
          <div className="flex h-14 items-center justify-between gap-2.5 px-4 sm:px-6 max-w-6xl mx-auto">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => navigate('home')}
                className="lg:hidden cursor-pointer shrink-0"
                aria-label="হোম"
              >
                <BrandMark size="sm" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-[15px] sm:text-[17px] font-semibold text-[#18211E] truncate leading-tight">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Minimal Sync Status Dot */}
              <button
                onClick={() => navigate('settings')}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                  !isOnline || pendingQueue.length > 0
                    ? 'border-[#EBD5B3] bg-[#FBF3E7] text-[#9A5B13]'
                    : syncMode === 'cloud'
                    ? 'border-[#C5DDD0] bg-[#EAF3EE] text-[#2D6A4F]'
                    : 'border-[#E4E2DA] bg-[#F1F0EA] text-[#53605B]'
                }`}
                title="সিঙ্ক অবস্থা"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    !isOnline || pendingQueue.length > 0
                      ? 'bg-[#A66316]'
                      : syncMode === 'cloud'
                      ? 'bg-[#2D6A4F]'
                      : 'bg-[#76827D]'
                  }`}
                />
                <span>
                  {!isOnline
                    ? 'অফলাইন'
                    : pendingQueue.length > 0
                    ? `${pendingQueue.length}`
                    : syncMode === 'cloud'
                    ? 'লাইভ'
                    : 'লোকাল'}
                </span>
              </button>

              {/* Notification Center Bell */}
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative rounded-lg border border-[#E4E2DA] bg-white hover:bg-[#F6F5F0] p-2 text-[#53605B] hover:text-[#18211E] cursor-pointer transition"
                  aria-label="নোটিফিকেশন"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#A93A3A] text-[9px] font-semibold text-white flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="fixed sm:absolute right-3 sm:right-0 top-15 sm:top-auto sm:mt-2 w-[calc(100vw-24px)] sm:w-96 max-w-sm rounded-xl bg-white border border-[#E4E2DA] p-3.5 shadow-[0_16px_40px_-12px_rgba(24,33,30,0.22)] z-50 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFECE4]">
                        <div>
                          <p className="text-[13px] font-semibold text-[#18211E]">নোটিফিকেশন</p>
                          <p className="text-[11px] text-[#76827D]">
                            {unreadCount > 0 ? `${unreadCount}টি অপঠিত` : 'সব পড়া হয়েছে'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {unreadCount > 0 && (
                            <button
                              onClick={() => void markAllNotificationsRead()}
                              className="rounded-md bg-[#E8F0EC] px-2 py-1 text-[10px] font-semibold text-[#143D32] cursor-pointer"
                            >
                              সব পড়া হয়েছে
                            </button>
                          )}
                          <button
                            onClick={() => setShowNotifPrefs((v) => !v)}
                            className="rounded-md border border-[#E4E2DA] px-2 py-1 text-[10px] font-medium text-[#53605B] hover:bg-[#F6F5F0] cursor-pointer"
                          >
                            {showNotifPrefs ? 'তালিকা' : 'সেটিংস'}
                          </button>
                          <button
                            onClick={() => setNotifOpen(false)}
                            aria-label="বন্ধ করুন"
                            className="p-1 rounded text-[#76827D] hover:bg-[#F6F5F0] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {!showNotifPrefs && browserPerm === 'default' && (
                        <button
                          onClick={async () => {
                            const perm = await requestBrowserNotificationPermission();
                            setBrowserPerm(perm);
                          }}
                          className="w-full rounded-lg border border-[#C9DBD2] bg-[#F2F6F4] hover:bg-[#E8F0EC] px-3 py-2 text-[11px] font-medium text-[#143D32] text-left cursor-pointer"
                        >
                          অন্য সদস্য আপডেট করলে অ্যালার্ট পেতে চালু করুন
                        </button>
                      )}

                      {showNotifPrefs ? (
                        <div className="space-y-2 py-1 text-[11px]">
                          <label className="flex items-center justify-between rounded-lg bg-[#F6F5F0] px-3 py-2 text-[#18211E] cursor-pointer">
                            <span>
                              ফোন/ব্রাউজার অ্যালার্ট (
                              {browserPerm === 'granted'
                                ? 'অনুমোদিত'
                                : browserPerm === 'denied'
                                ? 'বন্ধ'
                                : browserPerm === 'unsupported'
                                ? 'সমর্থিত নয়'
                                : 'অনুমতি দিন'}
                              )
                            </span>
                            <input
                              type="checkbox"
                              checked={notifPrefs.browserAlertsEnabled}
                              onChange={async (e) => {
                                if (e.target.checked && browserPerm === 'default') {
                                  setBrowserPerm(await requestBrowserNotificationPermission());
                                }
                                updateNotifPrefs({ browserAlertsEnabled: e.target.checked });
                              }}
                              className="accent-[#143D32]"
                            />
                          </label>
                          <div className="grid grid-cols-2 gap-1.5">
                            {ALL_NOTIFICATION_CATEGORIES.map((cat) => (
                              <label
                                key={cat}
                                className="flex items-center justify-between rounded-lg border border-[#E4E2DA] px-2.5 py-1.5 text-[#53605B] cursor-pointer"
                              >
                                <span>{NOTIFICATION_CATEGORY_LABELS[cat]}</span>
                                <input
                                  type="checkbox"
                                  checked={notifPrefs.categories[cat]}
                                  onChange={(e) =>
                                    updateNotifPrefs({
                                      categories: {
                                        ...notifPrefs.categories,
                                        [cat]: e.target.checked
                                      }
                                    })
                                  }
                                  className="accent-[#143D32]"
                                />
                              </label>
                            ))}
                          </div>
                          <p className="text-[10px] text-[#76827D] leading-relaxed">
                            অ্যাপ খোলা বা ব্যাকগ্রাউন্ড ট্যাবে থাকলে রিয়েল-টাইম অ্যালার্ট আসে। সম্পূর্ণ বন্ধ অবস্থায় Web Push পেতে VAPID সার্ভার/Edge Function প্রয়োজন।
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="flex gap-1 overflow-x-auto no-scrollbar pb-0.5">
                            <button
                              onClick={() => setNotifFilter('all')}
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium cursor-pointer border ${
                                notifFilter === 'all'
                                  ? 'bg-[#143D32] text-white border-[#143D32]'
                                  : 'bg-[#F6F5F0] text-[#53605B] border-[#E4E2DA]'
                              }`}
                            >
                              সব
                            </button>
                            {ALL_NOTIFICATION_CATEGORIES.map((cat) => (
                              <button
                                key={cat}
                                onClick={() => setNotifFilter(cat)}
                                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium cursor-pointer border ${
                                  notifFilter === cat
                                    ? 'bg-[#143D32] text-white border-[#143D32]'
                                    : 'bg-[#F6F5F0] text-[#53605B] border-[#E4E2DA]'
                                }`}
                              >
                                {NOTIFICATION_CATEGORY_LABELS[cat]}
                              </button>
                            ))}
                          </div>

                          {visibleNotifications.length === 0 ? (
                            <p className="text-[12px] text-[#76827D] py-6 text-center">কোনো নোটিফিকেশন নেই।</p>
                          ) : (
                            <div className="max-h-72 overflow-y-auto divide-y divide-[#EFECE4]">
                              {visibleNotifications.slice(0, 20).map((n) => {
                                const isUnread =
                                  n.createdBy !== activeMemberId && !n.readBy.includes(activeMemberId);
                                const cat = n.category ?? 'reminder';
                                const actor = state.members.find((m) => m.id === n.createdBy) ?? activeMember;
                                return (
                                  <button
                                    key={n.id}
                                    onClick={() => {
                                      void markNotificationRead(n.id);
                                      setNotifOpen(false);
                                      if (n.targetExpenseId) openExpenseDetail(n.targetExpenseId);
                                      else navigate(n.targetPage);
                                    }}
                                    className={`w-full text-left py-2.5 px-2 flex items-start gap-2.5 cursor-pointer rounded-lg transition ${
                                      isUnread ? 'bg-[#F2F6F4]' : 'hover:bg-[#F6F5F0]'
                                    }`}
                                  >
                                    <Avatar member={actor} size="xs" className="mt-0.5" />
                                    <div className="min-w-0 flex-1 text-[11px]">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-medium text-[#143D32]">
                                          {NOTIFICATION_CATEGORY_LABELS[cat]}
                                        </span>
                                        <span className="text-[10px] text-[#76827D]">
                                          {formatRelativeTime(n.createdAt)}
                                        </span>
                                      </div>
                                      <p className={`mt-0.5 text-[#18211E] ${isUnread ? 'font-semibold' : 'font-medium'}`}>
                                        {n.title}
                                      </p>
                                      <p className="text-[#53605B] mt-0.5 leading-snug">{n.body}</p>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Mobile All-Tools Menu Button */}
              <button
                onClick={() => setMoreOpen(true)}
                className="lg:hidden rounded-lg border border-[#E4E2DA] bg-white hover:bg-[#F6F5F0] p-2 text-[#53605B] cursor-pointer"
                aria-label="সব মেনু ও প্রোফাইল"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Desktop Active Member Pill */}
              <button
                onClick={() => navigate('members')}
                className="hidden lg:inline-flex items-center gap-2 rounded-full border border-[#E4E2DA] bg-white hover:bg-[#F6F5F0] pl-1 pr-3 py-1 transition cursor-pointer"
              >
                <Avatar member={activeMember} size="xs" showOnline />
                <span className="text-[12px] font-semibold text-[#18211E]">{activeName}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 sm:px-6 py-5 pb-24 lg:pb-10 max-w-6xl w-full mx-auto tm-editorial-scope">
          {syncMode === 'local' && activePage !== 'settings' && activePage !== 'join' && (
            <div className="mb-4 rounded-xl border border-[#EBD5B3] bg-[#FBF3E7] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <div className="flex items-center gap-2 text-[#9A5B13]">
                <CloudOff className="h-4 w-4 shrink-0" />
                <span>লোকাল মোড চলছে — ইন্টারনেট এলে সাথে সাথে লাইভ সিঙ্ক হবে।</span>
              </div>
              <button
                onClick={() => navigate('settings')}
                className="font-semibold text-[#143D32] underline underline-offset-2 cursor-pointer"
              >
                সেটিংস
              </button>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Primary Bottom Navigation (Home, Expenses, Activity, Memories, Profile) */}
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/98 backdrop-blur-md border-t border-[#E4E2DA] safe-pb">
        <div className="grid grid-cols-5 h-15 max-w-lg mx-auto px-1">
          {MOBILE_PRIMARY.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active =
              activePage === id || (id === 'expenses' && (activePage === 'expense-detail' || activePage === 'progress'));
            return (
              <button
                key={id}
                onClick={() => navigate(id)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer transition ${
                  active ? 'text-[#143D32]' : 'text-[#76827D]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-full bg-[#143D32]" />
                )}
                <Icon className="h-5 w-5" />
                <span className={`text-[10px] leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Slide-Up All-Tools & Profile Switcher Drawer */}
      <AnimatePresence>
        {moreOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
              className="fixed inset-0 bg-[#18211E]/35 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative w-full max-w-lg bg-white rounded-t-2xl border-t border-[#E4E2DA] p-5 safe-pb max-h-[85vh] overflow-y-auto shadow-2xl"
            >
              <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-[#D2CFC5]" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-[#18211E]">সব মেনু ও প্রোফাইল</h2>
                  <p className="text-[11px] text-[#76827D]">সর্বশেষ সিঙ্ক: {formatClockTime(lastSyncedAt)}</p>
                </div>
                <button
                  onClick={() => setMoreOpen(false)}
                  aria-label="মেনু বন্ধ করুন"
                  className="rounded-lg p-1.5 text-[#53605B] hover:bg-[#F6F5F0] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Switch active member */}
              <div className="mb-4 pb-4 border-b border-[#EFECE4]">
                <p className="text-[11px] text-[#76827D] font-medium mb-2">
                  সক্রিয় সদস্য পরিবর্তন করুন
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {state.members.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setActiveMemberId(m.id);
                        setMoreOpen(false);
                      }}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition cursor-pointer ${
                        m.id === activeMemberId
                          ? 'border-[#143D32] bg-[#E8F0EC]'
                          : 'border-[#E4E2DA] bg-[#F8F7F3]'
                      }`}
                    >
                      <Avatar member={m} size="sm" showOnline />
                      <span className="text-[11px] font-medium text-[#18211E]">{bnMemberName(m.id, m.name)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pb-2">
                {NAV_ITEMS.filter((i) => !MOBILE_PRIMARY.includes(i.id)).map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 transition cursor-pointer ${
                        active
                          ? 'border-[#143D32] bg-[#E8F0EC] text-[#143D32]'
                          : 'border-[#E4E2DA] bg-[#F8F7F3] text-[#53605B] hover:bg-[#EFECE4]'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                      <span className="text-[11px] font-medium text-center leading-tight">{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => {
                  setMoreOpen(false);
                  openAddExpenseModal();
                }}
                className="mt-3 w-full tm-btn-primary rounded-lg py-2.5 text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                নতুন খরচ যোগ করুন
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

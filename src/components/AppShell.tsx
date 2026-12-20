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
  Compass,
  Dices,
  Grid,
  Home,
  Image,
  MapPin,
  PieChart,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  StickyNote,
  Users,
  Vote,
  WifiOff,
  X,
  LogIn
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { PageId } from '../types/tripmate';
import { Avatar } from './ui/Avatar';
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
import type { NotificationCategory } from '../types/tripmate';

interface NavItem {
  id: PageId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'primary' | 'finance' | 'plan' | 'room';
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'আমার খরচ', shortLabel: 'আমার খরচ', icon: Compass, group: 'primary' },
  { id: 'progress', label: 'দলের খরচ', shortLabel: 'দলের খরচ', icon: Users, group: 'primary' },
  { id: 'itinerary', label: 'ভ্রমণ পরিকল্পনা', shortLabel: 'পরিকল্পনা', icon: CalendarDays, group: 'primary' },
  { id: 'settlement', label: 'চূড়ান্ত হিসাব', shortLabel: 'হিসাব', icon: ArrowLeftRight, group: 'primary' },
  { id: 'map', label: 'রুট ম্যাপ ও লোকেশন', shortLabel: 'ম্যাপ', icon: MapPin, group: 'plan' },
  { id: 'ludo', label: '🎲 TRIPMATE LUDO', shortLabel: 'লুডো', icon: Dices, group: 'plan' },
  { id: 'polls', label: 'ভোট ও পোল', shortLabel: 'পোল', icon: Vote, group: 'plan' },
  { id: 'weather', label: 'আবহাওয়া', shortLabel: 'আবহাওয়া', icon: CloudSun, group: 'plan' },
  { id: 'gallery', label: 'ছবি ও ভিডিও', shortLabel: 'গ্যালারি', icon: Image, group: 'plan' },
  { id: 'activity', label: 'লাইভ কার্যক্রম', shortLabel: 'কার্যক্রম', icon: Activity, group: 'plan' },
  { id: 'expenses', label: 'সব খরচের খাতা', shortLabel: 'খাতা', icon: Receipt, group: 'finance' },
  { id: 'members', label: 'সদস্যদের প্রোফাইল', shortLabel: 'সদস্য', icon: Home, group: 'finance' },
  { id: 'budget', label: 'বাজেট', shortLabel: 'বাজেট', icon: PieChart, group: 'finance' },
  { id: 'notes', label: 'শেয়ার্ড নোট', shortLabel: 'নোট', icon: StickyNote, group: 'plan' },
  { id: 'checklist', label: 'প্যাকিং তালিকা', shortLabel: 'তালিকা', icon: CheckSquare, group: 'plan' },
  { id: 'join', label: 'রুম ও সিঙ্ক', shortLabel: 'রুম', icon: LogIn, group: 'room' },
  { id: 'settings', label: 'সেটিংস', shortLabel: 'সেটিংস', icon: Settings, group: 'room' }
];

const MOBILE_PRIMARY: PageId[] = ['home', 'progress', 'itinerary', 'settlement'];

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pageTitle =
    activePage === 'expense-detail'
      ? 'খরচের বিস্তারিত'
      : NAV_ITEMS.find((i) => i.id === activePage)?.label ?? 'ট্রিপমেট ৪';

  const activeName = bnMemberName(activeMember.id, activeMember.name);

  return (
    <div className="min-h-screen app-ambient-bg text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 xl:w-72 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 glass-nav border-r z-40">
        <div className="px-5 pt-6 pb-4">
          <button onClick={() => navigate('home')} className="flex items-center gap-3 text-left group cursor-pointer">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 shadow-lg shadow-cyan-500/20">
              <Compass className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="font-display text-lg font-extrabold tracking-tight text-white">
                ট্রিপমেট <span className="text-cyan-400">৪</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-none mt-0.5 truncate max-w-[165px]">
                মেরিনজা × কক্সবাজার ২০২৬
              </p>
            </div>
          </button>

          <button
            onClick={() => openAddExpenseModal()}
            className="mt-5 w-full gradient-accent-btn flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition active:scale-[0.98] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            নতুন খরচ যোগ করুন
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
          {(['primary', 'finance', 'plan', 'room'] as const).map((grp) => {
            const label =
              grp === 'primary' ? 'মূল মেনু' : grp === 'finance' ? 'হিসাব ও বাজেট' : grp === 'plan' ? 'ট্যুর ওয়ার্কস্পেস' : 'রুম ও সেটিংস';
            return (
              <div key={grp}>
                <p className="px-3 mb-1.5 text-[10px] font-semibold tracking-wider text-slate-500">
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
                        className={`relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                          active
                            ? 'text-white'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="desktop-nav-active"
                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-cyan-500/20 to-violet-500/15 border border-cyan-400/25"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          />
                        )}
                        <Icon className={`relative h-4.5 w-4.5 ${active ? 'text-cyan-300' : ''}`} />
                        <span className="relative truncate">{item.label}</span>
                        {item.id === 'expenses' && (
                          <span className="relative ml-auto rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                            {state.expenses.length}
                          </span>
                        )}
                        {item.id === 'checklist' && (
                          <span className="relative ml-auto rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                            {state.checklist.filter((c) => c.completed).length}/{state.checklist.length}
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

        {/* Active member switcher + Sync card */}
        <div className="p-3 border-t border-white/[0.08] space-y-2">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium">
                {!isOnline ? (
                  <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                ) : syncMode === 'cloud' ? (
                  <Cloud className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <CloudOff className="h-3.5 w-3.5 text-cyan-400" />
                )}
                <span className={!isOnline ? 'text-amber-300' : syncMode === 'cloud' ? 'text-emerald-300' : 'text-cyan-300'}>
                  {!isOnline ? 'অফলাইন কিউ' : syncMode === 'cloud' ? 'লাইভ ক্লাউড সিঙ্ক' : 'লোকাল মোড'}
                </span>
              </div>
              {pendingQueue.length > 0 && (
                <button
                  onClick={retrySyncQueue}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300 cursor-pointer"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  {pendingQueue.length}
                </button>
              )}
            </div>
            <p className="mt-1 text-[10px] text-slate-500">
              সর্বশেষ সিঙ্ক: {formatClockTime(lastSyncedAt)}
            </p>
          </div>

          <div className="relative">
            <button
              onClick={() => setMemberMenuOpen((v) => !v)}
              className="w-full flex items-center gap-2.5 rounded-xl p-2 hover:bg-white/[0.05] transition cursor-pointer"
            >
              <Avatar member={activeMember} size="sm" showOnline />
              <div className="min-w-0 flex-1 text-left">
                <p className="text-sm font-semibold text-white truncate">{activeName}</p>
                <p className="text-[11px] text-slate-400 truncate">সক্রিয় প্রোফাইল · পরিবর্তন</p>
              </div>
            </button>
            <AnimatePresence>
              {memberMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="absolute bottom-full left-0 right-0 mb-2 glass-card rounded-2xl p-2 shadow-2xl border-slate-700/70"
                >
                  <p className="px-2 py-1 text-[10px] text-slate-500 font-semibold">
                    সদস্য পরিবর্তন করুন
                  </p>
                  {state.members.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setActiveMemberId(m.id);
                        setMemberMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm transition cursor-pointer ${
                        m.id === activeMemberId ? 'bg-cyan-500/20 text-white' : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <Avatar member={m} size="xs" />
                      <span>{bnMemberName(m.id, m.name)}</span>
                      {m.id === activeMemberId && (
                        <span className="ml-auto h-2 w-2 rounded-full bg-cyan-400" />
                      )}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 xl:pl-72">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 glass-nav border-b safe-pt">
          <div className="flex h-15 items-center justify-between gap-3 px-4 sm:px-6 max-w-7xl mx-auto">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => navigate('home')}
                className="lg:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-600 shadow-md cursor-pointer"
              >
                <Compass className="h-4.5 w-4.5 text-white" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-lg font-bold text-white truncate leading-tight">
                  {pageTitle}
                </h1>
                <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                  ২১শে–২৫শে · মেরিনজা × কক্সবাজার ২০২৬ · ৪ জন বন্ধু
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Notifications Bell & Complete In-App Notification Center */}
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative rounded-full border border-white/12 bg-white/[0.05] hover:bg-white/[0.1] p-2 text-slate-200 cursor-pointer"
                  aria-label="নোটিফিকেশন"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-[9px] font-bold text-white flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-auto sm:mt-2 w-[calc(100vw-24px)] sm:w-96 max-w-sm rounded-2xl bg-[#0B1222]/98 backdrop-blur-2xl border border-white/20 p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)] z-50 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-white">নোটিফিকেশন সেন্টার</p>
                          <p className="text-[10px] text-slate-400">
                            {unreadCount > 0 ? `${unreadCount}টি অপঠিত আপডেট` : 'সব পড়া হয়েছে'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {unreadCount > 0 && (
                            <button
                              onClick={() => void markAllNotificationsRead()}
                              className="rounded-lg bg-cyan-500/15 border border-cyan-400/30 px-2 py-1 text-[10px] font-semibold text-cyan-200 cursor-pointer"
                            >
                              সব পড়া হয়েছে
                            </button>
                          )}
                          <button
                            onClick={() => setShowNotifPrefs((v) => !v)}
                            className="rounded-lg bg-white/[0.06] hover:bg-white/[0.12] px-2 py-1 text-[10px] font-semibold text-slate-200 cursor-pointer"
                          >
                            {showNotifPrefs ? 'তালিকা' : 'সেটিংস'}
                          </button>
                          <button
                            onClick={() => setNotifOpen(false)}
                            aria-label="বন্ধ করুন"
                            className="text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Browser / OS Push Opt-In Bar */}
                      {!showNotifPrefs && browserPerm === 'default' && (
                        <button
                          onClick={async () => {
                            const perm = await requestBrowserNotificationPermission();
                            setBrowserPerm(perm);
                          }}
                          className="w-full rounded-xl border border-cyan-400/35 bg-cyan-500/12 hover:bg-cyan-500/20 px-3 py-2 text-[11px] font-semibold text-cyan-100 text-left cursor-pointer"
                        >
                          🔔 অন্য বন্ধু কিছু আপডেট করলে অ্যালার্ট পেতে চালু করুন
                        </button>
                      )}

                      {showNotifPrefs ? (
                        <div className="space-y-2 py-1 text-[11px]">
                          <label className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-slate-200 cursor-pointer">
                            <span>ফোন/ব্রাউজার অ্যালার্ট ({browserPerm === 'granted' ? 'অনুমোদিত' : browserPerm === 'denied' ? 'বন্ধ' : browserPerm === 'unsupported' ? 'সমর্থিত নয়' : 'অনুমতি দিন'})</span>
                            <input
                              type="checkbox"
                              checked={notifPrefs.browserAlertsEnabled}
                              onChange={async (e) => {
                                if (e.target.checked && browserPerm === 'default') {
                                  setBrowserPerm(await requestBrowserNotificationPermission());
                                }
                                updateNotifPrefs({ browserAlertsEnabled: e.target.checked });
                              }}
                              className="accent-cyan-400"
                            />
                          </label>
                          <p className="text-[10px] font-bold text-slate-400 px-1 pt-1">ক্যাটাগরি পছন্দ:</p>
                          <div className="grid grid-cols-2 gap-1.5">
                            {ALL_NOTIFICATION_CATEGORIES.map((cat) => (
                              <label
                                key={cat}
                                className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/10 px-2.5 py-1.5 text-slate-200 cursor-pointer"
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
                                  className="accent-cyan-400"
                                />
                              </label>
                            ))}
                          </div>
                          <p className="text-[10px] text-slate-500 px-1 leading-relaxed">
                            নোট: অ্যাপ খোলা বা ব্যাকগ্রাউন্ড ট্যাবে থাকলে রিয়েল-টাইম অ্যালার্ট আসে। সম্পূর্ণ বন্ধ অবস্থায় Web Push পেতে VAPID সার্ভার/Edge Function কনফিগারেশন প্রয়োজন।
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* Category filter chips */}
                          <div className="flex gap-1 overflow-x-auto pb-0.5">
                            <button
                              onClick={() => setNotifFilter('all')}
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
                                notifFilter === 'all'
                                  ? 'bg-cyan-500/25 text-cyan-100 border border-cyan-400/40'
                                  : 'bg-white/[0.04] text-slate-400 border border-white/10'
                              }`}
                            >
                              সব
                            </button>
                            {ALL_NOTIFICATION_CATEGORIES.map((cat) => (
                              <button
                                key={cat}
                                onClick={() => setNotifFilter(cat)}
                                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
                                  notifFilter === cat
                                    ? 'bg-cyan-500/25 text-cyan-100 border border-cyan-400/40'
                                    : 'bg-white/[0.04] text-slate-400 border border-white/10'
                                }`}
                              >
                                {NOTIFICATION_CATEGORY_LABELS[cat]}
                              </button>
                            ))}
                          </div>

                          {visibleNotifications.length === 0 ? (
                            <p className="text-[11px] text-slate-400 py-5 text-center">কোনো নোটিফিকেশন নেই।</p>
                          ) : (
                            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-0.5">
                              {visibleNotifications.slice(0, 20).map((n) => {
                                const isUnread =
                                  n.createdBy !== activeMemberId && !n.readBy.includes(activeMemberId);
                                const cat = n.category ?? 'reminder';
                                return (
                                  <button
                                    key={n.id}
                                    onClick={() => {
                                      void markNotificationRead(n.id);
                                      setNotifOpen(false);
                                      if (n.targetExpenseId) openExpenseDetail(n.targetExpenseId);
                                      else navigate(n.targetPage);
                                    }}
                                    className={`w-full text-left rounded-xl border p-2.5 text-[11px] cursor-pointer transition ${
                                      isUnread
                                        ? 'bg-cyan-500/12 border-cyan-400/35 hover:bg-cyan-500/20'
                                        : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.08]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[9px] font-bold uppercase text-cyan-300">
                                        {NOTIFICATION_CATEGORY_LABELS[cat]}
                                      </span>
                                      <span className="text-[9px] text-slate-400">
                                        {formatRelativeTime(n.createdAt)}
                                      </span>
                                    </div>
                                    <p className={`mt-0.5 font-bold ${isUnread ? 'text-white' : 'text-slate-200'}`}>
                                      {n.title}
                                    </p>
                                    <p className="text-slate-300 mt-0.5 leading-snug">{n.body}</p>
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

              {/* Sync status badge */}
              <button
                onClick={() => navigate('settings')}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                  !isOnline || pendingQueue.length > 0
                    ? 'border-amber-400/35 bg-amber-500/15 text-amber-300'
                    : syncMode === 'cloud'
                    ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                    : 'border-cyan-400/25 bg-cyan-500/10 text-cyan-300'
                }`}
                title="সিঙ্ক অবস্থা ও সেটিংস"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    !isOnline || pendingQueue.length > 0
                      ? 'bg-amber-400 animate-pulse'
                      : syncMode === 'cloud'
                      ? 'bg-emerald-400'
                      : 'bg-cyan-400'
                  }`}
                />
                <span>
                  {!isOnline
                    ? `অফলাইন (${pendingQueue.length})`
                    : pendingQueue.length > 0
                    ? `সিঙ্ক হচ্ছে ${pendingQueue.length}`
                    : syncMode === 'cloud'
                    ? 'লাইভ'
                    : 'লোকাল'}
                </span>
              </button>

              {/* Persistent active member badge */}
              <button
                onClick={() => setMoreOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.11] pl-1 pr-2.5 py-1 transition cursor-pointer lg:hidden"
                aria-label="প্রোফাইল পরিবর্তন বা মেনু খুলুন"
              >
                <Avatar member={activeMember} size="xs" showOnline />
                <span className="text-xs font-bold text-white">{activeName}</span>
              </button>

              <div className="hidden lg:inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 pl-1.5 pr-3 py-1">
                <Avatar member={activeMember} size="xs" showOnline />
                <span className="text-xs font-bold text-cyan-100">{activeName}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 px-4 sm:px-6 py-5 pb-28 lg:pb-10 max-w-7xl w-full mx-auto">
          {syncMode === 'local' && activePage !== 'settings' && activePage !== 'join' && (
            <div className="mb-4 max-w-4xl mx-auto rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <CloudOff className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                <p className="text-amber-100 leading-snug">
                  <strong className="text-amber-200">লোকাল মোড চলছে:</strong>{' '}
                  ইন্টারনেট বা ক্লাউড কানেকশন পাওয়া গেলে সাথে সাথে লাইভ সিঙ্ক চালু হবে।
                </p>
              </div>
              <button
                onClick={() => navigate('settings')}
                className="shrink-0 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 px-2.5 py-1.5 font-semibold text-amber-100 cursor-pointer transition"
              >
                সেটিংস দেখুন →
              </button>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Floating Action Button */}
      {(activePage === 'expenses' || activePage === 'itinerary') && (
        <button
          onClick={() => openAddExpenseModal()}
          className="lg:hidden fixed right-4 bottom-22 z-40 gradient-accent-btn h-13 w-13 rounded-full flex items-center justify-center text-white shadow-2xl shadow-cyan-500/35 active:scale-95 transition cursor-pointer"
          aria-label="নতুন খরচ যোগ করুন"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-40 glass-nav border-t safe-pb">
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
          {MOBILE_PRIMARY.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = activePage === id;
            return (
              <button
                key={id}
                onClick={() => navigate(id)}
                className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer"
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    className="absolute top-1.5 h-7.5 w-12 rounded-2xl bg-cyan-500/18 border border-cyan-400/30"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <Icon className={`relative h-5 w-5 -mt-0.5 transition ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                <span className={`relative text-[10px] leading-none mt-1 ${active ? 'text-cyan-200' : 'text-slate-400'}`}>{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMoreOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
              !MOBILE_PRIMARY.includes(activePage) ? 'text-violet-300' : 'text-slate-400'
            }`}
          >
            <Grid className="h-5 w-5 -mt-0.5" />
            <span className="text-[10px] leading-none mt-1">আরো</span>
          </button>
        </div>
      </nav>

      {/* Mobile Slide-Up More Drawer */}
      <AnimatePresence>
        {moreOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative w-full max-w-lg glass-card rounded-t-3xl border-t border-white/15 p-5 safe-pb max-h-[85vh] overflow-y-auto"
            >
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/20" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">সব পেজ ও প্রোফাইল</h2>
                  <p className="text-xs text-slate-400">সর্বশেষ সিঙ্ক: {formatClockTime(lastSyncedAt)}</p>
                </div>
                <button
                  onClick={() => setMoreOpen(false)}
                  aria-label="মেনু বন্ধ করুন"
                  className="rounded-xl p-2 bg-white/5 text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Switch active traveler */}
              <div className="mb-4">
                <p className="text-[11px] text-slate-500 font-semibold mb-2">
                  সক্রিয় সদস্য নির্বাচন করুন
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {state.members.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setActiveMemberId(m.id);
                        setMoreOpen(false);
                      }}
                      className={`flex flex-col items-center gap-1 rounded-2xl border p-2 transition cursor-pointer ${
                        m.id === activeMemberId
                          ? 'border-cyan-400/50 bg-cyan-500/15'
                          : 'border-white/10 bg-white/[0.03]'
                      }`}
                    >
                      <Avatar member={m} size="sm" showOnline />
                      <span className="text-xs font-medium text-white">{bnMemberName(m.id, m.name)}</span>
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
                      className={`flex flex-col items-center gap-2 rounded-2xl border p-3.5 transition cursor-pointer ${
                        active
                          ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="text-xs font-medium text-center leading-tight">{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

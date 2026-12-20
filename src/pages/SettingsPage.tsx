import React, { useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Cloud,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Smartphone,
  Upload,
  Wifi,
  WifiOff
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import { formatClockTime, MONTH_NAMES } from '../lib/format';
import { exportExpensesCSV, exportTripReportPDF } from '../lib/export';
import { Badge } from '../components/ui/Badge';
import { InstallAppBanner } from '../components/InstallAppBanner';

export function SettingsPage() {
  const {
    state,
    summary,
    updateTourMonthYear,
    updateTripSettings,
    resetDemoData,
    importTripStateJson,
    isOnline,
    syncMode,
    isCloudConfigured,
    lastSyncedAt,
    pendingQueue,
    isSyncing,
    retrySyncQueue,
    pushToast
  } = useTrip();

  const [tripName, setTripName] = useState(state.trip.name);
  const [month, setMonth] = useState(state.trip.tourMonth);
  const [year, setYear] = useState(state.trip.tourYear);
  const [copied, setCopied] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const checkForUpdate = async () => {
    setCheckingUpdate(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            pushToast({ title: 'নতুন আপডেট পাওয়া গেছে!', description: 'অ্যাপটি আপডেট হয়ে রিলোড হচ্ছে...', tone: 'success' });
            window.setTimeout(() => window.location.reload(), 500);
            return;
          }
          pushToast({ title: 'অ্যাপটি একদম আপডেট আছে', description: 'সর্বশেষ ভার্সন চলছে।', tone: 'success' });
        } else {
          window.location.reload();
        }
      } else {
        window.location.reload();
      }
    } catch {
      pushToast({ title: 'আপডেট চেক করা যায়নি', description: 'ইন্টারনেট কানেকশন চেক করুন।', tone: 'warning' });
    } finally {
      setCheckingUpdate(false);
    }
  };

  const exportJsonBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tripmate4-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'ব্যাকআপ ফাইল ডাউনলোড হয়েছে', description: 'WhatsApp বা Messenger-এ শেয়ার করতে পারবেন।', tone: 'success' });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importTripStateJson(text);
    } catch (err) {
      pushToast({ title: 'ইমপোর্ট ব্যর্থ হয়েছে', description: err instanceof Error ? err.message : 'ফাইলটি সঠিক নয়', tone: 'error' });
    } finally {
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    }
  };

  const inviteLink = `${window.location.origin}${window.location.pathname}?room=${state.trip.inviteCode}`;

  const saveGeneral = async () => {
    if (tripName.trim() && tripName !== state.trip.name) {
      await updateTripSettings({ name: tripName.trim() });
    }
    if (month !== state.trip.tourMonth || year !== state.trip.tourYear) {
      await updateTourMonthYear(year, month);
    } else {
      pushToast({ title: 'সেটিংস সেভ হয়েছে', tone: 'success' });
    }
  };

  const copyInvite = async () => {
    await navigator.clipboard.writeText(inviteLink).catch(() => {});
    setCopied(true);
    pushToast({ title: 'ইনভাইট লিংক কপি হয়েছে', tone: 'success' });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Tour Dates & Name */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-cyan-300" />
          <h2 className="font-display text-lg font-bold text-[#18211E]">ট্যুরের বিবরণ ও তারিখ</h2>
        </div>
        <p className="text-xs text-slate-400">
          ভ্রমণের দিনগুলো <strong className="text-[#18211E]">২১শে–২৫শে</strong> থাকবে। মাস বা বছর বদলালে সব খরচের তারিখ আপডেট হয়ে যাবে।
        </p>

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="sm:col-span-3">
            <label className="block text-xs text-slate-300 mb-1">ট্যুরের নাম</label>
            <input
              value={tripName}
              onChange={(e) => setTripName(e.target.value)}
              className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">মাস</label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="w-full rounded-xl bg-[#0D1526] border border-white/12 px-3 py-2.5 text-sm text-[#18211E]"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>{name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">বছর</label>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full rounded-xl bg-[#0D1526] border border-white/12 px-3 py-2.5 text-sm text-[#18211E]"
            >
              {[2025, 2026, 2027, 2028, 2029, 2030].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={saveGeneral}
              className="w-full gradient-accent-btn inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold text-white cursor-pointer"
            >
              <Save className="h-4 w-4" />
              তারিখ সেভ করুন
            </button>
          </div>
        </div>
      </div>

      {/* Sync & Offline Queue */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {isOnline ? <Wifi className="h-5 w-5 text-emerald-400" /> : <WifiOff className="h-5 w-5 text-amber-400" />}
            <h3 className="font-display text-base font-bold text-[#18211E]">সিঙ্ক ও অফলাইন কিউ</h3>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={syncMode === 'cloud' ? 'emerald' : 'cyan'}>
              {syncMode === 'cloud' ? 'লাইভ ক্লাউড সিঙ্ক' : 'লোকাল মোড'}
            </Badge>
            <Badge tone={isOnline ? 'emerald' : 'amber'}>{isOnline ? 'অনলাইন' : 'অফলাইন'}</Badge>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5">
            <p className="text-slate-400">সর্বশেষ সিঙ্ক</p>
            <p className="mt-1 font-mono text-sm font-bold text-[#18211E]">{formatClockTime(lastSyncedAt)}</p>
          </div>
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5">
            <p className="text-slate-400">অপেক্ষমান পরিবর্তন</p>
            <p className={`mt-1 font-mono text-sm font-bold ${pendingQueue.length > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>
              {pendingQueue.length}টি কাজ
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 flex items-center justify-between">
            <div>
              <p className="text-slate-400">রুম ইনভাইট কোড</p>
              <p className="mt-1 font-mono text-sm font-bold text-cyan-300">{state.trip.inviteCode}</p>
            </div>
            <button onClick={copyInvite} className="p-2 rounded-lg bg-white/10 text-[#18211E] cursor-pointer" title="লিংক কপি করুন">
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {pendingQueue.length > 0 && (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 flex items-center justify-between gap-3 text-xs">
            <span className="text-amber-200">
              {pendingQueue.length}টি অফলাইন পরিবর্তন সিঙ্কের অপেক্ষায় আছে।
            </span>
            <button
              onClick={retrySyncQueue}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-400 text-slate-950 font-bold px-3 py-1.5 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              এখনই সিঙ্ক
            </button>
          </div>
        )}
      </div>

      {/* Cloud Status */}
      <div className="glass-card rounded-3xl p-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-emerald-300" />
            <h3 className="font-display text-base font-bold text-[#18211E]">Supabase রিয়েল-টাইম ক্লাউড সিঙ্ক</h3>
          </div>
          <Badge tone={isCloudConfigured ? 'emerald' : 'amber'}>
            {isCloudConfigured ? 'যুক্ত আছে ✓' : 'সেটআপ বাকি'}
          </Badge>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          {isCloudConfigured
            ? 'আবিদ, ফারদিন, নেহা ও মিম্মার ৪টি ফোনেই রিয়েল-টাইম লাইভ সিঙ্ক চালু আছে। যে কেউ নেট অন রেখে কিছু সেভ করলেই সাথে সাথে অন্য সবার ফোনে আপডেট হবে।'
            : 'ক্লাউড সিঙ্ক চালু করতে Supabase বা Firebase কী যুক্ত করুন।'}
        </p>
      </div>

      {/* PWA Install & Auto-Update */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-cyan-300" />
            <h3 className="font-display text-base font-bold text-[#18211E]">অ্যাপ ইনস্টল ও অটো-আপডেট</h3>
          </div>
          <button
            onClick={checkForUpdate}
            disabled={checkingUpdate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-1.5 text-xs font-semibold text-cyan-200 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
            আপডেট চেক করুন
          </button>
        </div>
        <p className="text-xs text-slate-400">
          অ্যাপটি খুললেই নতুন ভার্সন থাকলে নিজে নিজে অটো-আপডেট হয়ে যাবে (সেভ করা কোনো হিসাব মুছবে না)।
        </p>
        <InstallAppBanner compact />
        <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-300">
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1">
            <p className="font-bold text-[#18211E]">অ্যান্ড্রয়েড (Chrome / Edge)</p>
            <p>মেনু (⋮) → <strong>“Install app”</strong> বা <strong>“Add to Home screen”</strong> চাপুন।</p>
          </div>
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1">
            <p className="font-bold text-[#18211E]">আইফোন (Safari)</p>
            <p><strong>Share</strong> (□↑) → <strong>“Add to Home Screen”</strong> → Add চাপুন।</p>
          </div>
        </div>
      </div>

      {/* Reports, Backup & Reset */}
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-slate-300" />
          <div>
            <h3 className="font-display text-base font-bold text-[#18211E]">রিপোর্ট, ব্যাকআপ ও রিসেট</h3>
            <p className="text-xs text-slate-400">CSV/PDF ডাউনলোড বা JSON ব্যাকআপ শেয়ার করুন</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportJson}
          />
          <button
            onClick={exportJsonBackup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/12 hover:bg-emerald-500/22 px-3.5 py-2 text-xs font-semibold text-emerald-200 cursor-pointer"
          >
            <FileJson className="h-3.5 w-3.5" />
            ব্যাকআপ সেভ
          </button>
          <button
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/12 hover:bg-cyan-500/22 px-3.5 py-2 text-xs font-semibold text-cyan-200 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            ব্যাকআপ লোড
          </button>
          <button
            onClick={() => exportExpensesCSV(state.trip, state.expenses, state.members)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-2 text-xs font-semibold text-[#18211E] cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-cyan-300" />
            CSV
          </button>
          <button
            onClick={() => exportTripReportPDF(state.trip, state.expenses, state.members, summary)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-2 text-xs font-semibold text-[#18211E] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-violet-300" />
            PDF
          </button>
          <button
            onClick={() => {
              if (window.confirm('লোকাল ডাটা প্রাথমিক ৳৩৪,৫০০ পরিকল্পিত অবস্থায় রিসেট করবেন?')) {
                resetDemoData();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/12 hover:bg-rose-500/22 px-3.5 py-2 text-xs font-semibold text-rose-200 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            রিসেট
          </button>
        </div>
      </div>
    </div>
  );
}

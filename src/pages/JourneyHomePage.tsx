import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Info,
  Plus,
  Users
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import {
  computeExpenseJourneyDetail,
  computeLiveRefundPreview,
  computeMemberSubmissionProgress,
  getSmartChecklistStatus,
  getWhosNextQueue
} from '../lib/finance';
import { formatBDT, formatRelativeTime, MONTH_NAMES } from '../lib/format';
import {
  bnDayOrdinal,
  bnExpenseIncludedNote,
  bnExpenseTitle,
  bnMemberName
} from '../lib/i18nBn';
import { TravelIconBadge } from '../components/TravelIconBadge';
import { InstallAppBanner } from '../components/InstallAppBanner';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';

export function JourneyHomePage() {
  const {
    state,
    summary,
    journeyExpenses,
    activeMember,
    activeMemberId,
    openExpenseDetail,
    openAddExpenseModal,
    sendReminderNotification,
    setActivePage,
    getMember
  } = useTrip();

  const monthLabel = MONTH_NAMES[(state.trip.tourMonth - 1 + 12) % 12];
  const activeName = bnMemberName(activeMember.id, activeMember.name);

  const details = useMemo(
    () => journeyExpenses.map((exp, idx) => ({ exp, detail: computeExpenseJourneyDetail(exp, idx + 1) })),
    [journeyExpenses]
  );

  const memberProgress = useMemo(
    () => computeMemberSubmissionProgress(journeyExpenses),
    [journeyExpenses]
  );

  const myProgress = memberProgress[activeMemberId] ?? { submitted: 0, total: journeyExpenses.length, pendingIds: [] };
  const myPct = myProgress.total > 0 ? Math.round((myProgress.submitted / myProgress.total) * 100) : 0;

  const nextIncomplete = details.find(
    ({ detail }) => detail.memberEntries.find((m) => m.memberId === activeMemberId)?.status === 'waiting'
  ) ?? details.find(({ detail }) => !detail.isFinalized) ?? details[0];

  const verifiedCount = details.filter(({ detail }) => detail.isFinalized).length;
  const whosNextQueue = useMemo(() => getWhosNextQueue(journeyExpenses), [journeyExpenses]);
  const nextWho = whosNextQueue[0] ?? null;
  const nextItinerary = state.itinerary[0] ?? null;
  const pendingSettlementCount = summary.remainingSuggestedTransfers.length;
  const latestActivity = state.activities[0] ?? null;

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <InstallAppBanner compact />

      {/* Personalized Welcome Hero */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 border border-cyan-400/20 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Avatar member={activeMember} size="lg" showOnline />
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                স্বাগতম, <span className="text-gradient">{activeName}</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                চলো ধাপে ধাপে ট্যুরের সব খরচের হিসাব শেষ করি।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Badge tone="cyan">
              ২১শে–২৫শে {monthLabel} {state.trip.tourYear}
            </Badge>
            <button
              onClick={() => setActivePage('progress')}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
            >
              <Users className="h-3 w-3 text-violet-300" />
              দল ({verifiedCount}/{journeyExpenses.length})
            </button>
          </div>
        </div>

        {/* Personal Completion Bar */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">
              তোমার হিসাবের অগ্রগতি:{' '}
              <strong className="text-white tabular-nums-bdt">
                {myProgress.submitted}/{myProgress.total} জমা হয়েছে
              </strong>
            </span>
            <span className="font-mono font-bold text-cyan-300">{myPct}%</span>
          </div>
          <div className="h-3 rounded-full bg-white/[0.08] overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${myPct}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500"
            />
          </div>
        </div>

        {/* Next Expense Primary CTA */}
        {nextIncomplete && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-cyan-500/15 to-violet-500/15 border border-cyan-400/30 p-3.5">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-cyan-300">
                {myProgress.submitted === myProgress.total
                  ? 'তোমার সব এন্ট্রি সম্পন্ন হয়েছে!'
                  : `পরবর্তী ধাপ · খরচ ${nextIncomplete.detail.orderNumber} / ${journeyExpenses.length}`}
              </p>
              <p className="text-sm font-bold text-white truncate mt-0.5">
                {bnExpenseTitle(nextIncomplete.exp.id, nextIncomplete.exp.title)}
              </p>
              <p className="text-[11px] text-slate-300">
                মোট খরচ {formatBDT(nextIncomplete.detail.groupTotalPoisha)} · জনপ্রতি{' '}
                <span className="text-cyan-200 font-semibold">
                  {formatBDT(nextIncomplete.detail.equalSharePoisha)}
                </span>
              </p>
            </div>
            <button
              onClick={() => openExpenseDetail(nextIncomplete.exp.id)}
              className="gradient-accent-btn shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white cursor-pointer active:scale-[0.98] transition"
            >
              {myProgress.submitted === myProgress.total ? 'খরচ দেখুন' : 'পরবর্তী ধাপে যান'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Quick Trip Totals Strip (Integrated Dashboard KPIs) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3 text-center">
            <p className="text-[10px] text-slate-400 font-semibold">মোট বাজেট</p>
            <p className="tabular-nums-bdt text-sm sm:text-base font-bold text-white mt-0.5">
              {formatBDT(summary.totalPlannedPoisha)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3 text-center">
            <p className="text-[10px] text-slate-400 font-semibold">নিশ্চিত খরচ</p>
            <p className="tabular-nums-bdt text-sm sm:text-base font-bold text-cyan-300 mt-0.5">
              {formatBDT(summary.totalConfirmedSharedPoisha)}
            </p>
          </div>
          <button
            onClick={() => setActivePage('settlement')}
            className="rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] p-3 text-center cursor-pointer transition"
          >
            <p className="text-[10px] text-slate-400 font-semibold">বাকি নিষ্পত্তি</p>
            <p className="tabular-nums-bdt text-sm sm:text-base font-bold text-amber-300 mt-0.5">
              {pendingSettlementCount}টি লেনদেন
            </p>
          </button>
          <button
            onClick={() => setActivePage('progress')}
            className="rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] p-3 text-center cursor-pointer transition"
          >
            <p className="text-[10px] text-slate-400 font-semibold">সম্পন্ন খরচ</p>
            <p className="tabular-nums-bdt text-sm sm:text-base font-bold text-emerald-300 mt-0.5">
              {verifiedCount}/{journeyExpenses.length}
            </p>
          </button>
        </div>
      </section>

      {/* Compact Integrated Strip: Who's Next + Next Itinerary + Recent Activity */}
      <section className="grid sm:grid-cols-3 gap-3">
        {/* Who's Next */}
        <div className="glass-card rounded-2xl p-3.5 border border-amber-400/20 flex flex-col justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
              <Bell className="h-3 w-3" /> এখন কার পালা?
            </p>
            {nextWho && nextWho.waitingMemberIds.length > 0 ? (
              <>
                <p className="mt-1 text-xs font-bold text-white leading-snug">
                  {bnMemberName(nextWho.waitingMemberIds[0])}-এর জমা বাকি
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {bnExpenseTitle(nextWho.expenseId, nextWho.expenseTitle)} · {formatRelativeTime(nextWho.updatedAt)}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs font-semibold text-emerald-300">সবার জমা সম্পন্ন!</p>
            )}
          </div>
          {nextWho && nextWho.waitingMemberIds.length > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => openExpenseDetail(nextWho.expenseId)}
                className="flex-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 py-1 text-[11px] font-semibold text-amber-100 cursor-pointer"
              >
                খরচ খুলুন
              </button>
              <button
                onClick={() =>
                  sendReminderNotification(
                    nextWho.waitingMemberIds[0],
                    nextWho.expenseId,
                    bnExpenseTitle(nextWho.expenseId, nextWho.expenseTitle)
                  )
                }
                className="rounded-lg border border-white/15 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/10 cursor-pointer"
                title="রিমাইন্ডার পাঠান"
              >
                <Bell className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {/* Next Itinerary Event */}
        <button
          onClick={() => setActivePage('itinerary')}
          className="glass-card glass-card-hover rounded-2xl p-3.5 text-left flex flex-col justify-between gap-2 cursor-pointer"
        >
          <div>
            <p className="text-[10px] font-bold text-cyan-300 flex items-center gap-1">
              <CalendarDays className="h-3 w-3" /> পরবর্তী ভ্রমণ ধাপ
            </p>
            <p className="mt-1 text-xs font-bold text-white leading-snug line-clamp-2">
              {nextItinerary?.title ?? 'দিন ১: ঢাকা → মেরিনজা ভ্যালি'}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              দিন {nextItinerary?.dayNumber ?? 1} · {nextItinerary?.startTime ?? '22:00'}
            </p>
          </div>
          <span className="text-[11px] text-cyan-300 font-semibold">টাইমলাইন দেখুন →</span>
        </button>

        {/* Recent Activity */}
        <button
          onClick={() => setActivePage('activity')}
          className="glass-card glass-card-hover rounded-2xl p-3.5 text-left flex flex-col justify-between gap-2 cursor-pointer"
        >
          <div>
            <p className="text-[10px] font-bold text-violet-300">সাম্প্রতিক কার্যক্রম</p>
            {latestActivity ? (
              <>
                <p className="mt-1 text-xs font-bold text-white leading-snug line-clamp-2">
                  {bnMemberName(latestActivity.memberId)} · {latestActivity.action}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {formatRelativeTime(latestActivity.timestamp)}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs text-slate-400">এখনো কোনো আপডেট নেই</p>
            )}
          </div>
          <span className="text-[11px] text-violet-300 font-semibold">সব কার্যক্রম →</span>
        </button>
      </section>

      {/* Section Title */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div>
          <h3 className="font-display text-lg font-bold text-white">
            ধাপে ধাপে খরচের তালিকা ({journeyExpenses.length})
          </h3>
          <p className="text-xs text-slate-400">
            যেকোনো কার্ডে চাপ দিয়ে <strong className="text-white">তুমি কত টাকা দিয়েছো</strong> তা লিখো।
          </p>
        </div>
        <button
          onClick={() => openAddExpenseModal({ status: 'planned' })}
          className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.11] px-3 py-2 text-xs font-semibold text-white cursor-pointer shrink-0"
        >
          <Plus className="h-3.5 w-3.5 text-cyan-300" />
          অতিরিক্ত খরচ
        </button>
      </div>

      {/* Chronological 13-Step Expense Cards */}
      <div className="space-y-3">
        {details.map(({ exp, detail }, idx) => {
          const myEntry = detail.memberEntries.find((m) => m.memberId === activeMemberId)!;
          const isAttention =
            detail.overallStatus === 'needs_attention_overpaid' ||
            detail.overallStatus === 'needs_attention_underpaid';
          const isVerified = detail.overallStatus === 'verified';

          const myBadge =
            myEntry.status === 'waiting'
              ? { tone: 'amber' as const, label: 'জমা হয়নি' }
              : myEntry.status === 'verified'
              ? { tone: 'emerald' as const, label: `নিশ্চিত ${formatBDT(myEntry.amountPoisha ?? 0)}` }
              : myEntry.status === 'updated'
              ? { tone: 'blue' as const, label: `আপডেট ${formatBDT(myEntry.amountPoisha ?? 0)}` }
              : myEntry.amountPoisha === 0
              ? { tone: 'cyan' as const, label: 'জমা ৳0' }
              : { tone: 'cyan' as const, label: `জমা ${formatBDT(myEntry.amountPoisha ?? 0)}` };

          const incNote = bnExpenseIncludedNote(exp.id, exp.includedNote);
          const myRefund = computeLiveRefundPreview(exp, activeMemberId);
          const checklistStatus = getSmartChecklistStatus(detail);
          const checklistBadge =
            checklistStatus === 'completed'
              ? { tone: 'emerald' as const, label: 'সম্পন্ন' }
              : checklistStatus === 'needs_verification'
              ? { tone: 'rose' as const, label: 'যাচাই প্রয়োজন' }
              : checklistStatus === 'all_submitted'
              ? { tone: 'blue' as const, label: 'সবার জমা সম্পন্ন' }
              : checklistStatus === 'partially_submitted'
              ? { tone: 'cyan' as const, label: `আংশিক জমা (${detail.submittedCount}/4)` }
              : { tone: 'slate' as const, label: 'শুরু হয়নি' };

          return (
            <motion.button
              key={exp.id}
              type="button"
              onClick={() => openExpenseDetail(exp.id)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.25) }}
              className={`w-full text-left glass-card glass-card-hover rounded-3xl p-4 sm:p-5 border transition cursor-pointer active:scale-[0.99] ${
                isVerified
                  ? 'border-emerald-400/35'
                  : isAttention
                  ? 'border-rose-400/40'
                  : myEntry.status === 'waiting'
                  ? 'border-cyan-400/20'
                  : 'border-white/12'
              }`}
            >
              <div className="flex items-start gap-3.5 sm:gap-4">
                <div className="flex flex-col items-center gap-1.5 shrink-0">
                  <TravelIconBadge expense={exp} size="md" />
                  <span className="font-mono text-[10px] font-bold text-slate-400">
                    #{String(detail.orderNumber).padStart(2, '0')}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold text-cyan-300">
                          দিন {exp.dayNumber} · {bnDayOrdinal(20 + exp.dayNumber)}
                        </span>
                        <Badge tone={checklistBadge.tone}>
                          {checklistStatus === 'completed' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : checklistStatus === 'needs_verification' ? (
                            <AlertTriangle className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {checklistBadge.label}
                        </Badge>
                      </div>
                      <h4 className="mt-1 font-display text-base sm:text-lg font-bold text-white leading-snug">
                        {bnExpenseTitle(exp.id, exp.title)}
                      </h4>
                    </div>

                    <ChevronRight className="h-5 w-5 text-slate-500 shrink-0 mt-1" />
                  </div>

                  {/* Cost & Share row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div>
                        <p className="text-[10px] text-slate-500">মোট খরচ</p>
                        <p className="tabular-nums-bdt text-base sm:text-lg font-extrabold text-white leading-none">
                          {formatBDT(detail.groupTotalPoisha)}
                        </p>
                      </div>
                      <div className="h-6 w-px bg-white/10" />
                      <div>
                        <p className="text-[10px] text-slate-500">সমান ভাগ</p>
                        <p className="tabular-nums-bdt text-sm sm:text-base font-bold text-cyan-300 leading-none">
                          {formatBDT(detail.equalSharePoisha)}/জন
                        </p>
                      </div>
                    </div>

                    <Badge tone={myBadge.tone}>{myBadge.label}</Badge>
                  </div>

                  {/* Side-by-side Refund / Due + exact names for equal ÷4 split */}
                  {myRefund && (
                    <div
                      className={`rounded-2xl border px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                        myRefund.deltaPoisha > 0
                          ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100'
                          : myRefund.deltaPoisha < 0
                          ? 'border-rose-400/30 bg-rose-500/10 text-rose-100'
                          : 'border-white/10 bg-white/[0.03] text-slate-300'
                      }`}
                    >
                      <span className="font-bold">
                        {myRefund.deltaPoisha > 0
                          ? `অতিরিক্ত পাওনা ${formatBDT(myRefund.deltaPoisha)}`
                          : myRefund.deltaPoisha < 0
                          ? `আরও দিতে হবে ${formatBDT(Math.abs(myRefund.deltaPoisha))}`
                          : 'তোমার হিসাব সম্পূর্ণ! (৳0 বাকি)'}
                        {myRefund.isPreview && myRefund.deltaPoisha !== 0 && (
                          <span className="ml-1 text-[10px] font-normal opacity-80">(প্রাক্কলিত)</span>
                        )}
                      </span>
                      {myRefund.counterparties.length > 0 && (
                        <span className="text-[11px] leading-snug">
                          {myRefund.deltaPoisha > 0 ? 'নেবে: ' : 'দেবে: '}
                          {myRefund.counterparties
                            .map(
                              (c) =>
                                `${bnMemberName(c.memberId)} (${formatBDT(c.amountPoisha)})`
                            )
                            .join(', ')}
                        </span>
                      )}
                    </div>
                  )}

                  {/* 4-member mini live indicator strip */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.07]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {detail.memberEntries.map((entry) => {
                        const m = getMember(entry.memberId);
                        const mName = bnMemberName(m.id, m.name);
                        const submitted = entry.status !== 'waiting';
                        return (
                          <span
                            key={entry.memberId}
                            className={`inline-flex items-center gap-1 rounded-full pl-0.5 pr-2 py-0.5 text-[10px] font-medium border ${
                              submitted
                                ? 'bg-emerald-500/12 border-emerald-400/25 text-emerald-200'
                                : 'bg-white/[0.03] border-white/10 text-slate-400'
                            }`}
                          >
                            <Avatar member={m} size="xs" />
                            <span>{mName}</span>
                            <span className="text-[9px] font-bold">
                              {submitted ? '✓' : '—'}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {incNote && (
                    <p className="text-[11px] text-cyan-200/85 flex items-start gap-1.5 pt-0.5">
                      <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-cyan-300" />
                      <span>{incNote}</span>
                    </p>
                  )}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

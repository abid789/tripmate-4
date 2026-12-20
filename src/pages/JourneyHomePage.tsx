import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Plus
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
import { bnDayOrdinal, bnExpenseIncludedNote, bnExpenseTitle, bnMemberName } from '../lib/i18nBn';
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

  const budgetUsedPct =
    summary.totalPlannedPoisha > 0
      ? Math.min(100, Math.round((summary.totalConfirmedSharedPoisha / summary.totalPlannedPoisha) * 100))
      : 0;

  const nextIncomplete =
    details.find(({ detail }) => detail.memberEntries.find((m) => m.memberId === activeMemberId)?.status === 'waiting') ??
    details.find(({ detail }) => !detail.isFinalized) ??
    details[0];

  const verifiedCount = details.filter(({ detail }) => detail.isFinalized).length;
  const whosNextQueue = useMemo(() => getWhosNextQueue(journeyExpenses), [journeyExpenses]);
  const nextWho = whosNextQueue[0] ?? null;
  const nextItinerary = state.itinerary[0] ?? null;
  const recentActivities = state.activities.slice(0, 4);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <InstallAppBanner compact />

      {/* Minimal Editorial Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-1">
        <div>
          <p className="text-[12px] font-medium text-[#143D32]">
            ২১শে–২৫শে {monthLabel} {state.trip.tourYear} · মেরিনজা × কক্সবাজার
          </p>
          <h2 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-[#18211E] leading-tight mt-0.5">
            আপনার ভ্রমণ, একসাথে।
          </h2>
          <p className="text-[13px] text-[#53605B] mt-0.5">
            স্বাগতম, <span className="font-semibold text-[#18211E]">{activeName}</span> · তোমার অগ্রগতি{' '}
            <span className="tabular-nums-bdt font-medium text-[#143D32]">
              {myProgress.submitted}/{myProgress.total} ({myPct}%)
            </span>
          </p>
        </div>

        <button
          onClick={() => openAddExpenseModal({ status: 'planned' })}
          className="tm-btn-primary self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-semibold cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          নতুন খরচ
        </button>
      </div>

      {/* Main Balanced Trip Financial Overview (Single Calm White Panel) */}
      <section className="bg-white border border-[#E4E2DA] rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(24,33,30,0.03)] space-y-5">
        <div className="grid sm:grid-cols-12 gap-5 items-end">
          <div className="sm:col-span-5">
            <p className="text-[12px] font-medium text-[#76827D]">মোট পরিকল্পিত বাজেট</p>
            <p className="tabular-nums-bdt text-[32px] sm:text-[36px] font-bold text-[#18211E] tracking-tight leading-none mt-1.5">
              {formatBDT(summary.totalPlannedPoisha)}
            </p>
            <p className="text-[12px] text-[#53605B] mt-1.5">
              জনপ্রতি <span className="tabular-nums-bdt font-semibold text-[#143D32]">{formatBDT(summary.plannedPerPersonPoisha)}</span> · ৪ জন সমান
            </p>
          </div>

          <div className="sm:col-span-7 grid grid-cols-3 gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 sm:border-l border-[#EFECE4] sm:pl-6">
            <div>
              <p className="text-[11px] text-[#76827D]">নিশ্চিত খরচ</p>
              <p className="tabular-nums-bdt text-[17px] font-semibold text-[#2D6A4F] mt-1">
                {formatBDT(summary.totalConfirmedSharedPoisha)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#76827D]">অবশিষ্ট বাজেট</p>
              <p className="tabular-nums-bdt text-[17px] font-semibold text-[#18211E] mt-1">
                {formatBDT(summary.remainingPlannedBudgetPoisha)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#76827D]">যাচাইকৃত খরচ</p>
              <p className="tabular-nums-bdt text-[17px] font-semibold text-[#18211E] mt-1">
                {verifiedCount}/{journeyExpenses.length}
              </p>
            </div>
          </div>
        </div>

        {/* Budget Utilization Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#76827D]">
            <span>বাজেট ব্যবহার</span>
            <span className="tabular-nums-bdt font-medium text-[#18211E]">{budgetUsedPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#EFECE4] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#143D32] transition-all duration-300"
              style={{ width: `${budgetUsedPct}%` }}
            />
          </div>
        </div>

        {/* Compact Member Overview Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#EFECE4]">
          {state.members.map((m) => {
            const p = memberProgress[m.id] ?? { submitted: 0, total: journeyExpenses.length };
            const isMe = m.id === activeMemberId;
            return (
              <button
                key={m.id}
                onClick={() => setActivePage('members')}
                className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                  isMe ? 'bg-[#F2F6F4] border border-[#D0DFD7]' : 'hover:bg-[#F6F5F0] border border-transparent'
                }`}
              >
                <Avatar member={m} size="sm" showOnline />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#18211E] truncate">
                    {bnMemberName(m.id, m.name)}
                  </p>
                  <p className="text-[11px] text-[#76827D] tabular-nums-bdt">
                    {p.submitted}/{p.total} জমা
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Primary Action Strip: Next Step + Who's Next */}
      <div className="grid sm:grid-cols-2 gap-3.5">
        {nextIncomplete && (
          <div className="bg-[#143D32] text-white rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-[#C9DBD2]">
                {myProgress.submitted === myProgress.total
                  ? 'সব এন্ট্রি সম্পন্ন'
                  : `পরবর্তী ধাপ · খরচ ${nextIncomplete.detail.orderNumber}/${journeyExpenses.length}`}
              </p>
              <p className="text-[16px] font-semibold text-white mt-1 leading-snug">
                {bnExpenseTitle(nextIncomplete.exp.id, nextIncomplete.exp.title)}
              </p>
              <p className="text-[12px] text-[#D8E5DF] mt-1 tabular-nums-bdt">
                মোট {formatBDT(nextIncomplete.detail.groupTotalPoisha)} · জনপ্রতি {formatBDT(nextIncomplete.detail.equalSharePoisha)}
              </p>
            </div>
            <button
              onClick={() => openExpenseDetail(nextIncomplete.exp.id)}
              className="self-start inline-flex items-center gap-1.5 rounded-lg bg-white text-[#143D32] hover:bg-[#F6F5F0] px-3.5 py-2 text-[12px] font-semibold cursor-pointer transition"
            >
              হিসাব দিন
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="bg-white border border-[#E4E2DA] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          {nextWho && nextWho.waitingMemberIds[0] ? (
            <>
              <div>
                <p className="text-[11px] font-medium text-[#9A5B13]">এখন কার পালা?</p>
                <p className="text-[15px] font-semibold text-[#18211E] mt-1">
                  {bnMemberName(nextWho.waitingMemberIds[0])}-এর জমা বাকি
                </p>
                <p className="text-[12px] text-[#53605B] mt-0.5 truncate">
                  {bnExpenseTitle(nextWho.expenseId, nextWho.expenseTitle)} · {formatRelativeTime(nextWho.updatedAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openExpenseDetail(nextWho.expenseId)}
                  className="tm-btn-secondary rounded-lg px-3 py-1.5 text-[12px] font-medium cursor-pointer"
                >
                  খরচ খুলুন
                </button>
                <button
                  onClick={() =>
                    void sendReminderNotification(
                      nextWho.waitingMemberIds[0],
                      nextWho.expenseId,
                      bnExpenseTitle(nextWho.expenseId, nextWho.expenseTitle)
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FBF3E7] hover:bg-[#F5E6CE] px-3 py-1.5 text-[12px] font-medium text-[#9A5B13] cursor-pointer"
                >
                  <Bell className="h-3.5 w-3.5" />
                  রিমাইন্ডার
                </button>
              </div>
            </>
          ) : nextItinerary ? (
            <>
              <div>
                <p className="text-[11px] font-medium text-[#143D32] flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5" />
                  পরবর্তী ভ্রমণ ধাপ
                </p>
                <p className="text-[15px] font-semibold text-[#18211E] mt-1">{nextItinerary.title}</p>
                <p className="text-[12px] text-[#53605B] mt-0.5">
                  দিন {nextItinerary.dayNumber} · {nextItinerary.startTime}
                </p>
              </div>
              <button
                onClick={() => setActivePage('itinerary')}
                className="self-start text-[12px] font-semibold text-[#143D32] hover:underline cursor-pointer"
              >
                পরিকল্পনা দেখুন →
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Clean Editorial Expense Checklist (Flat divided rows inside ONE surface) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-[18px] font-semibold text-[#18211E]">
              খরচের তালিকা ({journeyExpenses.length})
            </h3>
            <p className="text-[12px] text-[#76827D]">
              যেকোনো খরচে ট্যাপ করে নিজের প্রকৃত জমা লিখুন।
            </p>
          </div>
          <button
            onClick={() => setActivePage('progress')}
            className="text-[12px] font-semibold text-[#143D32] hover:underline cursor-pointer"
          >
            দলের অগ্রগতি →
          </button>
        </div>

        <div className="bg-white border border-[#E4E2DA] rounded-2xl overflow-hidden divide-y divide-[#EFECE4]">
          {details.map(({ exp, detail }) => {
            const myEntry = detail.memberEntries.find((m) => m.memberId === activeMemberId)!;
            const myRefund = computeLiveRefundPreview(exp, activeMemberId);
            const checklistStatus = getSmartChecklistStatus(detail);
            const incNote = bnExpenseIncludedNote(exp.id, exp.includedNote);

            const statusBadge =
              checklistStatus === 'completed'
                ? { tone: 'emerald' as const, label: 'সম্পন্ন', icon: CheckCircle2 }
                : checklistStatus === 'needs_verification'
                ? { tone: 'rose' as const, label: 'যাচাই প্রয়োজন', icon: AlertTriangle }
                : checklistStatus === 'all_submitted'
                ? { tone: 'blue' as const, label: 'সব জমা', icon: Clock }
                : checklistStatus === 'partially_submitted'
                ? { tone: 'cyan' as const, label: `${detail.submittedCount}/4 জমা`, icon: Clock }
                : { tone: 'slate' as const, label: 'শুরু হয়নি', icon: Clock };

            const StatusIcon = statusBadge.icon;

            const myLabel =
              myEntry.status === 'waiting'
                ? 'জমা বাকি'
                : myEntry.amountPoisha === 0
                ? 'জমা ৳0'
                : `জমা ${formatBDT(myEntry.amountPoisha ?? 0)}`;

            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => openExpenseDetail(exp.id)}
                className="w-full text-left px-4 py-3.5 hover:bg-[#FAF9F5] active:bg-[#F2F1EC] transition cursor-pointer flex items-start gap-3"
              >
                <TravelIconBadge expense={exp} size="md" />

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#18211E] leading-snug">
                        <span className="text-[#76827D] font-normal mr-1.5 tabular-nums-bdt">
                          {String(detail.orderNumber).padStart(2, '0')}.
                        </span>
                        {bnExpenseTitle(exp.id, exp.title)}
                      </p>
                      <p className="text-[11px] text-[#76827D] mt-0.5">
                        দিন {exp.dayNumber} · {bnDayOrdinal(20 + exp.dayNumber)} · সমান ভাগ{' '}
                        <span className="tabular-nums-bdt font-medium text-[#53605B]">
                          {formatBDT(detail.equalSharePoisha)}
                        </span>
                      </p>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-1.5">
                      <div>
                        <p className="tabular-nums-bdt text-[14px] font-semibold text-[#18211E]">
                          {formatBDT(detail.groupTotalPoisha)}
                        </p>
                        <p
                          className={`text-[11px] font-medium tabular-nums-bdt ${
                            myEntry.status === 'waiting' ? 'text-[#9A5B13]' : 'text-[#2D6A4F]'
                          }`}
                        >
                          {myLabel}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[#9AA39E]" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusBadge.tone}>
                      <StatusIcon className="h-3 w-3" />
                      {statusBadge.label}
                    </Badge>

                    <div className="flex items-center gap-1 text-[10px] text-[#76827D]">
                      {detail.memberEntries.map((entry) => {
                        const m = getMember(entry.memberId);
                        const done = entry.status !== 'waiting';
                        return (
                          <span
                            key={entry.memberId}
                            className={`px-1.5 py-0.5 rounded-full font-medium ${
                              done ? 'bg-[#EAF3EE] text-[#2D6A4F]' : 'bg-[#F1F0EA] text-[#76827D]'
                            }`}
                          >
                            {bnMemberName(m.id, m.name).slice(0, 1)}{done ? '✓' : '·'}
                          </span>
                        );
                      })}
                    </div>

                    {myRefund && myRefund.deltaPoisha !== 0 && (
                      <span
                        className={`text-[11px] font-medium tabular-nums-bdt ${
                          myRefund.deltaPoisha > 0 ? 'text-[#2D6A4F]' : 'text-[#A93A3A]'
                        }`}
                      >
                        {myRefund.deltaPoisha > 0
                          ? `পাওনা +${formatBDT(myRefund.deltaPoisha)}`
                          : `বাকি ${formatBDT(Math.abs(myRefund.deltaPoisha))}`}
                        {myRefund.isPreview ? ' (প্রাক্কলিত)' : ''}
                      </span>
                    )}
                  </div>

                  {incNote && (
                    <p className="text-[11px] text-[#53605B] leading-snug">{incNote}</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Recent Activity Timeline */}
      {recentActivities.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[17px] font-semibold text-[#18211E]">
              সাম্প্রতিক কার্যক্রম
            </h3>
            <button
              onClick={() => setActivePage('activity')}
              className="text-[12px] font-semibold text-[#143D32] hover:underline cursor-pointer"
            >
              সব দেখুন →
            </button>
          </div>
          <div className="bg-white border border-[#E4E2DA] rounded-2xl divide-y divide-[#EFECE4]">
            {recentActivities.map((act) => {
              const actor = getMember(act.memberId);
              return (
                <div key={act.id} className="px-4 py-3 flex items-start gap-3">
                  <Avatar member={actor} size="xs" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-[#18211E] leading-snug">
                      <span className="font-semibold">{bnMemberName(actor.id, actor.name)}</span>{' '}
                      <span className="text-[#53605B]">{act.action}</span>
                    </p>
                    <p className="text-[11px] text-[#76827D] mt-0.5">{formatRelativeTime(act.timestamp)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

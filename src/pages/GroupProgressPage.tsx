import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Bell, CheckCircle2, Clock, Users } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import {
  computeExpenseJourneyDetail,
  computeMemberSubmissionProgress,
  getWhosNextQueue
} from '../lib/finance';
import { formatBDT, formatRelativeTime } from '../lib/format';
import { bnExpenseTitle, bnMemberName } from '../lib/i18nBn';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';

export function GroupProgressPage() {
  const { state, journeyExpenses, activeMemberId, openExpenseDetail, sendReminderNotification } = useTrip();

  const progress = useMemo(
    () => computeMemberSubmissionProgress(journeyExpenses),
    [journeyExpenses]
  );
  const whosNextQueue = useMemo(() => getWhosNextQueue(journeyExpenses), [journeyExpenses]);

  const matrix = useMemo(
    () => journeyExpenses.map((exp, idx) => ({ exp, detail: computeExpenseJourneyDetail(exp, idx + 1) })),
    [journeyExpenses]
  );

  const myPending = progress[activeMemberId]?.pendingIds ?? [];

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-2">
        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#18211E] flex items-center gap-2.5">
          <Users className="h-6 w-6 text-cyan-300" />
          দলের অগ্রগতি
        </h2>
        <p className="text-xs sm:text-sm text-slate-300">
          মোট {journeyExpenses.length}টি খরচের মধ্যে কে কয়টি জমা দিয়েছেন তা এক নজরে দেখুন। বাকি খরচে চাপ দিয়ে নিজের হিসাব দিন।
        </p>
      </div>

      {/* 4 Member Progress Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {state.members.map((m) => {
          const p = progress[m.id] ?? { submitted: 0, total: journeyExpenses.length, pendingIds: [] };
          const pct = p.total > 0 ? Math.round((p.submitted / p.total) * 100) : 0;
          const complete = p.submitted === p.total && p.total > 0;
          return (
            <div
              key={m.id}
              className={`glass-card rounded-3xl p-4 space-y-3 border ${
                complete ? 'border-emerald-400/35' : 'border-white/12'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Avatar member={m} size="md" showOnline />
                  <div>
                    <p className="font-display text-sm font-bold text-[#18211E]">{bnMemberName(m.id, m.name)}</p>
                    <p className="text-[11px] text-slate-400">
                      {complete ? 'সব সম্পন্ন!' : `${p.total - p.submitted}টি বাকি`}
                    </p>
                  </div>
                </div>
                {complete && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-mono font-bold text-[#18211E]">
                    {p.submitted}/{p.total} জমা
                  </span>
                  <span className="font-mono text-cyan-300">{pct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.4 }}
                    className={`h-full rounded-full ${
                      complete
                        ? 'bg-emerald-400'
                        : 'bg-gradient-to-r from-cyan-400 to-violet-500'
                    }`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Current Member Pending Shortcuts */}
      {whosNextQueue.length > 0 && (
        <div className="glass-card rounded-3xl p-5 space-y-3 border border-cyan-400/25">
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <Bell className="h-4.5 w-4.5 text-amber-300" />
            এখন কার পালা? (Who’s Next?)
          </h3>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {whosNextQueue.slice(0, 4).map((q) => (
              <div
                key={q.expenseId}
                className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#18211E] truncate">
                    #{q.orderNumber} {bnExpenseTitle(q.expenseId, q.expenseTitle)}
                  </p>
                  <p className="text-[11px] text-amber-200 truncate">
                    {q.waitingMemberIds.length > 0
                      ? `বাকি: ${q.waitingMemberIds.map((id) => bnMemberName(id)).join(', ')}`
                      : 'যাচাই প্রয়োজন (মোট টাকা মিলছে না)'}{' '}
                    · {formatRelativeTime(q.updatedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => openExpenseDetail(q.expenseId)}
                    className="rounded-lg bg-cyan-500/20 border border-cyan-400/30 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                  >
                    খুলুন
                  </button>
                  {q.waitingMemberIds.length > 0 && (
                    <button
                      onClick={() =>
                        sendReminderNotification(
                          q.waitingMemberIds[0],
                          q.expenseId,
                          bnExpenseTitle(q.expenseId, q.expenseTitle)
                        )
                      }
                      className="rounded-lg border border-white/15 p-1.5 text-amber-200 hover:bg-white/10 cursor-pointer"
                      title="রিমাইন্ডার পাঠান"
                    >
                      <Bell className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {myPending.length > 0 && (
        <div className="glass-card rounded-3xl p-5 space-y-3 border border-amber-400/25">
          <h3 className="font-display text-base font-bold text-amber-200 flex items-center gap-2">
            <Clock className="h-4.5 w-4.5" />
            তোমার বাকি থাকা খরচ ({myPending.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {myPending.map((id) => {
              const idx = journeyExpenses.findIndex((e) => e.id === id);
              const exp = journeyExpenses[idx];
              if (!exp) return null;
              return (
                <button
                  key={id}
                  onClick={() => openExpenseDetail(id)}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/12 hover:bg-amber-500/22 px-3 py-2 text-xs font-semibold text-[#18211E] cursor-pointer transition"
                >
                  <span className="font-mono text-amber-300">#{idx + 1}</span>
                  <span>{bnExpenseTitle(exp.id, exp.title)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive 4 × 13 Matrix */}
      <div className="glass-card rounded-3xl p-5 space-y-3 overflow-hidden">
        <h3 className="font-display text-base font-bold text-[#18211E]">
          সম্পূর্ণ ১৩টি খরচের জমার ছক
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[600px]">
            <thead>
              <tr className="border-b border-white/10 text-[11px] text-slate-400">
                <th className="py-2.5 pr-3">খরচ</th>
                <th className="py-2.5 px-2 text-right">মোট</th>
                {state.members.map((m) => (
                  <th key={m.id} className="py-2.5 px-2 text-center">{bnMemberName(m.id, m.name)}</th>
                ))}
                <th className="py-2.5 pl-2 text-center">অবস্থা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {matrix.map(({ exp, detail }) => (
                <tr
                  key={exp.id}
                  onClick={() => openExpenseDetail(exp.id)}
                  className="hover:bg-white/[0.04] cursor-pointer transition"
                >
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-[#18211E] leading-snug">
                      <span className="font-mono text-cyan-300 mr-1.5">#{detail.orderNumber}</span>
                      {bnExpenseTitle(exp.id, exp.title)}
                    </p>
                  </td>
                  <td className="py-3 px-2 text-right tabular-nums-bdt font-bold text-slate-200 whitespace-nowrap">
                    {formatBDT(detail.groupTotalPoisha)}
                  </td>
                  {detail.memberEntries.map((entry) => (
                    <td key={entry.memberId} className="py-3 px-2 text-center whitespace-nowrap">
                      {entry.status === 'waiting' ? (
                        <span className="inline-block rounded-full bg-white/[0.05] text-slate-500 px-2 py-0.5 text-[10px]">
                          বাকি
                        </span>
                      ) : (
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 font-mono font-semibold text-[11px] ${
                            entry.status === 'verified'
                              ? 'bg-emerald-500/18 text-emerald-300'
                              : 'bg-cyan-500/18 text-cyan-200'
                          }`}
                        >
                          {formatBDT(entry.amountPoisha ?? 0)}
                        </span>
                      )}
                    </td>
                  ))}
                  <td className="py-3 pl-2 text-center whitespace-nowrap">
                    {detail.overallStatus === 'verified' ? (
                      <Badge tone="emerald">
                        <CheckCircle2 className="h-3 w-3" /> যাচাইকৃত
                      </Badge>
                    ) : detail.overallStatus === 'needs_attention_overpaid' ||
                      detail.overallStatus === 'needs_attention_underpaid' ? (
                      <Badge tone="rose">
                        <AlertTriangle className="h-3 w-3" /> দেখুন
                      </Badge>
                    ) : (
                      <Badge tone="slate">{detail.submittedCount}/4</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

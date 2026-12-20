import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Filter, Receipt, User } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import { ALL_CATEGORIES } from '../lib/finance';
import { formatBDT, formatRelativeTime } from '../lib/format';
import { bnCategory, bnExpenseTitle, bnMemberName, bnMemberTagline } from '../lib/i18nBn';
import type { ExpenseCategory } from '../types/tripmate';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { FunBadgesCard } from '../components/FunBadgesCard';

export function MembersPage() {
  const {
    state,
    summary,
    selectedMemberView,
    setSelectedMemberView,
    openEditExpenseModal,
    getMember,
    getMemberName
  } = useTrip();

  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'all'>('all');
  const [dayFilter, setDayFilter] = useState<number | 'all'>('all');

  const member = getMember(selectedMemberView);
  const balance = summary.memberBalances.find((b) => b.memberId === member.id)!;

  const myContributions = useMemo(() => {
    return state.expenses
      .filter((e) => {
        if (e.status !== 'confirmed') return false;
        if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
        if (dayFilter !== 'all' && e.dayNumber !== dayFilter) return false;
        return e.contributions.some((c) => c.memberId === member.id && c.amountPoisha > 0);
      })
      .map((e) => ({
        expense: e,
        amountPoisha: e.contributions
          .filter((c) => c.memberId === member.id && c.paymentStatus === 'paid')
          .reduce((s, c) => s + c.amountPoisha, 0)
      }))
      .sort((a, b) => b.expense.updatedAt.localeCompare(a.expense.updatedAt));
  }, [categoryFilter, dayFilter, member.id, state.expenses]);

  const myPersonalExpenses = useMemo(
    () =>
      state.expenses.filter(
        (e) =>
          !e.isShared &&
          (e.createdBy === member.id ||
            e.contributions.some((c) => c.memberId === member.id && c.amountPoisha > 0))
      ),
    [member.id, state.expenses]
  );

  const pendingSettlements = summary.remainingSuggestedTransfers.filter(
    (t) => t.payerId === member.id || t.receiverId === member.id
  );
  const completedSettlements = state.settlements.filter(
    (s) => s.status === 'confirmed' && (s.payerId === member.id || s.receiverId === member.id)
  );
  const memberActivity = state.activities.filter((a) => a.memberId === member.id).slice(0, 6);

  const isPos = balance.netBalancePoisha > 0;
  const isNeg = balance.netBalancePoisha < 0;

  return (
    <div className="space-y-5">
      {/* Member Selector Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {state.members.map((m) => {
          const mb = summary.memberBalances.find((b) => b.memberId === m.id)!;
          const active = m.id === selectedMemberView;
          return (
            <button
              key={m.id}
              onClick={() => setSelectedMemberView(m.id)}
              className={`glass-card rounded-2xl p-3.5 text-left transition cursor-pointer ${
                active ? 'border-cyan-400/55 bg-cyan-500/12 shadow-lg shadow-cyan-500/10' : 'hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Avatar member={m} size="md" showOnline />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#18211E] truncate">{bnMemberName(m.id, m.name)}</p>
                  <p
                    className={`tabular-nums-bdt text-xs font-semibold ${
                      mb.netBalancePoisha > 0
                        ? 'text-emerald-400'
                        : mb.netBalancePoisha < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {formatBDT(mb.netBalancePoisha, { signed: true })}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Member Hero Profile */}
      <FunBadgesCard
        member={member}
        allMembers={state.members}
        expenses={state.expenses}
        gallery={state.gallery}
        checklist={state.checklist}
      />

      <div className="glass-card rounded-3xl p-5 sm:p-6 border border-white/12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar member={member} size="xl" showOnline />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-2xl font-extrabold text-[#18211E]">{bnMemberName(member.id, member.name)}</h2>
                <Badge tone={member.role === 'organizer' ? 'cyan' : 'violet'}>
                  <User className="h-3 w-3" />
                  {member.role === 'organizer' ? 'আয়োজক' : bnMemberTagline(member.id, member.tagline)}
                </Badge>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {isPos
                  ? `দলের কাছ থেকে ${formatBDT(balance.netBalancePoisha)} পাবেন`
                  : isNeg
                  ? `দলকে ${formatBDT(Math.abs(balance.netBalancePoisha))} দেবেন`
                  : 'সম্পূর্ণ মিটে গেছে — ৳0 ব্যালেন্স'}
              </p>
            </div>
          </div>

          <div
            className={`rounded-2xl border px-5 py-3 text-center sm:text-right ${
              isPos
                ? 'border-emerald-400/35 bg-emerald-500/12'
                : isNeg
                ? 'border-rose-400/35 bg-rose-500/12'
                : 'border-white/15 bg-white/[0.04]'
            }`}
          >
            <p className="text-[10px] text-slate-300 font-semibold">
              বর্তমান নিট ব্যালেন্স
            </p>
            <p
              className={`tabular-nums-bdt text-2xl font-extrabold ${
                isPos ? 'text-emerald-300' : isNeg ? 'text-rose-300' : 'text-slate-200'
              }`}
            >
              {formatBDT(balance.netBalancePoisha, { signed: true })}
            </p>
          </div>
        </div>

        {/* KPIs */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
            <p className="text-[11px] text-slate-400">মোট দিয়েছেন (শেয়ার্ড)</p>
            <p className="mt-1 tabular-nums-bdt text-lg font-bold text-[#18211E]">{formatBDT(balance.totalPaidPoisha)}</p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
            <p className="text-[11px] text-slate-400">সমান ভাগ (÷৪)</p>
            <p className="mt-1 tabular-nums-bdt text-lg font-bold text-cyan-300">{formatBDT(balance.equalSharePoisha)}</p>
            {balance.roundingAdjustmentPoisha !== 0 && (
              <p className="text-[10px] text-amber-300">{balance.roundingAdjustmentPoisha > 0 ? '+' : ''}{balance.roundingAdjustmentPoisha} পয়সা রাউন্ডিং</p>
            )}
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
            <p className="text-[11px] text-slate-400">পাবেন</p>
            <p className="mt-1 tabular-nums-bdt text-lg font-bold text-emerald-300">
              {isPos ? formatBDT(balance.netBalancePoisha) : '৳0'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
            <p className="text-[11px] text-slate-400">দেবেন</p>
            <p className="mt-1 tabular-nums-bdt text-lg font-bold text-rose-300">
              {isNeg ? formatBDT(Math.abs(balance.netBalancePoisha)) : '৳0'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5">
            <p className="text-[11px] text-slate-400">ব্যক্তিগত (বাদ)</p>
            <p className="mt-1 tabular-nums-bdt text-lg font-bold text-pink-300">
              {formatBDT(balance.personalPaidPoisha)}
            </p>
          </div>
        </div>
      </div>

      {/* Settlements pending/completed */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <ArrowUpRight className="h-4.5 w-4.5 text-amber-300" />
            বাকি লেনদেন ({pendingSettlements.length})
          </h3>
          {pendingSettlements.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">{bnMemberName(member.id, member.name)}-এর কোনো বাকি লেনদেন নেই।</p>
          ) : (
            <div className="space-y-2">
              {pendingSettlements.map((t) => {
                const isPaying = t.payerId === member.id;
                return (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between rounded-2xl border p-3 ${
                      isPaying ? 'border-rose-400/25 bg-rose-500/10' : 'border-emerald-400/25 bg-emerald-500/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 text-xs">
                      {isPaying ? (
                        <ArrowUpRight className="h-4 w-4 text-rose-300" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4 text-emerald-300" />
                      )}
                      <span className="text-[#18211E] font-semibold">
                        {isPaying ? `Pay ${getMemberName(t.receiverId)}` : `Receive from ${getMemberName(t.payerId)}`}
                      </span>
                    </div>
                    <span className={`tabular-nums-bdt text-sm font-bold ${isPaying ? 'text-rose-300' : 'text-emerald-300'}`}>
                      {formatBDT(t.amountPoisha)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-300" />
            সম্পন্ন লেনদেন ({completedSettlements.length})
          </h3>
          {completedSettlements.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">এখনো কোনো সম্পন্ন লেনদেন নেই।</p>
          ) : (
            <div className="space-y-2">
              {completedSettlements.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs">
                  <span className="text-slate-200">
                    {getMemberName(s.payerId)} → {getMemberName(s.receiverId)}
                  </span>
                  <span className="tabular-nums-bdt font-bold text-emerald-300">
                    {formatBDT(s.amountPoisha)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Contribution History with filters */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <Receipt className="h-4.5 w-4.5 text-cyan-300" />
            {bnMemberName(member.id, member.name)}-এর খরচের ইতিহাস
          </h3>
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-slate-500" />
            <select
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="rounded-lg bg-[#0D1526] border border-white/12 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="all">সব দিন</option>
              {[1, 2, 3, 4, 5].map((d) => (
                <option key={d} value={d}>দিন {d}</option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ExpenseCategory | 'all')}
              className="rounded-lg bg-[#0D1526] border border-white/12 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="all">সব ক্যাটাগরি</option>
              {ALL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{bnCategory(c)}</option>
              ))}
            </select>
          </div>
        </div>

        {myContributions.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            {bnMemberName(member.id, member.name)}-এর কোনো নিশ্চিত খরচ পাওয়া যায়নি।
          </p>
        ) : (
          <div className="space-y-2.5">
            {myContributions.map(({ expense, amountPoisha }) => (
              <button
                key={expense.id}
                onClick={() => openEditExpenseModal(expense)}
                className="w-full flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] p-3.5 text-left transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-[#18211E] truncate">{bnExpenseTitle(expense.id, expense.title)}</p>
                    <Badge tone={expense.isShared ? 'cyan' : 'pink'}>
                      {expense.isShared ? 'শেয়ার্ড' : 'ব্যক্তিগত'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    দিন {expense.dayNumber} · {expense.date} · {bnCategory(expense.category)} · মোট {formatBDT(expense.groupTotalPoisha)}
                  </p>
                </div>
                <span className="tabular-nums-bdt text-sm font-bold text-emerald-300 shrink-0">
                  {formatBDT(amountPoisha)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Personal & Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#18211E]">ব্যক্তিগত খরচের ইতিহাস</h3>
          {myPersonalExpenses.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">কোনো ব্যক্তিগত খরচ নেই।</p>
          ) : (
            myPersonalExpenses.map((e) => (
              <div key={e.id} className="flex items-center justify-between rounded-2xl bg-pink-500/10 border border-pink-400/20 p-3 text-xs">
                <span className="text-[#18211E] font-medium">{e.title}</span>
                <span className="tabular-nums-bdt font-bold text-pink-300">{formatBDT(e.groupTotalPoisha)}</span>
              </div>
            ))
          )}
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#18211E]">{bnMemberName(member.id, member.name)}-এর সাম্প্রতিক কার্যক্রম</h3>
          {memberActivity.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">এখনো কোনো কার্যক্রম নেই।</p>
          ) : (
            memberActivity.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 text-xs border-b border-white/[0.06] pb-2 last:border-0">
                <div className="min-w-0">
                  <p className="text-slate-200 truncate">{a.action}</p>
                  <p className="text-[10px] text-slate-500">{a.detail}</p>
                </div>
                <span className="text-[10px] text-slate-500 shrink-0">{formatRelativeTime(a.timestamp)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

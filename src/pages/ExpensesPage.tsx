import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  Filter,
  Plus,
  Search,
  UserCheck
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import { ALL_CATEGORIES, computeLiveRefundPreview } from '../lib/finance';
import { exportExpensesCSV, exportTripReportPDF } from '../lib/export';
import { formatBDT } from '../lib/format';
import {
  bnCategory,
  bnDayOrdinal,
  bnExpenseIncludedNote,
  bnExpenseLocation,
  bnExpenseTitle,
  bnMemberName,
  bnPaymentMethod
} from '../lib/i18nBn';
import type { Expense, ExpenseCategory, MemberId } from '../types/tripmate';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';

export function ExpensesPage() {
  const {
    state,
    summary,
    openAddExpenseModal,
    openEditExpenseModal,
    activeMemberId,
    getMember
  } = useTrip();

  const [tab, setTab] = useState<'all' | 'planned' | 'confirmed' | 'personal'>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'all'>('all');
  const [dayFilter, setDayFilter] = useState<number | 'all'>('all');
  const [memberFilter, setMemberFilter] = useState<MemberId | 'all'>('all');

  const filtered = useMemo(() => {
    return state.expenses
      .filter((e) => {
        if (tab === 'planned' && e.status !== 'planned') return false;
        if (tab === 'confirmed' && !(e.status === 'confirmed' && e.isShared)) return false;
        if (tab === 'personal' && e.isShared) return false;
        if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
        if (dayFilter !== 'all' && e.dayNumber !== dayFilter) return false;
        if (memberFilter !== 'all') {
          const paid = e.contributions.some((c) => c.memberId === memberFilter && c.amountPoisha > 0);
          if (!paid && e.createdBy !== memberFilter) return false;
        }
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return (
            e.title.toLowerCase().includes(q) ||
            bnExpenseTitle(e.id, e.title).toLowerCase().includes(q) ||
            e.location.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q) ||
            bnCategory(e.category).toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.dayNumber - b.dayNumber || b.updatedAt.localeCompare(a.updatedAt));
  }, [categoryFilter, dayFilter, memberFilter, search, state.expenses, tab]);

  const handleConfirmPlanned = (exp: Expense) => {
    openEditExpenseModal({ ...exp, status: 'confirmed' });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] text-slate-400 font-semibold">পরিকল্পিত বাজেট</p>
          <p className="mt-1 tabular-nums-bdt text-xl font-bold text-amber-300">
            {formatBDT(summary.totalPlannedPoisha)}
          </p>
          <p className="text-[11px] text-slate-400">
            {state.expenses.filter((e) => e.status === 'planned').length}টি বাকি
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] text-slate-400 font-semibold">নিশ্চিত শেয়ার্ড খরচ</p>
          <p className="mt-1 tabular-nums-bdt text-xl font-bold text-emerald-300">
            {formatBDT(summary.totalConfirmedSharedPoisha)}
          </p>
          <p className="text-[11px] text-slate-400">
            জনপ্রতি {formatBDT(summary.confirmedSharedPerPersonPoisha)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] text-slate-400 font-semibold">ব্যক্তিগত (বাদ)</p>
          <p className="mt-1 tabular-nums-bdt text-xl font-bold text-pink-300">
            {formatBDT(summary.totalPersonalPoisha)}
          </p>
          <p className="text-[11px] text-slate-400">গ্রুপ ভাগে ধরা হয় না</p>
        </div>
        <div className="glass-card rounded-2xl p-4 flex flex-col justify-between gap-2">
          <button
            onClick={() => openAddExpenseModal({ status: 'confirmed' })}
            className="gradient-accent-btn w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            নতুন খরচ
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => exportExpensesCSV(state.trip, state.expenses, state.members)}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] hover:bg-white/[0.09] py-1.5 text-[11px] font-medium text-slate-200 cursor-pointer"
            >
              <FileSpreadsheet className="h-3 w-3 text-cyan-300" />
              CSV
            </button>
            <button
              onClick={() => exportTripReportPDF(state.trip, state.expenses, state.members, summary)}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] hover:bg-white/[0.09] py-1.5 text-[11px] font-medium text-slate-200 cursor-pointer"
            >
              <Download className="h-3 w-3 text-violet-300" />
              PDF
            </button>
          </div>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: `সব (${state.expenses.length})` },
              { id: 'confirmed', label: `নিশ্চিত (${state.expenses.filter((e) => e.status === 'confirmed' && e.isShared).length})` },
              { id: 'planned', label: `পরিকল্পিত (${state.expenses.filter((e) => e.status === 'planned').length})` },
              { id: 'personal', label: `ব্যক্তিগত (${state.expenses.filter((e) => !e.isShared).length})` }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  tab === t.id
                    ? 'bg-cyan-500/25 border border-cyan-400/40 text-[#18211E]'
                    : 'bg-white/[0.04] border border-transparent text-slate-400 hover:text-[#18211E]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="খরচ, জায়গা বা ক্যাটাগরি খুঁজুন..."
              className="w-full rounded-xl bg-white/[0.05] border border-white/12 pl-9 pr-3 py-2 text-xs text-[#18211E] placeholder:text-[#9AA39E] focus:outline-none focus:border-cyan-400/60"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-500 font-medium mr-1">
            <Filter className="h-3.5 w-3.5" /> ফিল্টার:
          </span>
          <select
            value={dayFilter}
            onChange={(e) => setDayFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="rounded-lg bg-[#0D1526] border border-white/12 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">সব দিন</option>
            {[1, 2, 3, 4, 5].map((d) => (
              <option key={d} value={d}>দিন {d} ({bnDayOrdinal(20 + d)})</option>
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
          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value as MemberId | 'all')}
            className="rounded-lg bg-[#0D1526] border border-white/12 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">সব সদস্য</option>
            {state.members.map((m) => (
              <option key={m.id} value={m.id}>{bnMemberName(m.id, m.name)}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Expense List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center space-y-2">
            <p className="font-display text-base font-bold text-[#18211E]">কোনো খরচ পাওয়া যায়নি</p>
            <p className="text-xs text-slate-400">ফিল্টার পরিবর্তন করে দেখুন বা নতুন খরচ যোগ করুন।</p>
          </div>
        ) : (
          filtered.map((exp) => {
            const paidContribs = exp.contributions.filter((c) => c.amountPoisha > 0);
            const incNote = bnExpenseIncludedNote(exp.id, exp.includedNote);
            return (
              <div
                key={exp.id}
                className={`glass-card glass-card-hover rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3.5 ${
                  exp.status === 'planned' ? 'border-amber-400/18' : exp.isShared ? 'border-emerald-400/18' : 'border-pink-400/18'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone={exp.status === 'confirmed' ? 'emerald' : 'amber'}>
                      {exp.status === 'confirmed' ? (
                        <><CheckCircle2 className="h-3 w-3" /> নিশ্চিত</>
                      ) : (
                        <><Clock className="h-3 w-3" /> পরিকল্পিত</>
                      )}
                    </Badge>
                    <Badge tone={exp.isShared ? 'cyan' : 'pink'}>
                      {exp.isShared ? 'সমান ভাগ ÷৪' : 'ব্যক্তিগত'}
                    </Badge>
                    <Badge tone="slate">{bnCategory(exp.category)}</Badge>
                    <span className="text-[11px] font-mono text-slate-400">দিন {exp.dayNumber} · {exp.date}</span>
                  </div>

                  <h3 className="font-display text-sm sm:text-base font-bold text-[#18211E]">
                    {bnExpenseTitle(exp.id, exp.title)}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                    <span>
                      হিসাব:{' '}
                      <span className="text-slate-200 font-medium">
                        {exp.amountBasis === 'per_person'
                          ? `জনপ্রতি ${formatBDT(exp.inputAmountPoisha)} × ৪`
                          : `গ্রুপ মোট ${formatBDT(exp.groupTotalPoisha)}`}
                      </span>
                    </span>
                    {exp.location && <span>• {bnExpenseLocation(exp.id, exp.location)}</span>}
                    <span>• {bnPaymentMethod(exp.paymentMethod)}</span>
                  </div>

                  {incNote && (
                    <p className="text-[11px] text-cyan-200/90 bg-cyan-500/10 border border-cyan-400/20 rounded-lg px-2.5 py-1 inline-block">
                      {incNote}
                    </p>
                  )}

                  {paidContribs.length > 0 ? (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] text-slate-500 font-semibold">দিয়েছেন:</span>
                        {paidContribs.map((c) => (
                          <span
                            key={c.id}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/10 pl-1 pr-2.5 py-0.5 text-[11px] text-[#18211E]"
                          >
                            <Avatar member={getMember(c.memberId)} size="xs" />
                            <span>{bnMemberName(c.memberId)}</span>
                            <span className="tabular-nums-bdt text-emerald-300 font-semibold">
                              {formatBDT(c.amountPoisha)}
                            </span>
                          </span>
                        ))}
                      </div>
                      {exp.isShared && (() => {
                        const refund = computeLiveRefundPreview(exp, activeMemberId);
                        if (!refund || refund.deltaPoisha === 0) return null;
                        return (
                          <p
                            className={`text-[11px] font-semibold ${
                              refund.deltaPoisha > 0 ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {refund.deltaPoisha > 0
                              ? `ফেরত পাবে ${formatBDT(refund.deltaPoisha, { signed: true })}`
                              : `দিতে হবে ${formatBDT(Math.abs(refund.deltaPoisha))}`}
                            {refund.counterparties.length > 0 && (
                              <span className="font-normal text-slate-300">
                                {' '}
                                ({refund.deltaPoisha > 0 ? 'নেবে: ' : 'দেবে: '}
                                {refund.counterparties
                                  .map((cp) => `${bnMemberName(cp.memberId)} ${formatBDT(cp.amountPoisha)}`)
                                  .join(', ')}
                                {refund.isPreview ? ' · প্রাক্কলিত' : ''})
                              </span>
                            )}
                          </p>
                        );
                      })()}
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-300/80 pt-0.5">
                      এখনো কেউ জমা দেননি — নিষ্পত্তিতে ধরা হয়নি।
                    </p>
                  )}
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.07]">
                  <div className="sm:text-right">
                    <p className="tabular-nums-bdt text-lg sm:text-xl font-bold text-[#18211E]">
                      {formatBDT(exp.groupTotalPoisha)}
                    </p>
                    {exp.isShared && (
                      <p className="tabular-nums-bdt text-[11px] text-cyan-300">
                        {formatBDT(Math.round(exp.groupTotalPoisha / 4))}/জন
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {exp.status === 'planned' && (
                      <button
                        onClick={() => handleConfirmPlanned(exp)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 cursor-pointer"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        নিশ্চিত করুন
                      </button>
                    )}
                    <button
                      onClick={() => openEditExpenseModal(exp)}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/12 bg-white/[0.05] hover:bg-white/[0.1] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      এডিট
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  Lock,
  Save,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import {
  bdtToPoisha,
  computeExpenseJourneyDetail,
  poishaToBdt
} from '../lib/finance';
import { createId, formatBDT, formatRelativeTime, ordinalDay } from '../lib/format';
import type { MemberId, SettlementRecord, SuggestedTransfer } from '../types/tripmate';
import { TravelIconBadge } from '../components/TravelIconBadge';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';

export function ExpenseDetailPage() {
  const {
    state,
    journeyExpenses,
    selectedExpenseId,
    openExpenseDetail,
    activeMember,
    activeMemberId,
    submitMemberContribution,
    upsertSettlement,
    setActivePage,
    getMember,
    getMemberName,
    pushToast
  } = useTrip();

  const currentIndex = useMemo(() => {
    const idx = journeyExpenses.findIndex((e) => e.id === selectedExpenseId);
    return idx >= 0 ? idx : 0;
  }, [journeyExpenses, selectedExpenseId]);

  const expense = journeyExpenses[currentIndex] ?? journeyExpenses[0];
  const prevExpense = currentIndex > 0 ? journeyExpenses[currentIndex - 1] : null;
  const nextExpense = currentIndex < journeyExpenses.length - 1 ? journeyExpenses[currentIndex + 1] : null;

  const detail = useMemo(
    () => (expense ? computeExpenseJourneyDetail(expense, currentIndex + 1) : null),
    [currentIndex, expense]
  );

  const [myAmountInput, setMyAmountInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [adminTargetId, setAdminTargetId] = useState<MemberId | null>(null);
  const [adminAmountInput, setAdminAmountInput] = useState('');

  const isOrganizer = activeMemberId === 'abid';

  const myEntry = detail?.memberEntries.find((m) => m.memberId === activeMemberId) ?? null;

  useEffect(() => {
    if (!myEntry) return;
    setMyAmountInput(myEntry.amountPoisha !== null ? String(poishaToBdt(myEntry.amountPoisha)) : '');
    setSavedNotice(null);
    setAdminTargetId(null);
  }, [expense?.id, activeMemberId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!expense || !detail) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <p className="text-white font-bold">No expense found.</p>
        <button onClick={() => setActivePage('home')} className="mt-3 gradient-accent-btn rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer">
          Back to Journey
        </button>
      </div>
    );
  }

  const progressPct = Math.round(((currentIndex + 1) / journeyExpenses.length) * 100);
  const enteredPoisha = myAmountInput.trim() === '' ? null : bdtToPoisha(myAmountInput);

  const handleSave = async (overridePoisha?: number) => {
    const val = overridePoisha !== undefined ? overridePoisha : enteredPoisha;
    if (val === null || val < 0) {
      pushToast({ title: 'Enter a valid amount', description: 'Enter ৳0 or any positive amount.', tone: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await submitMemberContribution(expense.id, activeMemberId, val);
      setMyAmountInput(String(poishaToBdt(val)));
      setSavedNotice(`Saved ${formatBDT(val)} under ${activeMember.name}!`);
    } catch (err) {
      pushToast({ title: 'Could not save', description: err instanceof Error ? err.message : 'Error', tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAdminSave = async (targetId: MemberId) => {
    const val = bdtToPoisha(adminAmountInput);
    if (adminAmountInput.trim() === '' || val < 0) return;
    setSaving(true);
    try {
      await submitMemberContribution(expense.id, targetId, val, { allowAdminOverride: true });
      setAdminTargetId(null);
      setAdminAmountInput('');
    } finally {
      setSaving(false);
    }
  };

  // Track settlement confirmation per expense via note tag `[expense:${expense.id}]`
  const expenseTag = `[expense:${expense.id}]`;
  const getTransferRecord = (t: SuggestedTransfer): SettlementRecord | undefined =>
    state.settlements.find(
      (s) =>
        s.note?.includes(expenseTag) &&
        s.payerId === t.payerId &&
        s.receiverId === t.receiverId &&
        s.amountPoisha === t.amountPoisha
    );

  const handleMarkTransferPaid = async (t: SuggestedTransfer) => {
    const now = new Date().toISOString();
    await upsertSettlement(
      {
        id: createId('set'),
        tripId: state.trip.id,
        operationId: createId('op-set'),
        payerId: t.payerId,
        receiverId: t.receiverId,
        amountPoisha: t.amountPoisha,
        status: 'paid',
        method: 'bKash',
        note: `${expenseTag} ${expense.title}`,
        markedPaidBy: activeMemberId,
        markedPaidAt: now,
        createdAt: now,
        updatedAt: now
      },
      `Marked per-expense transfer paid for ${expense.title}`
    );
  };

  const handleConfirmTransfer = async (record: SettlementRecord) => {
    const now = new Date().toISOString();
    await upsertSettlement(
      {
        ...record,
        status: 'confirmed',
        confirmedBy: activeMemberId,
        confirmedAt: now,
        updatedAt: now
      },
      `Confirmed per-expense transfer for ${expense.title}`
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-20">
      {/* Top Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <button
            onClick={() => setActivePage('home')}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-cyan-300 font-semibold cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            All Expenses
          </button>
          <span className="font-mono font-bold text-cyan-300">
            Expense {detail.orderNumber} of {journeyExpenses.length}
          </span>
        </div>
        <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
          <motion.div
            key={expense.id}
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.35 }}
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500"
          />
        </div>
      </div>

      {/* Animated Expense Header Card */}
      <motion.div
        key={expense.id}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="glass-card rounded-3xl p-5 sm:p-6 border border-white/15 space-y-4"
      >
        <div className="flex items-start gap-4">
          <TravelIconBadge expense={expense} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge tone="cyan">
                Day {expense.dayNumber} · {ordinalDay(20 + expense.dayNumber)}
              </Badge>
              <Badge tone="slate">{expense.category}</Badge>
              {detail.overallStatus === 'verified' && (
                <Badge tone="emerald">
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </Badge>
              )}
              {(detail.overallStatus === 'needs_attention_overpaid' ||
                detail.overallStatus === 'needs_attention_underpaid') && (
                <Badge tone="rose">
                  <AlertTriangle className="h-3 w-3" /> Needs attention
                </Badge>
              )}
            </div>
            <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
              {expense.title}
            </h2>
            {expense.location && (
              <p className="text-xs text-slate-400 mt-1">{expense.location}</p>
            )}
          </div>
        </div>

        {/* Big Group Total & Equal Share */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4">
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              Total Group Cost
            </p>
            <p className="tabular-nums-bdt text-2xl sm:text-3xl font-extrabold text-white mt-1">
              {formatBDT(detail.groupTotalPoisha)}
            </p>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-cyan-500/15 to-violet-500/15 border border-cyan-400/25 p-4">
            <p className="text-[10px] uppercase tracking-wider text-cyan-200 font-semibold">
              Equal Share (÷4)
            </p>
            <p className="tabular-nums-bdt text-2xl sm:text-3xl font-extrabold text-cyan-300 mt-1">
              {formatBDT(detail.equalSharePoisha)}
            </p>
          </div>
        </div>

        {(expense.includedNote || expense.notes) && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-3 text-xs text-cyan-100">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-cyan-300" />
            <span>{expense.includedNote || expense.notes}</span>
          </div>
        )}
      </motion.div>

      {/* Personal Contribution Entry Form (STRICTLY active member only!) */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 border border-cyan-400/30 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar member={activeMember} size="md" showOnline />
            <div>
              <p className="text-[11px] uppercase tracking-wider font-bold text-cyan-300">
                Submitting as {activeMember.name}
              </p>
              <h3 className="font-display text-base sm:text-lg font-bold text-white">
                How much did YOU pay for this expense?
              </h3>
              <p className="text-xs text-slate-400">
                এই খরচে তুমি নিজে মার্চেন্টকে কত টাকা দিয়েছো? (না দিয়ে থাকলে ৳0 দাও)
              </p>
            </div>
          </div>
          <span title="Locked to your selected profile" className="shrink-0">
            <Lock className="h-4 w-4 text-slate-500" />
          </span>
        </div>

        {/* Input */}
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-cyan-300">৳</span>
          <input
            type="number"
            min="0"
            step="1"
            inputMode="decimal"
            value={myAmountInput}
            onChange={(e) => {
              setMyAmountInput(e.target.value);
              setSavedNotice(null);
            }}
            placeholder="Enter amount (or 0)"
            className="w-full rounded-2xl bg-[#070C17]/80 border border-cyan-400/35 pl-11 pr-4 py-4 text-2xl sm:text-3xl font-extrabold tabular-nums-bdt text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-400/20"
          />
        </div>

        {/* Quick Tap Amount Helpers */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleSave(0)}
            disabled={saving}
            className="rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3.5 py-2 text-xs font-semibold text-slate-200 cursor-pointer transition"
          >
            ৳0 (Didn’t pay merchant)
          </button>
          <button
            type="button"
            onClick={() => setMyAmountInput(String(poishaToBdt(detail.equalSharePoisha)))}
            className="rounded-xl border border-cyan-400/30 bg-cyan-500/12 hover:bg-cyan-500/22 px-3.5 py-2 text-xs font-semibold text-cyan-200 cursor-pointer transition"
          >
            Equal Share ({formatBDT(detail.equalSharePoisha)})
          </button>
          <button
            type="button"
            onClick={() => setMyAmountInput(String(poishaToBdt(detail.groupTotalPoisha)))}
            className="rounded-xl border border-violet-400/30 bg-violet-500/12 hover:bg-violet-500/22 px-3.5 py-2 text-xs font-semibold text-violet-200 cursor-pointer transition"
          >
            Paid Full Total ({formatBDT(detail.groupTotalPoisha)})
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleSave()}
          disabled={saving}
          className="w-full gradient-accent-btn inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold text-white shadow-xl cursor-pointer disabled:opacity-50 active:scale-[0.98] transition"
        >
          <Save className="h-4.5 w-4.5" />
          {saving
            ? 'Saving...'
            : myEntry && myEntry.status !== 'waiting'
            ? `Update ${activeMember.name}’s Contribution`
            : `Save ${activeMember.name}’s Contribution`}
        </button>

        {savedNotice && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-200">
            <span className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              {savedNotice}
            </span>
            {nextExpense && (
              <button
                onClick={() => openExpenseDetail(nextExpense.id)}
                className="font-bold underline underline-offset-4 text-white cursor-pointer"
              >
                Next Expense →
              </button>
            )}
          </div>
        )}
      </section>

      {/* Live 4-Member Contribution Status */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-white">
              Live Contribution Status ({detail.submittedCount}/4)
            </h3>
            <p className="text-xs text-slate-400">
              Submitted total:{' '}
              <strong className="tabular-nums-bdt text-white">{formatBDT(detail.submittedSumPoisha)}</strong>{' '}
              of <strong className="tabular-nums-bdt text-slate-200">{formatBDT(detail.groupTotalPoisha)}</strong>
            </p>
          </div>

          {detail.overallStatus === 'verified' ? (
            <Badge tone="emerald">
              <Sparkles className="h-3 w-3" /> Complete &amp; Exact
            </Badge>
          ) : detail.overallStatus === 'needs_attention_overpaid' ? (
            <Badge tone="rose">
              <AlertTriangle className="h-3 w-3" /> Overpaid +{formatBDT(Math.abs(detail.remainingPoisha))}
            </Badge>
          ) : detail.overallStatus === 'needs_attention_underpaid' ? (
            <Badge tone="amber">
              <AlertTriangle className="h-3 w-3" /> Short by {formatBDT(detail.remainingPoisha)}
            </Badge>
          ) : (
            <Badge tone="slate">
              <Clock className="h-3 w-3" /> Remaining {formatBDT(Math.max(0, detail.remainingPoisha))}
            </Badge>
          )}
        </div>

        {/* Warning / Verification Banner */}
        {detail.overallStatus === 'needs_attention_overpaid' && (
          <div className="rounded-2xl border border-rose-400/35 bg-rose-500/12 p-3.5 text-xs text-rose-200 flex items-start gap-2.5">
            <ShieldAlert className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-300" />
            <span>
              <strong>Overpayment Warning:</strong> Total submitted ({formatBDT(detail.submittedSumPoisha)}) exceeds the group expense ({formatBDT(detail.groupTotalPoisha)}) by{' '}
              <strong className="tabular-nums-bdt">{formatBDT(Math.abs(detail.remainingPoisha))}</strong>. Settlement is paused until entries are verified.
            </span>
          </div>
        )}

        {detail.overallStatus === 'needs_attention_underpaid' && (
          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/12 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-amber-300" />
            <span>
              <strong>Needs Attention:</strong> All 4 members submitted, but the total is short by{' '}
              <strong className="tabular-nums-bdt">{formatBDT(detail.remainingPoisha)}</strong>. Please double-check who paid the rest before finalizing settlement.
            </span>
          </div>
        )}

        {/* Member Rows */}
        <div className="space-y-2.5">
          {detail.memberEntries.map((entry) => {
            const m = getMember(entry.memberId);
            const isMe = m.id === activeMemberId;
            const isWaiting = entry.status === 'waiting';
            const statusTone =
              entry.status === 'verified'
                ? 'emerald'
                : entry.status === 'updated'
                ? 'blue'
                : entry.status === 'submitted'
                ? 'cyan'
                : 'amber';
            const statusLabel =
              entry.status === 'verified'
                ? 'Verified'
                : entry.status === 'updated'
                ? 'Updated'
                : entry.status === 'submitted'
                ? 'Submitted'
                : 'Waiting for input';

            return (
              <div
                key={entry.memberId}
                className={`rounded-2xl border p-3.5 flex flex-col gap-2 ${
                  isMe
                    ? 'border-cyan-400/40 bg-cyan-500/10'
                    : isWaiting
                    ? 'border-white/10 bg-white/[0.02]'
                    : 'border-emerald-400/20 bg-emerald-500/5'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar member={m} size="md" showOnline />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-display text-sm font-bold text-white">
                          {m.name} {isMe && <span className="text-[11px] text-cyan-300">(You)</span>}
                        </p>
                        <Badge tone={statusTone}>{statusLabel}</Badge>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isWaiting
                          ? 'No response yet (not counted as ৳0)'
                          : `Updated ${entry.recordedAt ? formatRelativeTime(entry.recordedAt) : 'just now'}`}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {isWaiting ? (
                      <span className="text-xs font-semibold text-amber-300/90">—</span>
                    ) : (
                      <p className="tabular-nums-bdt text-lg font-extrabold text-white">
                        {formatBDT(entry.amountPoisha ?? 0)}
                      </p>
                    )}
                    {detail.isFinalized && entry.balancePoisha !== null && (
                      <p
                        className={`tabular-nums-bdt text-xs font-bold ${
                          entry.balancePoisha > 0
                            ? 'text-emerald-400'
                            : entry.balancePoisha < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {formatBDT(entry.balancePoisha, { signed: true })}
                      </p>
                    )}
                  </div>
                </div>

                {/* Organizer explicit override only */}
                {isOrganizer && !isMe && (
                  <div className="flex justify-end">
                    {adminTargetId === m.id ? (
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <input
                          type="number"
                          min="0"
                          placeholder="BDT"
                          value={adminAmountInput}
                          onChange={(e) => setAdminAmountInput(e.target.value)}
                          className="w-28 rounded-lg bg-[#070C17] border border-white/15 px-2.5 py-1 text-xs text-white tabular-nums-bdt"
                        />
                        <button
                          onClick={() => handleAdminSave(m.id)}
                          className="rounded-lg bg-cyan-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setAdminTargetId(null)}
                          className="text-[11px] text-slate-400 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setAdminTargetId(m.id);
                          setAdminAmountInput(
                            entry.amountPoisha !== null ? String(poishaToBdt(entry.amountPoisha)) : ''
                          );
                        }}
                        className="text-[10px] font-medium text-slate-400 hover:text-cyan-300 underline cursor-pointer"
                      >
                        Admin edit {m.name}’s entry
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Per-Expense Settlement Card (ONLY shown once all 4 submitted AND sum === total!) */}
      {detail.isFinalized && (
        <motion.section
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card rounded-3xl p-5 sm:p-6 border border-emerald-400/35 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                Settlement for This Expense
              </h3>
              <p className="text-xs text-slate-400">
                Minimum transfers needed — never added as a new expense.
              </p>
            </div>
            <Badge tone="emerald">Finalized</Badge>
          </div>

          {detail.suggestedTransfers.length === 0 ? (
            <p className="text-sm font-semibold text-emerald-300">
              Everyone paid their exact equal share! No transfer needed.
            </p>
          ) : (
            <div className="space-y-2.5">
              {detail.suggestedTransfers.map((t) => {
                const record = getTransferRecord(t);
                const payer = getMember(t.payerId);
                const receiver = getMember(t.receiverId);
                return (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-white/12 bg-white/[0.04] p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar member={payer} size="sm" />
                      <span className="font-bold text-rose-300 text-sm">{payer.name}</span>
                      <ArrowRight className="h-4 w-4 text-cyan-400" />
                      <span className="font-bold text-emerald-300 text-sm">{receiver.name}</span>
                      <Avatar member={receiver} size="sm" />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="tabular-nums-bdt text-lg font-extrabold text-white">
                        {formatBDT(t.amountPoisha)}
                      </span>
                      {record?.status === 'confirmed' ? (
                        <Badge tone="emerald">Confirmed ✓</Badge>
                      ) : record?.status === 'paid' ? (
                        <button
                          onClick={() => handleConfirmTransfer(record)}
                          className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
                        >
                          Confirm Receipt
                        </button>
                      ) : (
                        <button
                          onClick={() => handleMarkTransferPaid(t)}
                          className="gradient-accent-btn rounded-xl px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          Mark Paid
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.section>
      )}

      {/* Serial Previous / Save / Next Navigation Bar */}
      <div className="glass-card rounded-2xl p-3 flex items-center justify-between gap-2 sticky bottom-20 lg:bottom-4 z-20 border border-white/15 shadow-2xl">
        <button
          onClick={() => prevExpense && openExpenseDetail(prevExpense.id)}
          disabled={!prevExpense}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-2.5 text-xs font-semibold text-white disabled:opacity-35 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Previous Expense</span>
          <span className="sm:hidden">Prev</span>
        </button>

        <button
          onClick={() => handleSave()}
          disabled={saving}
          className="flex-1 max-w-[200px] gradient-accent-btn inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-4 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          Save Contribution
        </button>

        <button
          onClick={() => (nextExpense ? openExpenseDetail(nextExpense.id) : setActivePage('settlement'))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 hover:bg-cyan-500/25 px-3.5 py-2.5 text-xs font-semibold text-cyan-200 cursor-pointer"
        >
          <span className="hidden sm:inline">{nextExpense ? 'Next Expense' : 'Final Settlement'}</span>
          <span className="sm:hidden">{nextExpense ? 'Next' : 'Settle'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

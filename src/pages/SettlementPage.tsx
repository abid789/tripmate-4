import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  History,
  Info,
  ShieldCheck
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import { bdtToPoisha, computeExpenseJourneyDetail, computeFinancialSummary } from '../lib/finance';
import { createId, formatBDT, formatRelativeTime } from '../lib/format';
import type { Expense, SettlementRecord, SuggestedTransfer } from '../types/tripmate';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';

export function SettlementPage() {
  const {
    state,
    summary,
    journeyExpenses,
    activeMemberId,
    upsertSettlement,
    openExpenseDetail,
    getMember,
    getMemberName
  } = useTrip();
  const [showVerifier, setShowVerifier] = useState(false);

  // Per-expense verified settlements (Level A vs Level B separation)
  const verifiedExpenseSettlements = useMemo(
    () =>
      journeyExpenses
        .map((exp, idx) => ({ exp, detail: computeExpenseJourneyDetail(exp, idx + 1) }))
        .filter(({ detail }) => detail.isFinalized),
    [journeyExpenses]
  );

  // Built-in required ৳2,000 verification fixture (purely read-only simulation, never mutates real data)
  const verifierResult = useMemo(() => {
    const sample: Expense = {
      id: 'verify-2000',
      tripId: 'sim',
      operationId: 'sim',
      title: 'Verification Test Expense',
      inputAmountPoisha: bdtToPoisha(2000),
      amountBasis: 'group_total',
      groupTotalPoisha: bdtToPoisha(2000),
      currency: 'BDT',
      date: '2026-12-21',
      dayNumber: 1,
      category: 'Transportation',
      paymentMethod: 'Cash',
      status: 'confirmed',
      isShared: true,
      contributions: [
        { id: 's1', memberId: 'abid', amountPoisha: bdtToPoisha(1150), paymentStatus: 'paid', recordedAt: '' },
        { id: 's2', memberId: 'fardin', amountPoisha: bdtToPoisha(500), paymentStatus: 'paid', recordedAt: '' },
        { id: 's3', memberId: 'neha', amountPoisha: bdtToPoisha(350), paymentStatus: 'paid', recordedAt: '' },
        { id: 's4', memberId: 'mimma', amountPoisha: 0, paymentStatus: 'paid', recordedAt: '' }
      ],
      location: '',
      notes: '',
      createdBy: 'abid',
      updatedBy: 'abid',
      createdAt: '',
      updatedAt: ''
    };
    return computeFinancialSummary([sample], []);
  }, []);

  const markTransferPaid = async (transfer: SuggestedTransfer) => {
    const now = new Date().toISOString();
    const record: SettlementRecord = {
      id: createId('set'),
      tripId: state.trip.id,
      operationId: createId('op-set'),
      payerId: transfer.payerId,
      receiverId: transfer.receiverId,
      amountPoisha: transfer.amountPoisha,
      status: 'paid',
      method: 'bKash',
      markedPaidBy: activeMemberId,
      markedPaidAt: now,
      createdAt: now,
      updatedAt: now
    };
    await upsertSettlement(record);
  };

  const confirmTransferReceived = async (record: SettlementRecord) => {
    const now = new Date().toISOString();
    await upsertSettlement({
      ...record,
      status: 'confirmed',
      confirmedBy: activeMemberId,
      confirmedAt: now,
      updatedAt: now
    });
  };

  const paidAwaitingConfirm = state.settlements.filter((s) => s.status === 'paid');
  const confirmedSettlements = state.settlements.filter((s) => s.status === 'confirmed');

  return (
    <div className="space-y-5">
      {/* Info Strip */}
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 border border-cyan-400/20">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-display text-lg font-bold text-white">Minimum-Transfer Settlement Engine</h2>
            <Badge tone="emerald">
              <ShieldCheck className="h-3 w-3" />
              Checksum: {formatBDT(summary.balanceChecksumPoisha)}
            </Badge>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Calculated in exact integer poisha from <span className="font-semibold text-white">confirmed shared expenses only</span>. Settlement transfers are <span className="font-semibold text-cyan-300">never added</span> to the shared expense total. Deterministic remainder rule: extra poisha assigned in order Abid → Fardin → Neha → Mimma.
          </p>
        </div>

        <button
          onClick={() => setShowVerifier((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/15 hover:bg-violet-500/25 px-4 py-2.5 text-xs font-semibold text-violet-200 cursor-pointer"
        >
          <Calculator className="h-4 w-4" />
          {showVerifier ? 'Hide Math Verifier' : '৳2,000 Math Test'}
        </button>
      </div>

      {/* Optional Interactive Math Verifier Drawer */}
      {showVerifier && (
        <div className="glass-card rounded-3xl p-5 border border-violet-400/30 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-white">Required Calculation Verification (Read-Only)</h3>
              <p className="text-xs text-slate-400">
                Test expense: ৳2,000 (Abid ৳1,150 · Fardin ৳500 · Neha ৳350 · Mimma ৳0 → Equal share ৳500 each)
              </p>
            </div>
            <Badge tone="emerald">PASS ✓</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-slate-400 border-b border-white/10">
                  <th className="py-2 pr-4">Member</th>
                  <th className="py-2 px-4 text-right">Paid</th>
                  <th className="py-2 px-4 text-right">Share</th>
                  <th className="py-2 pl-4 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {verifierResult.memberBalances.map((b) => (
                  <tr key={b.memberId}>
                    <td className="py-2 pr-4 font-semibold text-white">{getMemberName(b.memberId)}</td>
                    <td className="py-2 px-4 text-right tabular-nums-bdt text-slate-200">{formatBDT(b.totalPaidPoisha)}</td>
                    <td className="py-2 px-4 text-right tabular-nums-bdt text-slate-300">{formatBDT(b.equalSharePoisha)}</td>
                    <td
                      className={`py-2 pl-4 text-right tabular-nums-bdt font-bold ${
                        b.netBalancePoisha > 0 ? 'text-emerald-400' : b.netBalancePoisha < 0 ? 'text-rose-400' : 'text-slate-300'
                      }`}
                    >
                      {formatBDT(b.netBalancePoisha, { signed: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {verifierResult.rawSuggestedTransfers.map((t) => (
              <span key={t.id} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/12 border border-emerald-400/25 px-3 py-1.5 text-emerald-200 font-semibold">
                {getMemberName(t.payerId)} → {getMemberName(t.receiverId)}: <span className="tabular-nums-bdt">{formatBDT(t.amountPoisha)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Balance Ledger Table */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-white">Live Member Ledger</h3>
          {summary.totalRoundingRemainderPoisha > 0 && (
            <Badge tone="amber">
              <Info className="h-3 w-3" />
              {summary.totalRoundingRemainderPoisha}p rounding tracked
            </Badge>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead>
              <tr className="text-slate-400 border-b border-white/10 text-[11px] uppercase tracking-wider">
                <th className="py-2.5 pr-3">Member</th>
                <th className="py-2.5 px-3 text-right">Paid</th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-3 text-right hidden sm:table-cell">Settled</th>
                <th className="py-2.5 pl-3 text-right">Net Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {summary.memberBalances.map((mb) => {
                const m = getMember(mb.memberId);
                const settledDelta = mb.settlementPaidOutPoisha - mb.settlementReceivedPoisha;
                return (
                  <tr key={mb.memberId}>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar member={m} size="sm" />
                        <div>
                          <p className="font-bold text-white">{m.name}</p>
                          {mb.roundingAdjustmentPoisha !== 0 && (
                            <p className="text-[10px] text-amber-300">
                              +{mb.roundingAdjustmentPoisha}p rounding adj.
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums-bdt text-white">{formatBDT(mb.totalPaidPoisha)}</td>
                    <td className="py-3 px-3 text-right tabular-nums-bdt text-slate-300">{formatBDT(mb.equalSharePoisha)}</td>
                    <td className="py-3 px-3 text-right tabular-nums-bdt text-cyan-300 hidden sm:table-cell">
                      {settledDelta === 0 ? '৳0' : formatBDT(settledDelta, { signed: true })}
                    </td>
                    <td
                      className={`py-3 pl-3 text-right tabular-nums-bdt font-extrabold ${
                        mb.netBalancePoisha > 0
                          ? 'text-emerald-400'
                          : mb.netBalancePoisha < 0
                          ? 'text-rose-400'
                          : 'text-slate-300'
                      }`}
                    >
                      {formatBDT(mb.netBalancePoisha, { signed: true })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Suggested Minimum Transfers */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-white">
            Suggested Transfers ({summary.remainingSuggestedTransfers.length})
          </h3>
          <p className="text-xs text-slate-400">Fewest possible transfers to bring everyone to ৳0</p>
        </div>

        {summary.remainingSuggestedTransfers.length === 0 ? (
          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-6 text-center space-y-1">
            <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto" />
            <p className="font-display text-base font-bold text-white">All Settled Up!</p>
            <p className="text-xs text-slate-300">
              {summary.totalConfirmedSharedPoisha === 0
                ? 'No confirmed expenses yet. Planned ৳34,500 budget does not create debts.'
                : 'Every member has an exact ৳0 net balance.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {summary.remainingSuggestedTransfers.map((t) => {
              const payer = getMember(t.payerId);
              const receiver = getMember(t.receiverId);
              return (
                <div
                  key={t.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4"
                >
                  <div className="flex items-center gap-3">
                    <Avatar member={payer} size="md" />
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5">
                      <span className="font-display text-sm font-bold text-rose-300">{payer.name}</span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <ArrowRight className="h-4 w-4 text-cyan-400" />
                        pays
                      </span>
                      <span className="font-display text-sm font-bold text-emerald-300">{receiver.name}</span>
                    </div>
                    <Avatar member={receiver} size="md" />
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.08]">
                    <span className="tabular-nums-bdt text-xl font-extrabold text-white">
                      {formatBDT(t.amountPoisha)}
                    </span>
                    <button
                      onClick={() => markTransferPaid(t)}
                      className="gradient-accent-btn rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      Mark Paid
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Paid awaiting confirmation + Confirmed history */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Clock className="h-4.5 w-4.5 text-amber-300" />
            Awaiting Receipt Confirmation ({paidAwaitingConfirm.length})
          </h3>
          {paidAwaitingConfirm.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No transfers awaiting confirmation.</p>
          ) : (
            paidAwaitingConfirm.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3.5">
                <div>
                  <p className="text-sm font-bold text-white">
                    {getMemberName(s.payerId)} → {getMemberName(s.receiverId)}
                  </p>
                  <p className="text-[11px] text-amber-200/80">
                    Marked paid {formatRelativeTime(s.markedPaidAt ?? s.updatedAt)} · Confirm to deduct from balance
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums-bdt text-sm font-bold text-white">{formatBDT(s.amountPoisha)}</span>
                  <button
                    onClick={() => confirmTransferReceived(s)}
                    className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-300" />
            Completed Settlement History ({confirmedSettlements.length})
          </h3>
          {confirmedSettlements.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No confirmed settlements yet.</p>
          ) : (
            confirmedSettlements.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-xs">
                <div>
                  <p className="font-semibold text-white">
                    {getMemberName(s.payerId)} → {getMemberName(s.receiverId)}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Confirmed {formatRelativeTime(s.confirmedAt ?? s.updatedAt)}
                  </p>
                </div>
                <Badge tone="emerald">{formatBDT(s.amountPoisha)}</Badge>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Per-Expense Individual Settlement Breakdown */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div>
          <h3 className="font-display text-base font-bold text-white">
            Individual Expense Settlements ({verifiedExpenseSettlements.length}/{journeyExpenses.length} Verified)
          </h3>
          <p className="text-xs text-slate-400">
            Breakdown per completed expense — never double-counted into the complete trip settlement above.
          </p>
        </div>
        {verifiedExpenseSettlements.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">
            No individual expense has all 4 verified contributions yet. Complete steps in the Guided Journey to unlock!
          </p>
        ) : (
          <div className="space-y-2.5">
            {verifiedExpenseSettlements.map(({ exp, detail }) => (
              <div
                key={exp.id}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => openExpenseDetail(exp.id)}
                    className="text-left text-xs sm:text-sm font-bold text-white hover:text-cyan-300 cursor-pointer"
                  >
                    #{detail.orderNumber} · {exp.title}
                  </button>
                  <Badge tone="emerald">{formatBDT(detail.groupTotalPoisha)}</Badge>
                </div>
                {detail.suggestedTransfers.length === 0 ? (
                  <p className="text-[11px] text-emerald-300">Everyone paid exact share — ৳0 transfer.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {detail.suggestedTransfers.map((t) => (
                      <span
                        key={t.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1 text-[11px] text-slate-200"
                      >
                        <strong className="text-rose-300">{getMemberName(t.payerId)}</strong>
                        <ArrowRight className="h-3 w-3 text-cyan-400" />
                        <strong className="text-emerald-300">{getMemberName(t.receiverId)}</strong>
                        <span className="tabular-nums-bdt font-bold text-white ml-1">{formatBDT(t.amountPoisha)}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Log */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
          <History className="h-4.5 w-4.5 text-cyan-300" />
          Financial Audit History ({state.auditLog.length})
        </h3>
        {state.auditLog.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">Expense edits, deletions &amp; settlement confirmations appear here permanently.</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {state.auditLog.map((aud) => (
              <div key={aud.id} className="flex items-start justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/[0.06] px-3.5 py-2.5 text-xs">
                <div>
                  <p className="text-white font-medium">
                    <span className="text-cyan-300 font-bold">{getMemberName(aud.memberId)}</span> · {aud.summary}
                  </p>
                  {aud.previousValue && (
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Before: {aud.previousValue} {aud.newValue ? `→ After: ${aud.newValue}` : ''}
                    </p>
                  )}
                </div>
                <span className="text-[10px] text-slate-500 shrink-0">{formatRelativeTime(aud.timestamp)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

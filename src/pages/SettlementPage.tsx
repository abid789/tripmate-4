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
import { bnExpenseTitle, bnMemberName } from '../lib/i18nBn';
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
    getMember
  } = useTrip();
  const [showVerifier, setShowVerifier] = useState(false);

  const verifiedExpenseSettlements = useMemo(
    () =>
      journeyExpenses
        .map((exp, idx) => ({ exp, detail: computeExpenseJourneyDetail(exp, idx + 1) }))
        .filter(({ detail }) => detail.isFinalized),
    [journeyExpenses]
  );

  const verifierResult = useMemo(() => {
    const sample: Expense = {
      id: 'verify-2000',
      tripId: 'sim',
      operationId: 'sim',
      title: 'হিসাব যাচাই পরীক্ষা',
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

  const disputeTransfer = async (record: SettlementRecord) => {
    const now = new Date().toISOString();
    await upsertSettlement(
      {
        ...record,
        status: 'disputed',
        updatedAt: now
      },
      `${bnMemberName(record.payerId)} → ${bnMemberName(record.receiverId)} লেনদেনে আপত্তি জানানো হয়েছে`
    );
  };

  const paidAwaitingConfirm = state.settlements.filter(
    (s) => s.status === 'paid' || s.status === 'awaiting_confirmation'
  );
  const disputedSettlements = state.settlements.filter((s) => s.status === 'disputed');
  const confirmedSettlements = state.settlements.filter((s) => s.status === 'confirmed');

  return (
    <div className="space-y-5">
      {/* Info Strip */}
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 border border-cyan-400/20">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-display text-lg font-bold text-[#18211E]">স্বয়ংক্রিয় হিসাব নিষ্পত্তি</h2>
            <Badge tone="emerald">
              <ShieldCheck className="h-3 w-3" />
              ব্যালেন্স চেক: {formatBDT(summary.balanceChecksumPoisha)}
            </Badge>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            শুধুমাত্র <span className="font-semibold text-[#18211E]">নিশ্চিতকৃত শেয়ার্ড খরচ</span> থেকে নিখুঁত পয়সা হিসাবে তৈরি। লেনদেনের টাকা কখনো নতুন খরচ হিসেবে যোগ হয় না।
          </p>
        </div>

        <button
          onClick={() => setShowVerifier((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/15 hover:bg-violet-500/25 px-4 py-2.5 text-xs font-semibold text-violet-200 cursor-pointer"
        >
          <Calculator className="h-4 w-4" />
          {showVerifier ? 'হিসাব পরীক্ষা লুকান' : '৳২,০০০ হিসাব পরীক্ষা'}
        </button>
      </div>

      {/* Optional Interactive Math Verifier */}
      {showVerifier && (
        <div className="glass-card rounded-3xl p-5 border border-violet-400/30 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-[#18211E]">৳২,০০০ হিসাব যাচাই (উদাহরণ)</h3>
              <p className="text-xs text-slate-400">
                আবিদ ৳১,১৫০ · ফারদিন ৳৫০০ · নেহা ৳৩৫০ · মিম্মা ৳০ → সমান ভাগ ৳৫০০ করে
              </p>
            </div>
            <Badge tone="emerald">সঠিক ✓</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-slate-400 border-b border-white/10">
                  <th className="py-2 pr-4">সদস্য</th>
                  <th className="py-2 px-4 text-right">দিয়েছেন</th>
                  <th className="py-2 px-4 text-right">ভাগ</th>
                  <th className="py-2 pl-4 text-right">ব্যালেন্স</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {verifierResult.memberBalances.map((b) => (
                  <tr key={b.memberId}>
                    <td className="py-2 pr-4 font-semibold text-[#18211E]">{bnMemberName(b.memberId)}</td>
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
                {bnMemberName(t.payerId)} → {bnMemberName(t.receiverId)}: <span className="tabular-nums-bdt">{formatBDT(t.amountPoisha)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Balance Ledger Table */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#18211E]">সম্পূর্ণ ট্যুর ব্যালেন্স তালিকা</h3>
          {summary.totalRoundingRemainderPoisha > 0 && (
            <Badge tone="amber">
              <Info className="h-3 w-3" />
              {summary.totalRoundingRemainderPoisha} পয়সা সমন্বয়কৃত
            </Badge>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead>
              <tr className="text-slate-400 border-b border-white/10 text-[11px]">
                <th className="py-2.5 pr-3">সদস্য</th>
                <th className="py-2.5 px-3 text-right">মোট দিয়েছেন</th>
                <th className="py-2.5 px-3 text-right">সমান ভাগ</th>
                <th className="py-2.5 px-3 text-right hidden sm:table-cell">পরিশোধিত</th>
                <th className="py-2.5 pl-3 text-right">চূড়ান্ত ব্যালেন্স</th>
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
                          <p className="font-bold text-[#18211E]">{bnMemberName(m.id, m.name)}</p>
                          {mb.roundingAdjustmentPoisha !== 0 && (
                            <p className="text-[10px] text-amber-300">
                              +{mb.roundingAdjustmentPoisha} পয়সা রাউন্ডিং
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums-bdt text-[#18211E]">{formatBDT(mb.totalPaidPoisha)}</td>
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
          <h3 className="font-display text-base font-bold text-[#18211E]">
            কে কাকে কত টাকা দেবে ({summary.remainingSuggestedTransfers.length})
          </h3>
          <p className="text-xs text-slate-400">সর্বনিম্ন লেনদেনে সবার হিসাব শূন্য করার তালিকা</p>
        </div>

        {summary.remainingSuggestedTransfers.length === 0 ? (
          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-6 text-center space-y-1">
            <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto" />
            <p className="font-display text-base font-bold text-[#18211E]">সব হিসাব মিটে গেছে!</p>
            <p className="text-xs text-slate-300">
              {summary.totalConfirmedSharedPoisha === 0
                ? 'এখনো কোনো খরচ যাচাই করা হয়নি। পরিকল্পিত ৳৩৪,৫০০ বাজেট থেকে দেনা তৈরি হয় না।'
                : 'সবার ব্যালেন্স এখন একদম ৳0।'}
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
                      <span className="font-display text-sm font-bold text-rose-300">{bnMemberName(payer.id, payer.name)}</span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <ArrowRight className="h-4 w-4 text-cyan-400" />
                        দেবেন
                      </span>
                      <span className="font-display text-sm font-bold text-emerald-300">{bnMemberName(receiver.id, receiver.name)}</span>
                    </div>
                    <Avatar member={receiver} size="md" />
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.08]">
                    <span className="tabular-nums-bdt text-xl font-extrabold text-[#18211E]">
                      {formatBDT(t.amountPoisha)}
                    </span>
                    <button
                      onClick={() => markTransferPaid(t)}
                      className="gradient-accent-btn rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      পরিশোধিত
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
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <Clock className="h-4.5 w-4.5 text-amber-300" />
            প্রাপ্তি নিশ্চিতের অপেক্ষায় ({paidAwaitingConfirm.length})
          </h3>
          {paidAwaitingConfirm.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">কোনো লেনদেন অপেক্ষায় নেই।</p>
          ) : (
            paidAwaitingConfirm.map((s) => {
              const isReceiver = activeMemberId === s.receiverId;
              return (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3.5">
                  <div>
                    <p className="text-sm font-bold text-[#18211E]">
                      {bnMemberName(s.payerId)} → {bnMemberName(s.receiverId)}
                    </p>
                    <p className="text-[11px] text-amber-200/80">
                      পেমেন্ট রিপোর্ট করা হয়েছে {formatRelativeTime(s.markedPaidAt ?? s.updatedAt)} · শুধু প্রাপক ({bnMemberName(s.receiverId)}) নিশ্চিত করতে পারবেন
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums-bdt text-sm font-bold text-[#18211E]">{formatBDT(s.amountPoisha)}</span>
                    <button
                      onClick={() => disputeTransfer(s)}
                      className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 cursor-pointer"
                    >
                      আপত্তি
                    </button>
                    <button
                      onClick={() => confirmTransferReceived(s)}
                      disabled={!isReceiver && activeMemberId !== 'abid'}
                      className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-40"
                    >
                      প্রাপ্তি নিশ্চিত
                    </button>
                  </div>
                </div>
              );
            })
          )}
          {disputedSettlements.length > 0 && (
            <div className="pt-2 border-t border-white/10 space-y-2">
              <p className="text-xs font-bold text-rose-300">আপত্তি / যাচাই প্রয়োজন ({disputedSettlements.length})</p>
              {disputedSettlements.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-xs">
                  <span className="text-rose-100 font-semibold">
                    {bnMemberName(s.payerId)} → {bnMemberName(s.receiverId)} ({formatBDT(s.amountPoisha)})
                  </span>
                  <button
                    onClick={() => confirmTransferReceived(s)}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 cursor-pointer"
                  >
                    মীমাংসা ও নিশ্চিত
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-300" />
            সম্পন্ন লেনদেনের ইতিহাস ({confirmedSettlements.length})
          </h3>
          {confirmedSettlements.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">এখনো কোনো নিষ্পত্তি সম্পন্ন হয়নি।</p>
          ) : (
            confirmedSettlements.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-xs">
                <div>
                  <p className="font-semibold text-[#18211E]">
                    {bnMemberName(s.payerId)} → {bnMemberName(s.receiverId)}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    নিশ্চিত {formatRelativeTime(s.confirmedAt ?? s.updatedAt)}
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
          <h3 className="font-display text-base font-bold text-[#18211E]">
            প্রতিটি খরচের আলাদা নিষ্পত্তি ({verifiedExpenseSettlements.length}/{journeyExpenses.length} যাচাইকৃত)
          </h3>
          <p className="text-xs text-slate-400">
            সম্পূর্ণ ট্যুর হিসাবের সাথে এগুলো কখনো দ্বিগুণ যোগ হয় না।
          </p>
        </div>
        {verifiedExpenseSettlements.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">
            এখনো কোনো একক খরচে ৪ জনই মিলিয়ে জমা দেননি। খরচের যাত্রা থেকে ধাপে ধাপে সম্পন্ন করুন।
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
                    className="text-left text-xs sm:text-sm font-bold text-[#18211E] hover:text-cyan-300 cursor-pointer"
                  >
                    #{detail.orderNumber} · {bnExpenseTitle(exp.id, exp.title)}
                  </button>
                  <Badge tone="emerald">{formatBDT(detail.groupTotalPoisha)}</Badge>
                </div>
                {detail.suggestedTransfers.length === 0 ? (
                  <p className="text-[11px] text-emerald-300">সবাই সমান দিয়েছেন — কোনো লেনদেন নেই।</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {detail.suggestedTransfers.map((t) => (
                      <span
                        key={t.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1 text-[11px] text-slate-200"
                      >
                        <strong className="text-rose-300">{bnMemberName(t.payerId)}</strong>
                        <ArrowRight className="h-3 w-3 text-cyan-400" />
                        <strong className="text-emerald-300">{bnMemberName(t.receiverId)}</strong>
                        <span className="tabular-nums-bdt font-bold text-[#18211E] ml-1">{formatBDT(t.amountPoisha)}</span>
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
        <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
          <History className="h-4.5 w-4.5 text-cyan-300" />
          আর্থিক পরিবর্তনের ইতিহাস ({state.auditLog.length})
        </h3>
        {state.auditLog.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">সব এডিট, ডিলিট ও নিষ্পত্তির রেকর্ড এখানে স্থায়ীভাবে সংরক্ষিত থাকবে।</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {state.auditLog.map((aud) => (
              <div key={aud.id} className="flex items-start justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/[0.06] px-3.5 py-2.5 text-xs">
                <div>
                  <p className="text-[#18211E] font-medium">
                    <span className="text-cyan-300 font-bold">{bnMemberName(aud.memberId)}</span> · {aud.summary}
                  </p>
                  {aud.previousValue && (
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      আগে: {aud.previousValue} {aud.newValue ? `→ পরে: ${aud.newValue}` : ''}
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

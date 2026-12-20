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
  computeLiveRefundPreview,
  poishaToBdt
} from '../lib/finance';
import { createId, formatBDT, formatRelativeTime } from '../lib/format';
import {
  bnCategory,
  bnDayOrdinal,
  bnExpenseIncludedNote,
  bnExpenseLocation,
  bnExpenseNote,
  bnExpenseTitle,
  bnMemberName
} from '../lib/i18nBn';
import type { MemberId, SettlementRecord, SuggestedTransfer } from '../types/tripmate';
import { TravelIconBadge } from '../components/TravelIconBadge';
import { ExpenseBreakdownAnimator } from '../components/ExpenseBreakdownAnimator';
import { ReceiptAttachmentPanel } from '../components/ReceiptAttachmentPanel';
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
  const [inputDirty, setInputDirty] = useState(false);

  const isOrganizer = activeMemberId === 'abid';
  const activeName = bnMemberName(activeMember.id, activeMember.name);
  const myEntry = detail?.memberEntries.find((m) => m.memberId === activeMemberId) ?? null;
  const savedPoisha = myEntry?.amountPoisha ?? null;

  // Reset input strictly from saved record when switching expense or member
  useEffect(() => {
    setMyAmountInput(savedPoisha !== null ? String(poishaToBdt(savedPoisha)) : '');
    setInputDirty(false);
    setSavedNotice(null);
    setAdminTargetId(null);
  }, [expense?.id, activeMemberId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep input synchronized if remote cloud value hydrates while user hasn't typed
  useEffect(() => {
    if (!inputDirty) {
      setMyAmountInput(savedPoisha !== null ? String(poishaToBdt(savedPoisha)) : '');
    }
  }, [savedPoisha, inputDirty]);

  if (!expense || !detail) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <p className="text-[#18211E] font-bold">খরচটি পাওয়া যায়নি।</p>
        <button onClick={() => setActivePage('home')} className="mt-3 gradient-accent-btn rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer">
          তালিকায় ফিরুন
        </button>
      </div>
    );
  }

  const titleBn = bnExpenseTitle(expense.id, expense.title);
  const locationBn = bnExpenseLocation(expense.id, expense.location);
  const noteBn = bnExpenseIncludedNote(expense.id, expense.includedNote) || bnExpenseNote(expense.id, expense.notes);
  const progressPct = Math.round(((currentIndex + 1) / journeyExpenses.length) * 100);
  const trimmedInput = myAmountInput.trim();
  const parsedNum = trimmedInput === '' ? null : Number(trimmedInput);
  const isInvalidInput =
    trimmedInput !== '' && (parsedNum === null || !Number.isFinite(parsedNum) || parsedNum < 0);
  const enteredPoisha = trimmedInput === '' || isInvalidInput ? null : bdtToPoisha(trimmedInput);
  const hasUnsavedChanges = !isInvalidInput && inputDirty && enteredPoisha !== savedPoisha;

  // Missing member names (strictly never conflated with ৳0)
  const missingMemberNames = detail.memberEntries
    .filter((e) => e.amountPoisha === null)
    .map((e) => bnMemberName(e.memberId, getMember(e.memberId).name));

  // Real member-wise submission progress across all stored journey expenses
  const memberProgressCounts = useMemo(() => {
    return state.members.map((m) => {
      const count = journeyExpenses.filter((exp) =>
        exp.contributions.some((c) => c.memberId === m.id)
      ).length;
      return { member: m, count };
    });
  }, [journeyExpenses, state.members]);

  // Live side-by-side refund/due preview as the user types OR based on saved contribution
  const myLiveRefund = useMemo(() => {
    if (!expense || isInvalidInput) return null;
    return computeLiveRefundPreview(expense, activeMemberId, enteredPoisha);
  }, [activeMemberId, enteredPoisha, expense, isInvalidInput]);

  // Detailed Bangla settlement explanation when finalized
  const finalizedExplanation = useMemo(() => {
    if (!detail.isFinalized || detail.suggestedTransfers.length === 0) return null;
    const receivers = detail.memberEntries.filter((e) => (e.balancePoisha ?? 0) > 0);
    const payers = detail.memberEntries.filter((e) => (e.balancePoisha ?? 0) < 0);
    const recText = receivers
      .map((r) => `${bnMemberName(r.memberId)} নিজের ভাগের চেয়ে ${formatBDT(r.balancePoisha ?? 0)} বেশি দিয়েছেন`)
      .join(', ');
    const payText = payers
      .map((p) => `${bnMemberName(p.memberId)} (${formatBDT(Math.abs(p.balancePoisha ?? 0))})`)
      .join(', ');
    return `${recText}। ${payText} তাদের বাকি টাকা পরিশোধ করলে সবার হিসাব সমান হয়ে যাবে।`;
  }, [detail]);

  const handleSave = async (overridePoisha?: number) => {
    if (overridePoisha === undefined && isInvalidInput) {
      pushToast({ title: 'সঠিক সংখ্যা লিখুন', description: 'নেগেটিভ সংখ্যা বা অবৈধ অক্ষর গ্রহণযোগ্য নয়।', tone: 'warning' });
      return;
    }
    const val = overridePoisha !== undefined ? overridePoisha : enteredPoisha;
    if (val === null || val < 0) {
      pushToast({ title: 'সঠিক টাকার পরিমাণ লিখুন', description: '৳0 বা যেকোনো ধনাত্মক সংখ্যা দিন।', tone: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await submitMemberContribution(expense.id, activeMemberId, val);
      setMyAmountInput(String(poishaToBdt(val)));
      setInputDirty(false);
      setSavedNotice(`${activeName}-এর নামে ${formatBDT(val)} সেভ হয়েছে!`);
    } catch (err) {
      pushToast({ title: 'সেভ করা যায়নি', description: err instanceof Error ? err.message : 'সমস্যা হয়েছে', tone: 'error' });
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
      `${titleBn} এর ট্রান্সফার পরিশোধিত চিহ্নিত`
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
      `${titleBn} এর টাকা প্রাপ্তি নিশ্চিত`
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
            সব খরচ
          </button>
          <span className="font-mono font-bold text-cyan-300">
            খরচ {detail.orderNumber} / {journeyExpenses.length}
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
                দিন {expense.dayNumber} · {bnDayOrdinal(20 + expense.dayNumber)}
              </Badge>
              <Badge tone="slate">{bnCategory(expense.category)}</Badge>
              {detail.overallStatus === 'verified' && (
                <Badge tone="emerald">
                  <CheckCircle2 className="h-3 w-3" /> যাচাইকৃত
                </Badge>
              )}
              {(detail.overallStatus === 'needs_attention_overpaid' ||
                detail.overallStatus === 'needs_attention_underpaid') && (
                <Badge tone="rose">
                  <AlertTriangle className="h-3 w-3" /> মনোযোগ প্রয়োজন
                </Badge>
              )}
            </div>
            <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold text-[#18211E] leading-tight">
              {titleBn}
            </h2>
            {locationBn && (
              <p className="text-xs text-slate-400 mt-1">{locationBn}</p>
            )}
          </div>
        </div>

        {/* Big Group Total, Member Count & Equal Share */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3 sm:p-4">
            <p className="text-[10px] sm:text-[11px] text-slate-400 font-semibold">মোট খরচ</p>
            <p className="tabular-nums-bdt text-lg sm:text-2xl font-extrabold text-[#18211E] mt-1">
              {formatBDT(detail.groupTotalPoisha)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3 sm:p-4">
            <p className="text-[10px] sm:text-[11px] text-slate-400 font-semibold">মোট সদস্য</p>
            <p className="text-lg sm:text-2xl font-extrabold text-slate-100 mt-1">
              ৪ জন
            </p>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-cyan-500/15 to-violet-500/15 border border-cyan-400/25 p-3 sm:p-4">
            <p className="text-[10px] sm:text-[11px] text-cyan-200 font-semibold">প্রত্যেকের ভাগ</p>
            <p className="tabular-nums-bdt text-lg sm:text-2xl font-extrabold text-cyan-300 mt-1">
              {formatBDT(detail.equalSharePoisha)}
            </p>
          </div>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          {titleBn}-এর মোট খরচ <strong className="text-[#18211E]">{formatBDT(detail.groupTotalPoisha)}</strong> চারজনের মধ্যে সমানভাবে ভাগ করা হবে। প্রত্যেকের নিজের অংশ{' '}
          <strong className="text-cyan-300">{formatBDT(detail.equalSharePoisha)}</strong>।
        </p>

        {/* Group progress pill strip across all expenses */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.07]">
          {memberProgressCounts.map(({ member, count }) => (
            <span
              key={member.id}
              className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] border border-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200"
            >
              <span>{bnMemberName(member.id, member.name)}:</span>
              <span className="tabular-nums-bdt text-cyan-300">{count}/{journeyExpenses.length}</span>
            </span>
          ))}
        </div>

        {noteBn && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-3 text-xs text-cyan-100">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-cyan-300" />
            <span>{noteBn}</span>
          </div>
        )}
      </motion.div>

      {/* Personal Contribution Entry Form */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 border border-cyan-400/30 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar member={activeMember} size="md" showOnline />
            <div>
              <p className="text-[11px] font-bold text-cyan-300">
                জমা দিচ্ছেন: {activeName}
              </p>
              <h3 className="font-display text-base sm:text-lg font-bold text-[#18211E]">
                তুমি এই খরচের জন্য কত টাকা দিয়েছো?
              </h3>
              <p className="text-xs text-slate-400">
                এই খরচের জন্য তুমি বাস্তবে যত টাকা দিয়েছো, শুধু সেই পরিমাণ টাকা এখানে লিখবে। নিজে না দিলে ৳0 দাও।
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            {hasUnsavedChanges ? (
              <Badge tone="amber">অসংরক্ষিত</Badge>
            ) : savedPoisha !== null ? (
              <Badge tone="emerald">সংরক্ষিত ✓</Badge>
            ) : (
              <Badge tone="slate">জমা হয়নি</Badge>
            )}
            <span title="শুধু তোমার নির্বাচিত প্রোফাইলে সেভ হবে">
              <Lock className="h-3.5 w-3.5 text-slate-500" />
            </span>
          </div>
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
              setInputDirty(true);
              setSavedNotice(null);
            }}
            placeholder="এখানে তোমার দেওয়া টাকার পরিমাণ লিখো"
            className={`w-full rounded-2xl bg-white border pl-11 pr-20 py-4 text-xl sm:text-2xl font-extrabold tabular-nums-bdt text-[#18211E] placeholder:text-sm placeholder:font-normal placeholder:text-[#9AA39E] focus:outline-none focus:ring-2 ${
              isInvalidInput
                ? 'border-rose-400/70 focus:border-rose-300 focus:ring-rose-400/20'
                : 'border-cyan-400/35 focus:border-cyan-300 focus:ring-cyan-400/20'
            }`}
          />
          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg bg-white/[0.08] border border-white/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200">
            ৳ BDT
          </span>
        </div>

        {isInvalidInput && (
          <p className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" />
            দয়া করে ০ বা তার বেশি একটি সঠিক সংখ্যা লিখুন (নেগেটিভ সংখ্যা গ্রহণযোগ্য নয়)।
          </p>
        )}

        {/* Instant Detailed Personal Balance Explanation (3 clear states) */}
        {myLiveRefund && (
          <div
            className={`rounded-2xl border p-4 space-y-2.5 ${
              myLiveRefund.deltaPoisha > 0
                ? 'border-emerald-400/35 bg-emerald-500/12'
                : myLiveRefund.deltaPoisha < 0
                ? 'border-rose-400/35 bg-rose-500/12'
                : 'border-cyan-400/30 bg-cyan-500/10'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <h4 className="font-display text-sm sm:text-base font-extrabold text-[#18211E]">
                  {myLiveRefund.deltaPoisha > 0
                    ? 'তুমি অতিরিক্ত টাকা দিয়েছো!'
                    : myLiveRefund.deltaPoisha < 0
                    ? 'তোমার হিসাব'
                    : 'তোমার হিসাব সম্পূর্ণ!'}
                </h4>
                <p className="text-[11px] text-slate-200/90">
                  {myLiveRefund.deltaPoisha > 0
                    ? 'অতিরিক্ত পাওনার হিসাব'
                    : myLiveRefund.deltaPoisha < 0
                    ? 'আরও দিতে হবে'
                    : 'বাকি দিতে হবে ৳0 · অতিরিক্ত পাওনা ৳0'}
                </p>
              </div>
              <span
                className={`tabular-nums-bdt text-xl sm:text-2xl font-extrabold ${
                  myLiveRefund.deltaPoisha > 0
                    ? 'text-emerald-300'
                    : myLiveRefund.deltaPoisha < 0
                    ? 'text-rose-300'
                    : 'text-cyan-200'
                }`}
              >
                {myLiveRefund.deltaPoisha === 0
                  ? '৳0'
                  : formatBDT(Math.abs(myLiveRefund.deltaPoisha))}
              </span>
            </div>

            {/* Structured personal summary numbers */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="rounded-xl bg-[#F8F7F3] border border-white/10 px-3 py-2">
                <p className="text-[10px] text-slate-400">তোমার নিজের ভাগ</p>
                <p className="tabular-nums-bdt font-bold text-[#18211E]">{formatBDT(myLiveRefund.equalSharePoisha)}</p>
              </div>
              <div className="rounded-xl bg-[#F8F7F3] border border-white/10 px-3 py-2">
                <p className="text-[10px] text-slate-400">তুমি দিয়েছো</p>
                <p className="tabular-nums-bdt font-bold text-[#18211E]">{formatBDT(myLiveRefund.paidPoisha)}</p>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#F8F7F3] border border-white/10 px-3 py-2">
                <p className="text-[10px] text-slate-400">
                  {myLiveRefund.deltaPoisha > 0
                    ? 'তোমার ফেরত পাওনা'
                    : myLiveRefund.deltaPoisha < 0
                    ? 'তোমার আরও দিতে হবে'
                    : 'অবস্থা'}
                </p>
                <p
                  className={`tabular-nums-bdt font-extrabold ${
                    myLiveRefund.deltaPoisha > 0
                      ? 'text-emerald-300'
                      : myLiveRefund.deltaPoisha < 0
                      ? 'text-rose-300'
                      : 'text-cyan-200'
                  }`}
                >
                  {myLiveRefund.deltaPoisha === 0
                    ? 'সমান (৳0)'
                    : formatBDT(Math.abs(myLiveRefund.deltaPoisha))}
                </p>
              </div>
            </div>

            {/* Warm Bangla Explanation Sentence */}
            <p className="text-xs leading-relaxed text-slate-100/95">
              {myLiveRefund.deltaPoisha > 0
                ? `তোমার নিজের অংশ ছিল ${formatBDT(myLiveRefund.equalSharePoisha)}, কিন্তু তুমি দিয়েছো ${formatBDT(myLiveRefund.paidPoisha)}। তাই তুমি অতিরিক্ত ${formatBDT(myLiveRefund.deltaPoisha)} দিয়েছো। অন্য সদস্যদের প্রকৃত অবদানের ভিত্তিতে এই টাকা সমন্বয় করা হবে।`
                : myLiveRefund.deltaPoisha < 0
                ? `তোমার নিজের অংশ ${formatBDT(myLiveRefund.equalSharePoisha)}। তুমি এখন পর্যন্ত ${formatBDT(myLiveRefund.paidPoisha)} দিয়েছো। তাই তোমার আরও ${formatBDT(Math.abs(myLiveRefund.deltaPoisha))} দেওয়া বাকি।`
                : `তুমি তোমার নিজের অংশের পুরো টাকা (${formatBDT(myLiveRefund.equalSharePoisha)}) দিয়ে দিয়েছো। এই খরচে তোমার আর কোনো টাকা দেওয়া বা ফেরত নেওয়া বাকি নেই।`}
            </p>

            {myLiveRefund.counterparties.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <p className="text-[11px] font-semibold text-[#18211E]">
                  {myLiveRefund.deltaPoisha > 0
                    ? 'কার কাছ থেকে কত টাকা পাবে?'
                    : 'সমান ৪ ভাগ করতে যাকে টাকা দেবে:'}{' '}
                  {myLiveRefund.isPreview && (
                    <span className="text-[10px] font-normal text-amber-200">
                      (প্রাক্কলিত — ৪ জনের তথ্য সম্পূর্ণ হলে চূড়ান্ত হবে)
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  {myLiveRefund.counterparties.map((c) => {
                    const cm = getMember(c.memberId);
                    return (
                      <div
                        key={c.memberId}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#F8F7F3] border border-white/12 pl-1.5 pr-3 py-1.5 text-xs"
                      >
                        <Avatar member={cm} size="xs" />
                        <span className="font-bold text-[#18211E]">{bnMemberName(c.memberId, cm.name)}</span>
                        <span
                          className={`tabular-nums-bdt font-extrabold ${
                            myLiveRefund.deltaPoisha > 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {formatBDT(c.amountPoisha)}
                        </span>
                        {c.memberStatus === 'waiting' && (
                          <span className="text-[10px] text-amber-300">(জমা বাকি)</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick Tap Amount Helpers */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleSave(0)}
            disabled={saving}
            className="rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3.5 py-2 text-xs font-semibold text-slate-200 cursor-pointer transition"
          >
            ৳0 (আমি দিইনি)
          </button>
          <button
            type="button"
            onClick={() => {
              setMyAmountInput(String(poishaToBdt(detail.equalSharePoisha)));
              setInputDirty(true);
            }}
            className="rounded-xl border border-cyan-400/30 bg-cyan-500/12 hover:bg-cyan-500/22 px-3.5 py-2 text-xs font-semibold text-cyan-200 cursor-pointer transition"
          >
            সমান ভাগ ({formatBDT(detail.equalSharePoisha)})
          </button>
          <button
            type="button"
            onClick={() => {
              setMyAmountInput(String(poishaToBdt(detail.groupTotalPoisha)));
              setInputDirty(true);
            }}
            className="rounded-xl border border-violet-400/30 bg-violet-500/12 hover:bg-violet-500/22 px-3.5 py-2 text-xs font-semibold text-violet-200 cursor-pointer transition"
          >
            পুরো খরচ দিয়েছি ({formatBDT(detail.groupTotalPoisha)})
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
            ? 'সেভ হচ্ছে...'
            : myEntry && myEntry.status !== 'waiting'
            ? `${activeName}-এর হিসাব আপডেট করুন`
            : `${activeName}-এর হিসাব সেভ করুন`}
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
                className="font-bold underline underline-offset-4 text-[#18211E] cursor-pointer"
              >
                পরবর্তী খরচ →
              </button>
            )}
          </div>
        )}
      </section>

      {/* Live 4-Member Contribution Status */}
      <ExpenseBreakdownAnimator detail={detail} members={state.members} />

      <ReceiptAttachmentPanel expenseId={expense.id} />

      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#18211E]">
              এই খরচে সবার অবদান ({detail.submittedCount}/4)
            </h3>
            <p className="text-xs text-slate-400">
              মোট জমা:{' '}
              <strong className="tabular-nums-bdt text-[#18211E]">{formatBDT(detail.submittedSumPoisha)}</strong>{' '}
              / <strong className="tabular-nums-bdt text-slate-200">{formatBDT(detail.groupTotalPoisha)}</strong>
            </p>
          </div>

          {detail.overallStatus === 'verified' ? (
            <Badge tone="emerald">
              <Sparkles className="h-3 w-3" /> সম্পন্ন ও সঠিক
            </Badge>
          ) : detail.overallStatus === 'needs_attention_overpaid' ? (
            <Badge tone="rose">
              <AlertTriangle className="h-3 w-3" /> বেশি জমা +{formatBDT(Math.abs(detail.remainingPoisha))}
            </Badge>
          ) : detail.overallStatus === 'needs_attention_underpaid' ? (
            <Badge tone="amber">
              <AlertTriangle className="h-3 w-3" /> কম আছে {formatBDT(detail.remainingPoisha)}
            </Badge>
          ) : (
            <Badge tone="slate">
              <Clock className="h-3 w-3" /> বাকি {formatBDT(Math.max(0, detail.remainingPoisha))}
            </Badge>
          )}
        </div>

        {/* Group Total Verification States (A / B / C) + Missing Members Banner */}
        {detail.overallStatus === 'verified' && (
          <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/12 p-3.5 text-xs text-emerald-100 flex items-start gap-2.5">
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 mt-0.5 text-emerald-300" />
            <span>
              <strong>সবাই মিলে ঠিক যত টাকা খরচ হয়েছে, তত টাকাই দিয়েছে। হিসাব মিলেছে!</strong>
            </span>
          </div>
        )}

        {missingMemberNames.length > 0 && (
          <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex items-start gap-2.5">
            <Clock className="h-4.5 w-4.5 shrink-0 mt-0.5 text-amber-300" />
            <span>
              <strong>{missingMemberNames.join(', ')}</strong>-এর অবদানের তথ্য এখনো পাওয়া যায়নি। চারজনের তথ্য সম্পূর্ণ হলে চূড়ান্ত হিসাব দেখানো হবে।
            </span>
          </div>
        )}

        {detail.overallStatus === 'needs_attention_overpaid' && (
          <div className="rounded-2xl border border-rose-400/35 bg-rose-500/12 p-3.5 text-xs text-rose-200 flex items-start gap-2.5">
            <ShieldAlert className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-300" />
            <span>
              <strong>যাচাই প্রয়োজন:</strong> মোট খরচের চেয়ে{' '}
              <strong className="tabular-nums-bdt">{formatBDT(Math.abs(detail.remainingPoisha))}</strong> বেশি জমা হয়েছে। অনুগ্রহ করে অবদান ও খরচের তথ্য যাচাই করো।
            </span>
          </div>
        )}

        {detail.overallStatus === 'needs_attention_underpaid' && (
          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/12 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-amber-300" />
            <span>
              <strong>কম জমা হয়েছে:</strong> মোট খরচের তুলনায় এখনো{' '}
              <strong className="tabular-nums-bdt">{formatBDT(detail.remainingPoisha)}</strong> কম জমা হয়েছে। হিসাব সম্পূর্ণ করতে বাকি টাকা পরিশোধ করতে হবে।
            </span>
          </div>
        )}

        {/* Member Rows */}
        <div className="space-y-2.5">
          {detail.memberEntries.map((entry) => {
            const m = getMember(entry.memberId);
            const mName = bnMemberName(m.id, m.name);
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
                ? 'নিশ্চিত'
                : entry.status === 'updated'
                ? 'আপডেট করেছেন'
                : entry.status === 'submitted'
                ? entry.amountPoisha === 0
                  ? 'জমা ৳0'
                  : 'জমা দিয়েছেন'
                : 'অপেক্ষমান';
            const shareBarPct =
              isWaiting || entry.equalSharePoisha <= 0
                ? 0
                : Math.min(100, Math.round(((entry.amountPoisha ?? 0) / entry.equalSharePoisha) * 100));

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
                        <p className="font-display text-sm font-bold text-[#18211E]">
                          {mName} {isMe && <span className="text-[11px] text-cyan-300">(তুমি)</span>}
                        </p>
                        <Badge tone={statusTone}>{statusLabel}</Badge>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isWaiting
                          ? 'এখনো জমা দেননি (৳0 ধরা হয়নি)'
                          : `আপডেট: ${entry.recordedAt ? formatRelativeTime(entry.recordedAt) : 'এইমাত্র'}`}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {isWaiting ? (
                      <span className="text-xs font-semibold text-amber-300/90">—</span>
                    ) : (
                      <p className="tabular-nums-bdt text-lg font-extrabold text-[#18211E]">
                        {formatBDT(entry.amountPoisha ?? 0)}
                      </p>
                    )}
                    {(() => {
                      if (isWaiting) return null;
                      const diff = (entry.amountPoisha ?? 0) - entry.equalSharePoisha;
                      const preview = computeLiveRefundPreview(expense, m.id);
                      return (
                        <div className="space-y-0.5 mt-0.5">
                          <p
                            className={`tabular-nums-bdt text-[11px] font-bold ${
                              diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-rose-400' : 'text-slate-400'
                            }`}
                          >
                            {diff > 0
                              ? `ফেরত পাবে +${formatBDT(diff)}`
                              : diff < 0
                              ? `দেবে ${formatBDT(Math.abs(diff))}`
                              : 'সমান (৳0)'}
                          </p>
                          {preview && preview.counterparties.length > 0 && (
                            <p className="text-[10px] text-slate-300 max-w-[180px] ml-auto leading-tight">
                              {diff > 0 ? 'নেবে: ' : 'দেবে: '}
                              {preview.counterparties
                                .map((c) => `${bnMemberName(c.memberId)} ${formatBDT(c.amountPoisha)}`)
                                .join(', ')}
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Progress bar relative to equal share */}
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isWaiting
                        ? 'bg-slate-600/40'
                        : (entry.amountPoisha ?? 0) > entry.equalSharePoisha
                        ? 'bg-emerald-400'
                        : (entry.amountPoisha ?? 0) === entry.equalSharePoisha
                        ? 'bg-cyan-400'
                        : 'bg-amber-400'
                    }`}
                    style={{ width: `${shareBarPct}%` }}
                  />
                </div>

                {isOrganizer && !isMe && (
                  <div className="flex justify-end">
                    {adminTargetId === m.id ? (
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <input
                          type="number"
                          min="0"
                          placeholder="টাকা"
                          value={adminAmountInput}
                          onChange={(e) => setAdminAmountInput(e.target.value)}
                          className="w-28 rounded-lg bg-white border border-white/15 px-2.5 py-1 text-xs text-[#18211E] tabular-nums-bdt"
                        />
                        <button
                          onClick={() => handleAdminSave(m.id)}
                          className="rounded-lg bg-cyan-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 cursor-pointer"
                        >
                          সেভ
                        </button>
                        <button
                          onClick={() => setAdminTargetId(null)}
                          className="text-[11px] text-slate-400 cursor-pointer"
                        >
                          বাতিল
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
                        অ্যাডমিন হিসেবে {mName}-এর হিসাব এডিট করুন
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Per-Expense Settlement Card */}
      {detail.isFinalized && (
        <motion.section
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card rounded-3xl p-5 sm:p-6 border border-emerald-400/35 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#18211E] flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                সবার হিসাব সমান করতে যা করতে হবে
              </h3>
              <p className="text-xs text-slate-400">
                সবচেয়ে কম লেনদেন — এটি নতুন খরচ হিসেবে কখনো যোগ হবে না।
              </p>
            </div>
            <Badge tone="emerald">চূড়ান্ত</Badge>
          </div>

          {finalizedExplanation && (
            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-xs text-emerald-100 leading-relaxed">
              {finalizedExplanation}
            </div>
          )}

          {detail.suggestedTransfers.length === 0 ? (
            <p className="text-sm font-semibold text-emerald-300">
              সবাই সমান টাকা দিয়েছেন! কোনো লেনদেন বাকি নেই।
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
                      <span className="font-bold text-rose-300 text-sm">{bnMemberName(payer.id, payer.name)}</span>
                      <ArrowRight className="h-4 w-4 text-cyan-400" />
                      <span className="font-bold text-emerald-300 text-sm">{bnMemberName(receiver.id, receiver.name)}</span>
                      <Avatar member={receiver} size="sm" />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="tabular-nums-bdt text-lg font-extrabold text-[#18211E]">
                        {formatBDT(t.amountPoisha)}
                      </span>
                      {record?.status === 'confirmed' ? (
                        <Badge tone="emerald">নিশ্চিত ✓</Badge>
                      ) : record?.status === 'paid' ? (
                        <button
                          onClick={() => handleConfirmTransfer(record)}
                          className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
                        >
                          প্রাপ্তি নিশ্চিত
                        </button>
                      ) : (
                        <button
                          onClick={() => handleMarkTransferPaid(t)}
                          className="gradient-accent-btn rounded-xl px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          পরিশোধিত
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
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-2.5 text-xs font-semibold text-[#18211E] disabled:opacity-35 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">আগের খরচ</span>
          <span className="sm:hidden">আগের</span>
        </button>

        <button
          onClick={() => handleSave()}
          disabled={saving}
          className="flex-1 max-w-[200px] gradient-accent-btn inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-4 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          জমা সেভ করুন
        </button>

        <button
          onClick={() => (nextExpense ? openExpenseDetail(nextExpense.id) : setActivePage('settlement'))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 hover:bg-cyan-500/25 px-3.5 py-2.5 text-xs font-semibold text-cyan-200 cursor-pointer"
        >
          <span className="hidden sm:inline">{nextExpense ? 'পরবর্তী খরচ' : 'চূড়ান্ত হিসাব'}</span>
          <span className="sm:hidden">{nextExpense ? 'পরবর্তী' : 'হিসাব'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

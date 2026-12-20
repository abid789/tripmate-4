import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, Users, X, Trash2 } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import {
  ALL_CATEGORIES,
  bdtToPoisha,
  CANONICAL_MEMBER_IDS,
  computeGroupTotalPoisha,
  poishaToBdt,
  validateContributions
} from '../lib/finance';
import { createId, formatBDT, getTourDateISO } from '../lib/format';
import { bnCategory, bnDayOrdinal, bnMemberName, bnPaymentMethod } from '../lib/i18nBn';
import type {
  AmountBasis,
  Contribution,
  Expense,
  ExpenseCategory,
  ExpenseStatus,
  MemberId,
  PaymentMethod
} from '../types/tripmate';
import { Avatar } from './ui/Avatar';

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'bKash', 'Nagad', 'Card', 'Bank', 'Other'];

export function ExpenseModal() {
  const {
    state,
    isExpenseModalOpen,
    editingExpense,
    expenseModalPrefill,
    closeExpenseModal,
    upsertExpense,
    deleteExpense,
    activeMemberId
  } = useTrip();

  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [amountBasis, setAmountBasis] = useState<AmountBasis>('group_total');
  const [dayNumber, setDayNumber] = useState(1);
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [status, setStatus] = useState<ExpenseStatus>('confirmed');
  const [isShared, setIsShared] = useState(true);
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [multiPayerMode, setMultiPayerMode] = useState(false);
  const [singlePayer, setSinglePayer] = useState<MemberId>('abid');
  const [payerAmounts, setPayerAmounts] = useState<Record<MemberId, string>>({
    abid: '',
    fardin: '',
    neha: '',
    mimma: ''
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isExpenseModalOpen) return;
    setError(null);
    const src = editingExpense ?? expenseModalPrefill;

    setTitle(src?.title ?? '');
    setAmountBasis(src?.amountBasis ?? 'group_total');
    setAmountInput(
      src?.inputAmountPoisha != null ? String(poishaToBdt(src.inputAmountPoisha)) : ''
    );
    setDayNumber(src?.dayNumber ?? 1);
    setCategory(src?.category ?? 'Food');
    setPaymentMethod(src?.paymentMethod ?? 'Cash');
    setStatus(src?.status ?? (editingExpense ? editingExpense.status : 'confirmed'));
    setIsShared(src?.isShared ?? true);
    setLocation(src?.location ?? '');
    setNotes(src?.notes ?? '');

    const existingContribs = src?.contributions ?? [];
    const nonZero = existingContribs.filter((c) => c.amountPoisha > 0);
    if (nonZero.length > 1) {
      setMultiPayerMode(true);
      const map: Record<MemberId, string> = { abid: '', fardin: '', neha: '', mimma: '' };
      for (const c of existingContribs) {
        map[c.memberId] = c.amountPoisha > 0 ? String(poishaToBdt(c.amountPoisha)) : '';
      }
      setPayerAmounts(map);
    } else if (nonZero.length === 1) {
      setMultiPayerMode(false);
      setSinglePayer(nonZero[0].memberId);
      setPayerAmounts({
        abid: '',
        fardin: '',
        neha: '',
        mimma: '',
        [nonZero[0].memberId]: String(poishaToBdt(nonZero[0].amountPoisha))
      });
    } else {
      setMultiPayerMode(false);
      setSinglePayer(activeMemberId);
      setPayerAmounts({ abid: '', fardin: '', neha: '', mimma: '' });
    }
  }, [activeMemberId, editingExpense, expenseModalPrefill, isExpenseModalOpen]);

  const inputPoisha = useMemo(() => bdtToPoisha(amountInput), [amountInput]);
  const groupTotalPoisha = useMemo(
    () => computeGroupTotalPoisha(inputPoisha, amountBasis),
    [inputPoisha, amountBasis]
  );

  const draftContributions: Contribution[] = useMemo(() => {
    if (status === 'planned') return [];
    const now = new Date().toISOString();
    if (!multiPayerMode) {
      return [
        {
          id: `c-${singlePayer}`,
          memberId: singlePayer,
          amountPoisha: groupTotalPoisha,
          paymentStatus: 'paid',
          recordedAt: now
        }
      ];
    }
    return CANONICAL_MEMBER_IDS.map((id) => ({
      id: `c-${id}`,
      memberId: id,
      amountPoisha: bdtToPoisha(payerAmounts[id] || '0'),
      paymentStatus: 'paid' as const,
      recordedAt: now
    }));
  }, [groupTotalPoisha, multiPayerMode, payerAmounts, singlePayer, status]);

  const validation = useMemo(
    () => validateContributions(groupTotalPoisha, draftContributions),
    [draftContributions, groupTotalPoisha]
  );

  const handleCategoryChange = (cat: ExpenseCategory) => {
    setCategory(cat);
    if (cat === 'Personal') {
      setIsShared(false);
    } else if (category === 'Personal') {
      setIsShared(true);
    }
  };

  const handleSplitEqualPayers = () => {
    const base = Math.floor(groupTotalPoisha / 4);
    const rem = groupTotalPoisha % 4;
    const next = {} as Record<MemberId, string>;
    CANONICAL_MEMBER_IDS.forEach((id, i) => {
      next[id] = String(poishaToBdt(base + (i < rem ? 1 : 0)));
    });
    setPayerAmounts(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Please enter an expense title.');
      return;
    }
    if (groupTotalPoisha <= 0 && !editingExpense?.includedNote) {
      setError('Please enter an amount greater than ৳0.');
      return;
    }
    if (status === 'confirmed' && multiPayerMode && !validation.isExact) {
      setError(
        validation.isOver
          ? `Contributions exceed total by ${formatBDT(validation.diffPoisha)}. Adjust payer amounts to prevent double-counting.`
          : `Contributions are short by ${formatBDT(Math.abs(validation.diffPoisha))}. Match the exact total of ${formatBDT(groupTotalPoisha)}.`
      );
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const expense: Expense = {
        id: editingExpense?.id ?? createId('exp'),
        tripId: state.trip.id,
        operationId: createId('op-exp'),
        title: title.trim(),
        inputAmountPoisha: inputPoisha,
        amountBasis,
        groupTotalPoisha,
        currency: 'BDT',
        date: getTourDateISO(state.trip.tourYear, state.trip.tourMonth, dayNumber),
        dayNumber,
        category,
        paymentMethod,
        status,
        isShared,
        contributions: status === 'confirmed' ? draftContributions : [],
        location: location.trim(),
        notes: notes.trim(),
        includedNote: editingExpense?.includedNote,
        itineraryEventId: editingExpense?.itineraryEventId,
        createdBy: editingExpense?.createdBy ?? activeMemberId,
        updatedBy: activeMemberId,
        createdAt: editingExpense?.createdAt ?? now,
        updatedAt: now
      };
      await upsertExpense(expense);
      closeExpenseModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingExpense) return;
    await deleteExpense(editingExpense.id);
    closeExpenseModal();
  };

  const showDay3Warning = dayNumber === 3 && category === 'Food' && !editingExpense?.id?.startsWith('plan-');
  const showDay5BreakfastHint =
    dayNumber === 5 && title.toLowerCase().includes('breakfast');

  return (
    <AnimatePresence>
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeExpenseModal}
            className="fixed inset-0 bg-[#18211E]/35 backdrop-blur-[2px]"
          />

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="tm-editorial-scope relative w-full sm:max-w-xl bg-white rounded-t-2xl sm:rounded-2xl border border-[#E4E2DA] max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
              <div>
                <h2 className="font-display text-lg font-bold text-[#18211E]">
                  {editingExpense ? 'খরচ এডিট করুন' : 'নতুন খরচ যোগ করুন'}
                </h2>
                <p className="text-xs text-slate-400">
                  {status === 'planned'
                    ? 'পরিকল্পিত খরচ — হিসাব নিষ্পত্তিতে প্রভাব ফেলবে না।'
                    : isShared
                    ? 'নিশ্চিত আসল খরচ — ৪ জনে সমান ভাগ হবে।'
                    : 'ব্যক্তিগত খরচ — গ্রুপ হিসাব থেকে বাদ থাকবে।'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeExpenseModal}
                className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-[#18211E] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {editingExpense?.includedNote && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-3 text-xs text-cyan-200">
                  <Info className="h-4 w-4 shrink-0 mt-0.5 text-cyan-300" />
                  <span>{editingExpense.includedNote}</span>
                </div>
              )}

              {showDay3Warning && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
                  <span>
                    Heads up: Day 3 Beach Valley package (৳6,800) already includes accommodation &amp; food. Only add this if it’s an extra purchase!
                  </span>
                </div>
              )}

              {showDay5BreakfastHint && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
                  <span>
                    Day 5 morning buffet breakfast is already included in Hotel Regal Park (৳5,500) at ৳0 extra. Only enter additional purchases.
                  </span>
                </div>
              )}

              {/* Status & Scope toggles */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-white/[0.04] p-1 flex border border-white/10">
                  <button
                    type="button"
                    onClick={() => setStatus('confirmed')}
                    className={`flex-1 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                      status === 'confirmed'
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/35'
                        : 'text-[#53605B] hover:text-[#18211E]'
                    }`}
                  >
                    নিশ্চিত আসল
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus('planned')}
                    className={`flex-1 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                      status === 'planned'
                        ? 'bg-amber-500/25 text-amber-200 border border-amber-400/35'
                        : 'text-slate-400 hover:text-[#18211E]'
                    }`}
                  >
                    পরিকল্পিত
                  </button>
                </div>

                <div className="rounded-xl bg-white/[0.04] p-1 flex border border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsShared(true)}
                    className={`flex-1 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                      isShared
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/35'
                        : 'text-slate-400 hover:text-[#18211E]'
                    }`}
                  >
                    শেয়ার্ড (÷৪)
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsShared(false)}
                    className={`flex-1 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                      !isShared
                        ? 'bg-pink-500/25 text-pink-200 border border-pink-400/35'
                        : 'text-slate-400 hover:text-[#18211E]'
                    }`}
                  >
                    ব্যক্তিগত
                  </button>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">খরচের নাম</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="যেমন: মেরিন ড্রাইভে চা-নাস্তা"
                  className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E] placeholder:text-[#9AA39E] focus:outline-none focus:border-cyan-400/60"
                />
              </div>

              {/* Amount + Basis */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    টাকার পরিমাণ (BDT)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cyan-300 font-semibold">৳</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-xl bg-white/[0.05] border border-white/12 pl-8 pr-3.5 py-2.5 text-sm tabular-nums-bdt text-[#18211E] placeholder:text-[#9AA39E] focus:outline-none focus:border-cyan-400/60"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">হিসাবের ধরন</label>
                  <div className="rounded-xl bg-white/[0.04] p-1 flex border border-white/10 h-[42px]">
                    <button
                      type="button"
                      onClick={() => setAmountBasis('group_total')}
                      className={`flex-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        amountBasis === 'group_total'
                          ? 'bg-violet-500/30 text-violet-100 border border-violet-400/35'
                          : 'text-slate-400 hover:text-[#18211E]'
                      }`}
                    >
                      গ্রুপ মোট
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmountBasis('per_person')}
                      className={`flex-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        amountBasis === 'per_person'
                          ? 'bg-violet-500/30 text-violet-100 border border-violet-400/35'
                          : 'text-slate-400 hover:text-[#18211E]'
                      }`}
                    >
                      জনপ্রতি (×৪)
                    </button>
                  </div>
                </div>
              </div>

              {/* Live calculated total preview */}
              <div className="rounded-2xl border border-cyan-400/20 bg-gradient-to-r from-cyan-500/10 to-violet-500/10 px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] text-slate-300 font-semibold">
                    মোট গ্রুপ খরচ
                  </p>
                  <p className="text-xs text-slate-400">
                    {amountBasis === 'per_person'
                      ? `${formatBDT(inputPoisha)} × ৪ জন সদস্য`
                      : 'সরাসরি পুরো গ্রুপের খরচ'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular-nums-bdt text-xl font-bold text-cyan-300">
                    {formatBDT(groupTotalPoisha)}
                  </p>
                  {isShared && (
                    <p className="tabular-nums-bdt text-[11px] text-slate-300">
                      ≈ {formatBDT(Math.round(groupTotalPoisha / 4))}/person
                    </p>
                  )}
                </div>
              </div>

              {/* Day, Category, Method */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">দিন</label>
                  <select
                    value={dayNumber}
                    onChange={(e) => setDayNumber(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#0D1526] border border-white/12 px-2.5 py-2.5 text-xs sm:text-sm text-[#18211E] focus:outline-none focus:border-cyan-400/60"
                  >
                    {[1, 2, 3, 4, 5].map((d) => (
                      <option key={d} value={d}>
                        দিন {d} ({bnDayOrdinal(20 + d)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">ক্যাটাগরি</label>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value as ExpenseCategory)}
                    className="w-full rounded-xl bg-[#0D1526] border border-white/12 px-2.5 py-2.5 text-xs sm:text-sm text-[#18211E] focus:outline-none focus:border-cyan-400/60"
                  >
                    {ALL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {bnCategory(c)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">মাধ্যম</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-xl bg-[#0D1526] border border-white/12 px-2.5 py-2.5 text-xs sm:text-sm text-[#18211E] focus:outline-none focus:border-cyan-400/60"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {bnPaymentMethod(pm)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Payer Section — only for confirmed expenses */}
              {status === 'confirmed' && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#18211E]">
                      <Users className="h-4 w-4 text-cyan-300" />
                      <span>কে টাকা দিয়েছেন?</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMultiPayerMode((v) => !v)}
                      className="text-xs font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      {multiPayerMode ? 'একক প্রদানে ফিরুন' : 'একাধিক জন দিয়েছেন?'}
                    </button>
                  </div>

                  {!multiPayerMode ? (
                    <div className="grid grid-cols-4 gap-2">
                      {state.members.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSinglePayer(m.id)}
                          className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition cursor-pointer ${
                            singlePayer === m.id
                              ? 'border-cyan-400/50 bg-cyan-500/20'
                              : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.06]'
                          }`}
                        >
                          <Avatar member={m} size="sm" />
                          <span className="text-[11px] font-semibold text-[#18211E]">{bnMemberName(m.id, m.name)}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-400">কে কত টাকা দিয়েছেন লিখুন:</span>
                        <button
                          type="button"
                          onClick={handleSplitEqualPayers}
                          className="text-[11px] font-semibold text-violet-300 hover:text-violet-200 cursor-pointer"
                        >
                          সমান ভাগ করুন
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {state.members.map((m) => (
                          <div key={m.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                            <Avatar member={m} size="xs" />
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] text-slate-300 leading-none mb-1">{bnMemberName(m.id, m.name)}</p>
                              <div className="flex items-center gap-1">
                                <span className="text-xs text-slate-400">৳</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  inputMode="decimal"
                                  value={payerAmounts[m.id]}
                                  onChange={(e) =>
                                    setPayerAmounts((prev) => ({ ...prev, [m.id]: e.target.value }))
                                  }
                                  placeholder="0"
                                  className="w-full bg-transparent text-sm tabular-nums-bdt text-[#18211E] focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium border ${
                          validation.isExact
                            ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-400/30 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          {validation.isExact ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          )}
                          Entered: {formatBDT(validation.sumPoisha)} / {formatBDT(groupTotalPoisha)}
                        </span>
                        <span className="tabular-nums-bdt">
                          {validation.isExact
                            ? 'Exact match'
                            : validation.isOver
                            ? `+${formatBDT(validation.diffPoisha)} excess`
                            : `${formatBDT(Math.abs(validation.diffPoisha))} left`}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Location & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Inani Beach"
                    className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E] placeholder:text-[#9AA39E] focus:outline-none focus:border-cyan-400/60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Notes</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional receipt details"
                    className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E] placeholder:text-[#9AA39E] focus:outline-none focus:border-cyan-400/60"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-white/10 bg-[#0A1120]/80 shrink-0 safe-pb">
              {editingExpense ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  মুছুন
                </button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeExpenseModal}
                  className="rounded-xl border border-white/12 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="gradient-accent-btn rounded-xl px-5 py-2 text-xs font-bold text-white transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'সেভ হচ্ছে...' : editingExpense ? 'পরিবর্তন সেভ করুন' : status === 'confirmed' ? 'খরচ সেভ করুন' : 'পরিকল্পিত সেভ করুন'}
                </button>
              </div>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}

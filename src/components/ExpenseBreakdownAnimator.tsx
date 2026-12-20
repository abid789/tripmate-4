import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Play, Sparkles } from 'lucide-react';
import type { ExpenseJourneyDetail, Member } from '../types/tripmate';
import { formatBDT } from '../lib/format';
import { bnMemberName } from '../lib/i18nBn';
import { Avatar } from './ui/Avatar';

function AnimatedCounter({ valuePoisha }: { valuePoisha: number }) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(prefersReduced ? valuePoisha : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(valuePoisha);
      return;
    }
    const start = performance.now();
    const duration = 550;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(valuePoisha * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [prefersReduced, valuePoisha]);

  return <span className="tabular-nums-bdt">{formatBDT(display)}</span>;
}

export function ExpenseBreakdownAnimator({
  detail,
  members
}: {
  detail: ExpenseJourneyDetail;
  members: Member[];
}) {
  const [runKey, setRunKey] = useState(0);
  const getMember = (id: string) => members.find((m) => m.id === id) ?? members[0];
  const maxBar = Math.max(
    detail.equalSharePoisha,
    ...detail.memberEntries.map((e) => e.amountPoisha ?? 0),
    1
  );

  return (
    <section
      key={runKey}
      className="glass-card rounded-3xl p-5 sm:p-6 border border-violet-400/25 space-y-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-violet-300" />
            অ্যানিমেটেড খরচের বিশ্লেষণ
          </h3>
          <p className="text-xs text-slate-400">মোট খরচ থেকে ৪ জনে সমান ভাগ ও নিষ্পত্তির ধাপ</p>
        </div>
        <button
          type="button"
          onClick={() => setRunKey((k) => k + 1)}
          className="inline-flex items-center gap-1 rounded-xl border border-violet-400/30 bg-violet-500/15 hover:bg-violet-500/25 px-3 py-1.5 text-[11px] font-semibold text-violet-200 cursor-pointer"
        >
          <Play className="h-3 w-3" />
          আবার দেখুন
        </button>
      </div>

      {/* Step 1 -> 2 -> 3 */}
      <div className="grid sm:grid-cols-3 gap-2.5 text-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5"
        >
          <p className="text-[10px] font-bold text-slate-400">ধাপ ১ · মোট খরচ</p>
          <p className="mt-1 text-xl font-extrabold text-white">
            <AnimatedCounter valuePoisha={detail.groupTotalPoisha} />
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.12 }}
          className="rounded-2xl bg-violet-500/12 border border-violet-400/25 p-3.5 flex flex-col items-center justify-center"
        >
          <p className="text-[10px] font-bold text-violet-300">ধাপ ২ · সমান বিভাজন</p>
          <div className="mt-1.5 flex items-center gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <motion.span
                key={i}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.18 + i * 0.08 }}
                className="h-6 w-6 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 text-[10px] font-extrabold text-white flex items-center justify-center"
              >
                ১
              </motion.span>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.24 }}
          className="rounded-2xl bg-cyan-500/12 border border-cyan-400/30 p-3.5"
        >
          <p className="text-[10px] font-bold text-cyan-200">ধাপ ৩ · প্রত্যেকের ভাগ</p>
          <p className="mt-1 text-xl font-extrabold text-cyan-300">
            <AnimatedCounter valuePoisha={detail.equalSharePoisha} />
          </p>
        </motion.div>
      </div>

      {/* Step 4 & 5: Actual Contribution vs Equal Share bars */}
      <div className="space-y-3">
        <p className="text-[11px] font-bold text-slate-300">
          ধাপ ৪ ও ৫ · প্রত্যেকের প্রকৃত জমা বনাম সমান ভাগ (অতিরিক্ত / কম)
        </p>
        {detail.memberEntries.map((entry, idx) => {
          const m = getMember(entry.memberId);
          const paid = entry.amountPoisha ?? 0;
          const pct = Math.min(100, Math.round((paid / maxBar) * 100));
          const sharePct = Math.min(100, Math.round((entry.equalSharePoisha / maxBar) * 100));
          const delta = entry.amountPoisha === null ? null : paid - entry.equalSharePoisha;
          return (
            <div key={entry.memberId} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Avatar member={m} size="xs" />
                  <span className="font-bold text-white">{bnMemberName(m.id, m.name)}</span>
                </div>
                <div className="flex items-center gap-2 tabular-nums-bdt">
                  {entry.amountPoisha === null ? (
                    <span className="text-[11px] text-amber-300">অপেক্ষমান</span>
                  ) : (
                    <>
                      <span className="text-white font-semibold">{formatBDT(paid)}</span>
                      <span
                        className={`text-[11px] font-bold ${
                          (delta ?? 0) > 0
                            ? 'text-emerald-400'
                            : (delta ?? 0) < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        ({formatBDT(delta ?? 0, { signed: true })})
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="relative h-3 rounded-full bg-white/[0.07] overflow-hidden">
                {/* Equal share marker line */}
                <span
                  className="absolute top-0 bottom-0 w-0.5 bg-white/50 z-10"
                  style={{ left: `${sharePct}%` }}
                  title={`সমান ভাগ: ${formatBDT(entry.equalSharePoisha)}`}
                />
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: entry.amountPoisha === null ? 0 : `${pct}%` }}
                  transition={{ duration: 0.45, delay: 0.25 + idx * 0.08 }}
                  className={`h-full rounded-full ${
                    (delta ?? 0) > 0
                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                      : (delta ?? 0) < 0
                      ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                      : 'bg-cyan-400'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Step 6: Final Who Pays Whom */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55 }}
        className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2"
      >
        <p className="text-[11px] font-bold text-slate-300">ধাপ ৬ · কে কাকে দেবে</p>
        {detail.isFinalized ? (
          detail.suggestedTransfers.length === 0 ? (
            <p className="text-xs font-semibold text-emerald-300">সবাই সমান টাকা দিয়েছেন — কোনো লেনদেন বাকি নেই!</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {detail.suggestedTransfers.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/12 border border-emerald-400/25 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <strong className="text-rose-300">{bnMemberName(t.payerId)}</strong>
                  <ArrowRight className="h-3.5 w-3.5 text-cyan-300" />
                  <strong className="text-emerald-300">{bnMemberName(t.receiverId)}</strong>
                  <span className="tabular-nums-bdt text-emerald-200">{formatBDT(t.amountPoisha)}</span>
                </span>
              ))}
            </div>
          )
        ) : (
          <p className="text-xs text-amber-200/90">
            ৪ জনের জমা সম্পন্ন এবং মোট খরচ মিললে চূড়ান্ত লেনদেন এখানে দেখাবে ({detail.submittedCount}/4 জমা হয়েছে)।
          </p>
        )}
      </motion.div>
    </section>
  );
}

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Play } from 'lucide-react';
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
    const duration = 420;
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
      className="bg-white border border-[#E4E2DA] rounded-2xl p-5 space-y-5"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFECE4]">
        <div>
          <h3 className="font-display text-[16px] font-semibold text-[#18211E]">
            সমান ৪ ভাগের বিশ্লেষণ
          </h3>
          <p className="text-[12px] text-[#76827D]">মোট খরচ থেকে প্রত্যেকের ভাগ ও পার্থক্য</p>
        </div>
        <button
          type="button"
          onClick={() => setRunKey((k) => k + 1)}
          className="tm-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer"
        >
          <Play className="h-3 w-3" />
          রিপ্লে
        </button>
      </div>

      {/* Step 1 -> 2 -> 3 */}
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-xl bg-[#F8F7F3] border border-[#E4E2DA] p-3">
          <p className="text-[10px] font-medium text-[#76827D]">মোট খরচ</p>
          <p className="mt-1 text-[16px] sm:text-[18px] font-semibold text-[#18211E]">
            <AnimatedCounter valuePoisha={detail.groupTotalPoisha} />
          </p>
        </div>
        <div className="rounded-xl bg-[#F2F6F4] border border-[#D0DFD7] p-3 flex flex-col items-center justify-center">
          <p className="text-[10px] font-medium text-[#143D32]">সমান ভাগ</p>
          <div className="mt-1.5 flex items-center gap-1">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="h-5 w-5 rounded-full bg-[#143D32] text-[10px] font-semibold text-white flex items-center justify-center"
              >
                ১
              </span>
            ))}
          </div>
        </div>
        <div className="rounded-xl bg-[#EAF3EE] border border-[#C5DDD0] p-3">
          <p className="text-[10px] font-medium text-[#2D6A4F]">প্রত্যেকের ভাগ</p>
          <p className="mt-1 text-[16px] sm:text-[18px] font-semibold text-[#143D32]">
            <AnimatedCounter valuePoisha={detail.equalSharePoisha} />
          </p>
        </div>
      </div>

      {/* Contribution bars vs equal share line */}
      <div className="space-y-3">
        {detail.memberEntries.map((entry, idx) => {
          const m = getMember(entry.memberId);
          const paid = entry.amountPoisha ?? 0;
          const pct = Math.min(100, Math.round((paid / maxBar) * 100));
          const sharePct = Math.min(100, Math.round((entry.equalSharePoisha / maxBar) * 100));
          const delta = entry.amountPoisha === null ? null : paid - entry.equalSharePoisha;
          return (
            <div key={entry.memberId} className="space-y-1">
              <div className="flex items-center justify-between text-[12px]">
                <div className="flex items-center gap-2">
                  <Avatar member={m} size="xs" />
                  <span className="font-medium text-[#18211E]">{bnMemberName(m.id, m.name)}</span>
                </div>
                <div className="flex items-center gap-1.5 tabular-nums-bdt">
                  {entry.amountPoisha === null ? (
                    <span className="text-[11px] text-[#9A5B13]">অপেক্ষমান</span>
                  ) : (
                    <>
                      <span className="text-[#18211E] font-semibold">{formatBDT(paid)}</span>
                      <span
                        className={`text-[11px] font-medium ${
                          (delta ?? 0) > 0
                            ? 'text-[#2D6A4F]'
                            : (delta ?? 0) < 0
                            ? 'text-[#A93A3A]'
                            : 'text-[#76827D]'
                        }`}
                      >
                        ({formatBDT(delta ?? 0, { signed: true })})
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="relative h-2 rounded-full bg-[#EFECE4] overflow-hidden">
                <span
                  className="absolute top-0 bottom-0 w-0.5 bg-[#18211E]/35 z-10"
                  style={{ left: `${sharePct}%` }}
                  title={`সমান ভাগ: ${formatBDT(entry.equalSharePoisha)}`}
                />
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: entry.amountPoisha === null ? 0 : `${pct}%` }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                  className={`h-full rounded-full ${
                    (delta ?? 0) > 0
                      ? 'bg-[#2D6A4F]'
                      : (delta ?? 0) < 0
                      ? 'bg-[#B46914]'
                      : 'bg-[#143D32]'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Who pays whom summary */}
      <div className="rounded-xl bg-[#F8F7F3] border border-[#E4E2DA] p-3.5 space-y-2">
        <p className="text-[11px] font-semibold text-[#53605B]">চূড়ান্ত নিষ্পত্তি</p>
        {detail.isFinalized ? (
          detail.suggestedTransfers.length === 0 ? (
            <p className="text-[12px] font-medium text-[#2D6A4F]">সবাই সমান টাকা দিয়েছেন — কোনো লেনদেন বাকি নেই।</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {detail.suggestedTransfers.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#E4E2DA] px-3 py-1.5 text-[12px] font-medium text-[#18211E]"
                >
                  <strong className="text-[#A93A3A]">{bnMemberName(t.payerId)}</strong>
                  <ArrowRight className="h-3 w-3 text-[#76827D]" />
                  <strong className="text-[#2D6A4F]">{bnMemberName(t.receiverId)}</strong>
                  <span className="tabular-nums-bdt font-semibold">{formatBDT(t.amountPoisha)}</span>
                </span>
              ))}
            </div>
          )
        ) : (
          <p className="text-[12px] text-[#76827D]">
            ৪ জনের জমা সম্পন্ন এবং মোট খরচ মিললে চূড়ান্ত লেনদেন দেখাবে ({detail.submittedCount}/4 জমা)।
          </p>
        )}
      </div>
    </section>
  );
}

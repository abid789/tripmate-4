import React, { useMemo } from 'react';
import { Award, Camera, CheckSquare, Crown, Sparkles, Zap } from 'lucide-react';
import type { ChecklistItem, Expense, GalleryPhoto, Member, MemberId } from '../types/tripmate';
import { bnMemberName } from '../lib/i18nBn';

interface FunBadge {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  earned: boolean;
  progressText: string;
}

/**
 * 100% decorative achievements computed strictly read-only from existing stored data.
 * Never alters any financial balance, settlement, or database record.
 */
export function FunBadgesCard({
  member,
  allMembers,
  expenses,
  gallery,
  checklist
}: {
  member: Member;
  allMembers: Member[];
  expenses: Expense[];
  gallery: GalleryPhoto[];
  checklist: ChecklistItem[];
}) {
  const badges = useMemo<FunBadge[]>(() => {
    const shared = expenses.filter((e) => e.isShared);
    const totalShared = Math.max(1, shared.length);

    const contribCounts = new Map<MemberId, number>();
    for (const m of allMembers) {
      contribCounts.set(
        m.id,
        shared.filter((e) => e.contributions.some((c) => c.memberId === m.id)).length
      );
    }
    const myContribs = contribCounts.get(member.id) ?? 0;
    const maxContribs = Math.max(...Array.from(contribCounts.values()), 1);

    const myPhotos = gallery.filter((g) => g.uploadedBy === member.id).length;
    const myCompletedTasks = checklist.filter((c) => c.completed && c.assignedTo === member.id).length;
    const allCompletedTasks = checklist.filter((c) => c.completed).length;

    const confirmedCount = shared.filter((e) => e.status === 'confirmed').length;

    return [
      {
        id: 'budget-master',
        title: 'বাজেট মাস্টার',
        description: 'সব শেয়ার্ড খরচে হিসাব ট্র্যাক করা',
        icon: Sparkles,
        tone: 'from-cyan-500/25 to-blue-500/15 border-cyan-400/35 text-cyan-200',
        earned: confirmedCount >= 1 || myContribs >= Math.ceil(totalShared * 0.5),
        progressText: `${myContribs}/${shared.length} খরচ`
      },
      {
        id: 'fast-contributor',
        title: 'দ্রুত অংশগ্রহণকারী',
        description: 'দলে সবচেয়ে এগিয়ে হিসাব জমা দেওয়া',
        icon: Zap,
        tone: 'from-amber-500/25 to-orange-500/15 border-amber-400/35 text-amber-200',
        earned: myContribs > 0 && myContribs === maxContribs,
        progressText: `${myContribs}টি জমা`
      },
      {
        id: 'travel-photographer',
        title: 'ট্র্যাভেল ফটোগ্রাফার',
        description: 'ট্যুর গ্যালারিতে স্মৃতিময় ছবি/ভিডিও যোগ করা',
        icon: Camera,
        tone: 'from-pink-500/25 to-rose-500/15 border-pink-400/35 text-pink-200',
        earned: myPhotos >= 1,
        progressText: `${myPhotos}টি ছবি/ভিডিও`
      },
      {
        id: 'trip-organizer',
        title: 'ট্রিপ অর্গানাইজার',
        description: 'ভ্রমণ পরিকল্পনা ও রুম সমন্বয়ে ভূমিকা',
        icon: Crown,
        tone: 'from-violet-500/25 to-purple-500/15 border-violet-400/35 text-violet-200',
        earned: member.role === 'organizer' || expenses.filter((e) => e.createdBy === member.id).length >= 3,
        progressText: member.role === 'organizer' ? 'আয়োজক' : `${expenses.filter((e) => e.createdBy === member.id).length}টি খরচ যোগ`
      },
      {
        id: 'checklist-champion',
        title: 'চেকলিস্ট চ্যাম্পিয়ন',
        description: 'প্যাকিং ও ভ্রমণ প্রস্তুতি কাজ সম্পন্ন করা',
        icon: CheckSquare,
        tone: 'from-emerald-500/25 to-teal-500/15 border-emerald-400/35 text-emerald-200',
        earned: myCompletedTasks >= 1 || (allCompletedTasks >= 3 && member.role === 'organizer'),
        progressText: `${myCompletedTasks}টি কাজ সম্পন্ন`
      }
    ];
  }, [allMembers, checklist, expenses, gallery, member.id, member.role]);

  const earnedCount = badges.filter((b) => b.earned).length;

  return (
    <section className="glass-card rounded-3xl p-5 space-y-3 border border-white/12">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Award className="h-4.5 w-4.5 text-amber-300" />
            মজার ব্যাজ ও অর্জন — {bnMemberName(member.id, member.name)}
          </h3>
          <p className="text-[11px] text-slate-400">
            শুধু আনন্দের জন্য · কোনো আর্থিক হিসাব বা নিষ্পত্তিতে এর প্রভাব নেই।
          </p>
        </div>
        <span className="rounded-full bg-amber-500/15 border border-amber-400/30 px-2.5 py-1 text-[11px] font-bold text-amber-200">
          {earnedCount}/{badges.length}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {badges.map((b) => {
          const Icon = b.icon;
          return (
            <div
              key={b.id}
              className={`rounded-2xl border p-3 transition flex flex-col gap-1.5 ${
                b.earned
                  ? `bg-gradient-to-br ${b.tone}`
                  : 'bg-white/[0.02] border-white/10 text-slate-500 opacity-65'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon className="h-4.5 w-4.5" />
                <span className="text-[10px] font-bold">
                  {b.earned ? 'অর্জিত ✓' : 'বাকি'}
                </span>
              </div>
              <p className={`text-xs font-bold ${b.earned ? 'text-white' : 'text-slate-400'}`}>
                {b.title}
              </p>
              <p className="text-[10px] leading-snug opacity-85">{b.description}</p>
              <p className="text-[10px] font-mono mt-auto pt-1 opacity-90">{b.progressText}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

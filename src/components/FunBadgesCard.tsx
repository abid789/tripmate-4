import React, { useMemo } from 'react';
import { Award, Camera, CheckSquare, Crown, Sparkles, Zap } from 'lucide-react';
import type { ChecklistItem, Expense, GalleryPhoto, Member, MemberId } from '../types/tripmate';
import { bnMemberName } from '../lib/i18nBn';

interface FunBadge {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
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
        description: 'শেয়ার্ড খরচের হিসাব নিয়মিত রাখা',
        icon: Sparkles,
        earned: confirmedCount >= 1 || myContribs >= Math.ceil(totalShared * 0.5),
        progressText: `${myContribs}/${shared.length}`
      },
      {
        id: 'fast-contributor',
        title: 'দ্রুত অংশগ্রহণকারী',
        description: 'সবচেয়ে বেশি খরচে জমা দেওয়া',
        icon: Zap,
        earned: myContribs > 0 && myContribs === maxContribs,
        progressText: `${myContribs}টি জমা`
      },
      {
        id: 'travel-photographer',
        title: 'ট্র্যাভেল ফটোগ্রাফার',
        description: 'গ্যালারিতে ভ্রমণের স্মৃতি যোগ করা',
        icon: Camera,
        earned: myPhotos >= 1,
        progressText: `${myPhotos}টি ছবি`
      },
      {
        id: 'trip-organizer',
        title: 'ট্রিপ অর্গানাইজার',
        description: 'ভ্রমণ পরিকল্পনা সমন্বয়ে ভূমিকা',
        icon: Crown,
        earned: member.role === 'organizer' || expenses.filter((e) => e.createdBy === member.id).length >= 3,
        progressText: member.role === 'organizer' ? 'আয়োজক' : `${expenses.filter((e) => e.createdBy === member.id).length}টি যোগ`
      },
      {
        id: 'checklist-champion',
        title: 'চেকলিস্ট চ্যাম্পিয়ন',
        description: 'প্রস্তুতি কাজ সম্পন্ন করা',
        icon: CheckSquare,
        earned: myCompletedTasks >= 1 || (allCompletedTasks >= 3 && member.role === 'organizer'),
        progressText: `${myCompletedTasks}টি সম্পন্ন`
      }
    ];
  }, [allMembers, checklist, expenses, gallery, member.id, member.role]);

  const earnedCount = badges.filter((b) => b.earned).length;

  return (
    <section className="bg-white border border-[#E4E2DA] rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFECE4]">
        <div>
          <h3 className="font-display text-[15px] font-semibold text-[#18211E] flex items-center gap-2">
            <Award className="h-4 w-4 text-[#143D32]" />
            অর্জন — {bnMemberName(member.id, member.name)}
          </h3>
          <p className="text-[11px] text-[#76827D]">
            শুধু ডেকোরেটিভ ব্যাজ · কোনো আর্থিক হিসাবে প্রভাব নেই।
          </p>
        </div>
        <span className="rounded-full bg-[#E8F0EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#143D32]">
          {earnedCount}/{badges.length}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {badges.map((b) => {
          const Icon = b.icon;
          return (
            <div
              key={b.id}
              className={`rounded-xl border p-3 flex flex-col gap-1 ${
                b.earned
                  ? 'bg-[#F2F6F4] border-[#C9DBD2] text-[#143D32]'
                  : 'bg-[#FAF9F5] border-[#EFECE4] text-[#9AA39E]'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon className="h-4 w-4" />
                <span className="text-[10px] font-medium">
                  {b.earned ? 'অর্জিত' : 'বাকি'}
                </span>
              </div>
              <p className={`text-[12px] font-semibold ${b.earned ? 'text-[#18211E]' : 'text-[#76827D]'}`}>
                {b.title}
              </p>
              <p className="text-[10px] text-[#76827D] leading-snug">{b.description}</p>
              <p className="text-[10px] tabular-nums-bdt mt-auto pt-1 font-medium">{b.progressText}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

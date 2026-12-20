import React, { useMemo, useState } from 'react';
import { Activity, Filter } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { ActivityItem, MemberId } from '../types/tripmate';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { formatBDT, formatRelativeTime } from '../lib/format';
import { bnMemberName } from '../lib/i18nBn';

const ENTITY_LABEL: Record<ActivityItem['entityType'], string> = {
  expense: 'খরচ',
  settlement: 'নিষ্পত্তি',
  itinerary: 'ভ্রমণসূচি',
  trip: 'ট্রিপ রুম',
  note: 'নোট',
  checklist: 'তালিকা',
  gallery: 'ছবি',
  member: 'সদস্য'
};

export function ActivityFeedPage() {
  const { state, getMember, setActivePage } = useTrip();
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'contribution' | 'settlement' | 'itinerary' | 'group'>('all');
  const [memberFilter, setMemberFilter] = useState<MemberId | 'all'>('all');

  const items = useMemo(() => {
    return state.activities.filter((a) => {
      if (memberFilter !== 'all' && a.memberId !== memberFilter) return false;
      if (typeFilter === 'expense') return a.entityType === 'expense';
      if (typeFilter === 'contribution')
        return a.entityType === 'expense' && (a.action.includes('জমা') || a.action.includes('submitted') || a.action.includes('updated') || a.action.includes('আপডেট'));
      if (typeFilter === 'settlement') return a.entityType === 'settlement';
      if (typeFilter === 'itinerary') return a.entityType === 'itinerary';
      if (typeFilter === 'group') return ['trip', 'note', 'checklist', 'gallery', 'member'].includes(a.entityType);
      return true;
    });
  }, [memberFilter, state.activities, typeFilter]);

  const jumpTo = (type: ActivityItem['entityType']) => {
    if (type === 'expense') setActivePage('home');
    else if (type === 'settlement') setActivePage('settlement');
    else if (type === 'itinerary') setActivePage('itinerary');
    else if (type === 'note') setActivePage('notes');
    else if (type === 'checklist') setActivePage('checklist');
    else if (type === 'gallery') setActivePage('gallery');
  };

  return (
    <div className="space-y-5">
      <div className="glass-card rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#18211E] flex items-center gap-2">
            <Activity className="h-5 w-5 text-cyan-300" />
            লাইভ কার্যক্রম
          </h2>
          <p className="text-xs text-slate-400">
            আবিদ, ফারদিন, নেহা ও মিম্মার সব খরচ, জমা ও আপডেট
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="h-3.5 w-3.5 text-slate-500" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="rounded-lg bg-[#0D1526] border border-white/12 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">সব কার্যক্রম</option>
            <option value="expense">খরচ</option>
            <option value="contribution">জমা (Contributions)</option>
            <option value="settlement">নিষ্পত্তি</option>
            <option value="itinerary">ভ্রমণসূচি</option>
            <option value="group">দলের আপডেট</option>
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

      <div className="space-y-2.5">
        {items.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center text-xs text-slate-400">
            এখনো কোনো কার্যক্রম নেই।
          </div>
        ) : (
          items.map((act) => {
            const member = getMember(act.memberId);
            const tone =
              act.entityType === 'expense'
                ? 'cyan'
                : act.entityType === 'settlement'
                ? 'emerald'
                : act.entityType === 'itinerary'
                ? 'violet'
                : 'slate';
            return (
              <button
                key={act.id}
                onClick={() => jumpTo(act.entityType)}
                className="w-full glass-card glass-card-hover rounded-2xl p-4 flex items-start gap-3.5 text-left cursor-pointer"
              >
                <Avatar member={member} size="md" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display text-sm font-bold text-[#18211E]">{bnMemberName(member.id, member.name)}</span>
                    <span className="text-sm text-slate-200">{act.action}</span>
                    <Badge tone={tone}>{ENTITY_LABEL[act.entityType] ?? act.entityType}</Badge>
                  </div>
                  <p className="text-xs text-slate-400">{act.detail}</p>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  {act.amountPoisha != null && act.amountPoisha > 0 && (
                    <p className="tabular-nums-bdt text-sm font-bold text-cyan-300">
                      {formatBDT(act.amountPoisha)}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500">{formatRelativeTime(act.timestamp)}</p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

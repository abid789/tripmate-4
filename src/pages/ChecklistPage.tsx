import React, { useState } from 'react';
import { CheckCircle2, CheckSquare, Circle, Plus, Trash2 } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { ChecklistItem, MemberId } from '../types/tripmate';
import { createId } from '../lib/format';
import { bnMemberName } from '../lib/i18nBn';
import { Badge } from '../components/ui/Badge';

const CATEGORIES: ChecklistItem['category'][] = ['Documents', 'Clothing', 'Tech', 'Health', 'Beach', 'Group Gear'];
const CAT_BN: Record<ChecklistItem['category'], string> = {
  Documents: 'কাগজপত্র',
  Clothing: 'পোশাক',
  Tech: 'গ্যাজেট',
  Health: 'ওষুধ',
  Beach: 'বিচ',
  'Group Gear': 'দলের জিনিস'
};

export function ChecklistPage() {
  const { state, activeMemberId, upsertChecklistItem, deleteChecklistItem } = useTrip();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ChecklistItem['category']>('Group Gear');
  const [assignedTo, setAssignedTo] = useState<MemberId | 'all'>('all');

  const doneCount = state.checklist.filter((i) => i.completed).length;
  const totalCount = state.checklist.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await upsertChecklistItem({
      id: createId('chk'),
      tripId: state.trip.id,
      title: title.trim(),
      category,
      assignedTo,
      completed: false,
      updatedBy: activeMemberId,
      updatedAt: new Date().toISOString()
    });
    setTitle('');
  };

  return (
    <div className="space-y-5">
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-[#18211E] flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-cyan-300" />
            শেয়ার্ড প্যাকিং তালিকা
          </h2>
          <p className="text-xs text-slate-400">
            আবিদ, ফারদিন, নেহা ও মিম্মার মধ্যে জিনিসপত্র ভাগ করে নিন
          </p>
        </div>
        <div className="flex items-center gap-4 min-w-[200px]">
          <div className="flex-1">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">{doneCount}/{totalCount} নেওয়া হয়েছে</span>
              <span className="font-mono text-cyan-300 font-bold">{pct}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleAdd} className="glass-card rounded-3xl p-4 grid sm:grid-cols-12 gap-2.5">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="কী নিতে হবে লিখুন (যেমন: পাওয়ার ব্যাংক, স্যান্ডেল)..."
          className="sm:col-span-6 rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E]"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ChecklistItem['category'])}
          className="sm:col-span-2 rounded-xl bg-[#0D1526] border border-white/12 px-2.5 py-2.5 text-xs text-[#18211E]"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CAT_BN[c]}</option>
          ))}
        </select>
        <select
          value={assignedTo}
          onChange={(e) => setAssignedTo(e.target.value as MemberId | 'all')}
          className="sm:col-span-2 rounded-xl bg-[#0D1526] border border-white/12 px-2.5 py-2.5 text-xs text-[#18211E]"
        >
          <option value="all">সবার জন্য</option>
          {state.members.map((m) => (
            <option key={m.id} value={m.id}>{bnMemberName(m.id, m.name)}</option>
          ))}
        </select>
        <button
          type="submit"
          className="sm:col-span-2 gradient-accent-btn inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> যোগ করুন
        </button>
      </form>

      <div className="space-y-2.5">
        {state.checklist.map((item) => (
          <div
            key={item.id}
            className={`glass-card rounded-2xl p-3.5 flex items-center gap-3 transition ${
              item.completed ? 'opacity-65' : ''
            }`}
          >
            <button
              onClick={() => upsertChecklistItem({ ...item, completed: !item.completed })}
              className="shrink-0 cursor-pointer"
              aria-label={item.title}
            >
              {item.completed ? (
                <CheckCircle2 className="h-5.5 w-5.5 text-emerald-400" />
              ) : (
                <Circle className="h-5.5 w-5.5 text-slate-500 hover:text-cyan-300" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-medium ${item.completed ? 'line-through text-slate-400' : 'text-[#18211E]'}`}>
                {item.title}
              </p>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <Badge tone="slate">{CAT_BN[item.category] ?? item.category}</Badge>
                <Badge tone={item.assignedTo === 'all' ? 'cyan' : 'violet'}>
                  {item.assignedTo === 'all' ? 'সবার জন্য' : bnMemberName(item.assignedTo)}
                </Badge>
              </div>
            </div>
            <button
              onClick={() => deleteChecklistItem(item.id)}
              className="rounded-lg p-2 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

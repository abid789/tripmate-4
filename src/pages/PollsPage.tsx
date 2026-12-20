import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Lock, Plus, Trash2, Vote, X } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { GroupPoll } from '../types/tripmate';
import { createId, formatRelativeTime } from '../lib/format';
import { bnExpenseTitle, bnMemberName } from '../lib/i18nBn';
import { Badge } from '../components/ui/Badge';

const POLL_CATS: Array<{ id: GroupPoll['category']; label: string }> = [
  { id: 'food', label: 'খাবার' },
  { id: 'sightseeing', label: 'ঘোরাঘুরি' },
  { id: 'activity', label: 'কার্যক্রম' },
  { id: 'expense_approval', label: 'অতিরিক্ত খরচ অনুমোদন' },
  { id: 'general', label: 'সাধারণ' }
];

export function PollsPage() {
  const { state, journeyExpenses, activeMemberId, upsertPoll, castPollVote, deletePoll, openExpenseDetail } = useTrip();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GroupPoll['category']>('food');
  const [deadline, setDeadline] = useState('');
  const [linkedExpenseId, setLinkedExpenseId] = useState('');
  const [optionsText, setOptionsText] = useState(['হ্যাঁ', 'না']);

  const polls = state.polls ?? [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const validOpts = optionsText.map((t) => t.trim()).filter(Boolean);
    if (!title.trim() || validOpts.length < 2) return;
    const now = new Date().toISOString();
    await upsertPoll({
      id: createId('poll'),
      tripId: state.trip.id,
      title: title.trim(),
      category,
      options: validOpts.map((label, i) => ({ id: `opt-${i}-${Date.now()}`, label })),
      votes: {},
      deadline: deadline || undefined,
      linkedExpenseId: linkedExpenseId || undefined,
      approvalStatus: category === 'expense_approval' ? 'open' : undefined,
      createdBy: activeMemberId,
      createdAt: now,
      updatedAt: now
    });
    setTitle('');
    setOptionsText(['', '']);
    setDeadline('');
    setLinkedExpenseId('');
    setCreating(false);
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#18211E] flex items-center gap-2">
            <Vote className="h-5 w-5 text-cyan-300" />
            দলের ভোট ও সিদ্ধান্ত (পোল)
          </h2>
          <p className="text-xs text-slate-400">
            প্রতি সদস্য ১টি করে ভোট দিতে পারবেন। খরচ অনুমোদন পোল ও প্রকৃত পেমেন্ট আলাদা রাখা হয়।
          </p>
        </div>
        <button
          onClick={() => setCreating((v) => !v)}
          className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          {creating ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {creating ? 'বন্ধ করুন' : 'নতুন পোল'}
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="glass-card rounded-3xl p-5 space-y-3 border border-cyan-400/25">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="প্রশ্ন লিখুন (যেমন: দুপুরে কোথায় খাব?)"
            className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E]"
          />
          <div className="grid sm:grid-cols-3 gap-2.5">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GroupPoll['category'])}
              className="rounded-xl bg-[#0D1526] border border-white/12 px-3 py-2 text-xs text-[#18211E]"
            >
              {POLL_CATS.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-xs text-[#18211E]"
            />
            {category === 'expense_approval' && (
              <select
                value={linkedExpenseId}
                onChange={(e) => setLinkedExpenseId(e.target.value)}
                className="rounded-xl bg-[#0D1526] border border-white/12 px-3 py-2 text-xs text-[#18211E]"
              >
                <option value="">সম্পর্কিত খরচ (ঐচ্ছিক)</option>
                {journeyExpenses.map((exp, idx) => (
                  <option key={exp.id} value={exp.id}>
                    #{idx + 1} {bnExpenseTitle(exp.id, exp.title)}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="space-y-2">
            {optionsText.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  value={opt}
                  onChange={(e) =>
                    setOptionsText((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  placeholder={`অপশন ${idx + 1}`}
                  className="flex-1 rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-xs text-[#18211E]"
                />
                {optionsText.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setOptionsText((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-slate-500 hover:text-rose-300 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            {optionsText.length < 6 && (
              <button
                type="button"
                onClick={() => setOptionsText((prev) => [...prev, ''])}
                className="text-xs text-cyan-300 font-semibold cursor-pointer"
              >
                + আরেকটি অপশন যোগ করুন
              </button>
            )}
          </div>
          <div className="flex justify-end">
            <button type="submit" className="gradient-accent-btn rounded-xl px-5 py-2 text-xs font-bold text-white cursor-pointer">
              পোল প্রকাশ করুন
            </button>
          </div>
        </form>
      )}

      {polls.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center text-xs text-slate-400">
          এখনো কোনো ভোট বা পোল তৈরি হয়নি। উপরের “নতুন পোল” বাটন চেপে শুরু করুন।
        </div>
      ) : (
        <div className="space-y-4">
          {polls.map((poll) => {
            const totalVotes = Object.keys(poll.votes ?? {}).length;
            const myChoice = poll.votes?.[activeMemberId];
            const canManage = poll.createdBy === activeMemberId || activeMemberId === 'abid';

            return (
              <div key={poll.id} className="glass-card rounded-3xl p-5 space-y-3.5 border border-white/12">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone="violet">
                        {POLL_CATS.find((c) => c.id === poll.category)?.label ?? 'সাধারণ'}
                      </Badge>
                      <Badge tone={poll.closed ? 'slate' : 'emerald'}>
                        {poll.closed ? <><Lock className="h-3 w-3" /> বন্ধ</> : `${totalVotes}/4 ভোট`}
                      </Badge>
                      {poll.approvalStatus && poll.approvalStatus !== 'open' && (
                        <Badge tone={poll.approvalStatus === 'approved' ? 'emerald' : 'rose'}>
                          {poll.approvalStatus === 'approved' ? 'অনুমোদিত' : 'প্রত্যাখ্যাত'}
                        </Badge>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-display text-base sm:text-lg font-bold text-[#18211E]">
                      {poll.title}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      তৈরি করেছেন: {bnMemberName(poll.createdBy)} · {formatRelativeTime(poll.createdAt)}
                      {poll.deadline ? ` · শেষ সময়: ${poll.deadline}` : ''}
                    </p>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => upsertPoll({ ...poll, closed: !poll.closed })}
                        className="rounded-lg border border-white/12 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10 cursor-pointer"
                      >
                        {poll.closed ? 'খুলুন' : 'বন্ধ'}
                      </button>
                      <button
                        onClick={() => deletePoll(poll.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Options */}
                <div className="space-y-2">
                  {poll.options.map((opt) => {
                    const voters = Object.entries(poll.votes ?? {})
                      .filter(([, chosen]) => chosen === opt.id)
                      .map(([memberId]) => memberId);
                    const pct = totalVotes > 0 ? Math.round((voters.length / totalVotes) * 100) : 0;
                    const isMine = myChoice === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={poll.closed}
                        onClick={() => castPollVote(poll.id, opt.id)}
                        className={`relative w-full overflow-hidden rounded-2xl border p-3 text-left transition cursor-pointer disabled:cursor-default ${
                          isMine
                            ? 'border-cyan-400/55 bg-cyan-500/12'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                        }`}
                      >
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.35 }}
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-cyan-500/25 to-violet-500/20"
                        />
                        <div className="relative flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <span className="font-semibold text-[#18211E] flex items-center gap-1.5">
                            {isMine && <CheckCircle2 className="h-4 w-4 text-cyan-300" />}
                            {opt.label}
                          </span>
                          <span className="font-mono text-xs text-cyan-200 font-bold">
                            {voters.length} ভোট ({pct}%)
                          </span>
                        </div>
                        {voters.length > 0 && (
                          <p className="relative mt-1 text-[10px] text-slate-300">
                            {voters.map((v) => bnMemberName(v)).join(', ')}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Optional explicit expense approval controls (never silent!) */}
                {poll.category === 'expense_approval' && (
                  <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    {poll.linkedExpenseId ? (
                      <button
                        onClick={() => openExpenseDetail(poll.linkedExpenseId!)}
                        className="text-cyan-300 hover:underline font-semibold cursor-pointer"
                      >
                        সম্পর্কিত খরচ দেখুন →
                      </button>
                    ) : (
                      <span className="text-slate-400">অনুমোদন ও প্রকৃত পেমেন্ট আলাদা থাকে।</span>
                    )}
                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => upsertPoll({ ...poll, approvalStatus: 'approved', closed: true })}
                          className="rounded-lg bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-1 text-emerald-200 font-semibold cursor-pointer"
                        >
                          অনুমোদিত চিহ্নিত
                        </button>
                        <button
                          onClick={() => upsertPoll({ ...poll, approvalStatus: 'rejected', closed: true })}
                          className="rounded-lg bg-rose-500/20 border border-rose-400/30 px-2.5 py-1 text-rose-200 font-semibold cursor-pointer"
                        >
                          প্রত্যাখ্যাত
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

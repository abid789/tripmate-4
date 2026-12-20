import React, { useState } from 'react';
import { Pin, Plus, StickyNote, Trash2, X } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { SharedNote } from '../types/tripmate';
import { createId, formatRelativeTime } from '../lib/format';
import { bnMemberName } from '../lib/i18nBn';
import { Badge } from '../components/ui/Badge';

const CATEGORIES: SharedNote['category'][] = ['General', 'Tickets', 'Stay', 'Food', 'Contacts', 'Safety'];
const CAT_BN: Record<SharedNote['category'], string> = {
  General: 'সাধারণ',
  Tickets: 'টিকিট',
  Stay: 'থাকা',
  Food: 'খাবার',
  Contacts: 'যোগাযোগ',
  Safety: 'নিরাপত্তা'
};

export function NotesPage() {
  const { state, activeMemberId, upsertNote, deleteNote } = useTrip();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<SharedNote['category']>('General');
  const [pinned, setPinned] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    await upsertNote({
      id: createId('note'),
      tripId: state.trip.id,
      title: title.trim(),
      content: content.trim(),
      category,
      pinned,
      createdBy: activeMemberId,
      updatedAt: new Date().toISOString()
    });
    setTitle('');
    setContent('');
    setPinned(false);
    setCreating(false);
  };

  const sorted = [...state.notes].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)
  );

  return (
    <div className="space-y-5">
      <div className="glass-card rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#18211E] flex items-center gap-2">
            <StickyNote className="h-5 w-5 text-cyan-300" />
            শেয়ার্ড ট্যুর নোট
          </h2>
          <p className="text-xs text-slate-400">বাস কাউন্টার, হোটেল তথ্য, ফোন নম্বর ও দরকারি নোট</p>
        </div>
        <button
          onClick={() => setCreating((v) => !v)}
          className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          {creating ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {creating ? 'বন্ধ' : 'নতুন নোট'}
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSave} className="glass-card rounded-3xl p-5 space-y-3 border border-cyan-400/25">
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="নোটের শিরোনাম..."
              className="sm:col-span-2 rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SharedNote['category'])}
              className="rounded-xl bg-[#0D1526] border border-white/12 px-3 py-2.5 text-sm text-[#18211E]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{CAT_BN[c]}</option>
              ))}
            </select>
          </div>
          <textarea
            required
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="৪ বন্ধুর জন্য দরকারি তথ্য লিখুন..."
            className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3.5 py-2.5 text-sm text-[#18211E]"
          />
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="accent-cyan-400 rounded"
              />
              উপরে পিন করে রাখুন
            </label>
            <button type="submit" className="gradient-accent-btn rounded-xl px-5 py-2 text-xs font-bold text-white cursor-pointer">
              সেভ করুন
            </button>
          </div>
        </form>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {sorted.map((note) => (
          <div
            key={note.id}
            className={`glass-card rounded-3xl p-5 flex flex-col justify-between gap-3 ${
              note.pinned ? 'border-cyan-400/35' : ''
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={note.pinned ? 'cyan' : 'slate'}>{CAT_BN[note.category] ?? note.category}</Badge>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => upsertNote({ ...note, pinned: !note.pinned })}
                    className={`p-1.5 rounded-lg hover:bg-white/10 cursor-pointer ${
                      note.pinned ? 'text-cyan-300' : 'text-slate-500'
                    }`}
                    title="পিন করুন"
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => deleteNote(note.id)}
                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-500 hover:text-rose-300 cursor-pointer"
                    title="মুছুন"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <h3 className="font-display text-base font-bold text-[#18211E]">{note.title}</h3>
              <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">{note.content}</p>
            </div>
            <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between text-[11px] text-slate-500">
              <span>লিখেছেন: {bnMemberName(note.createdBy)}</span>
              <span>{formatRelativeTime(note.updatedAt)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

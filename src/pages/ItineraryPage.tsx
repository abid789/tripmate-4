import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BedDouble,
  Bus,
  Car,
  Clock,
  Coffee,
  Compass,
  Edit3,
  Info,
  LogOut,
  MapPin,
  Mountain,
  Plus,
  Save,
  Sun,
  Utensils,
  Waves,
  X
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { ItineraryEvent, ItineraryIconType } from '../types/tripmate';
import { Badge } from '../components/ui/Badge';
import { formatBDT, formatShortTourDate, ordinalDay, resolveAssetUrl } from '../lib/format';

const DAY_META: Record<number, { title: string; route: string; image: string; accent: string }> = {
  1: {
    title: 'ঢাকা থেকে মেরিনজা ভ্যালি',
    route: 'হানিফ নাইট বাসে যাত্রা',
    image: '/images/merinja-valley.jpg',
    accent: 'from-cyan-500/20 to-blue-600/20'
  },
  2: {
    title: 'মেরিনজা ভ্যালি',
    route: 'মেঘের রাজ্যে আগমন ও রিসোর্টে রাত্রিযাপন',
    image: '/images/merinja-valley.jpg',
    accent: 'from-emerald-500/20 to-teal-600/20'
  },
  3: {
    title: 'মেরিনজা → বিচ ভ্যালি রিসোর্ট',
    route: 'থাকা ও খাবারসহ সম্পূর্ণ প্যাকেজ',
    image: '/images/beach-valley-resort.jpg',
    accent: 'from-cyan-500/20 to-sky-600/20'
  },
  4: {
    title: 'বিচ ভ্যালি → কক্সবাজার শহর',
    route: 'হোটেল রিগ্যাল পার্ক ও শহর ভ্রমণ',
    image: '/images/hotel-regal-palace.jpg',
    accent: 'from-violet-500/20 to-purple-600/20'
  },
  5: {
    title: 'মেরিন ড্রাইভ, ইনানী, পাটুয়ারটেক ও ফেরা',
    route: 'বুফে নাস্তা · ১২টা চেকআউট · স্লিপার বাস',
    image: '/images/patuartek-beach.jpg',
    accent: 'from-amber-500/20 to-orange-600/20'
  }
};

function EventIcon({ type }: { type: ItineraryIconType }) {
  switch (type) {
    case 'bus-night':
    case 'bus-return':
      return <Bus className="h-4.5 w-4.5 text-cyan-300" />;
    case 'mountain':
      return <Mountain className="h-4.5 w-4.5 text-emerald-300" />;
    case 'resort':
    case 'hotel':
      return <BedDouble className="h-4.5 w-4.5 text-violet-300" />;
    case 'beach-resort':
      return <Sun className="h-4.5 w-4.5 text-cyan-300" />;
    case 'auto':
      return <Car className="h-4.5 w-4.5 text-violet-300" />;
    case 'meal':
      return <Utensils className="h-4.5 w-4.5 text-amber-300" />;
    case 'breakfast':
      return <Coffee className="h-4.5 w-4.5 text-emerald-300" />;
    case 'checkout':
      return <LogOut className="h-4.5 w-4.5 text-rose-300" />;
    case 'explore':
      return <Compass className="h-4.5 w-4.5 text-blue-300" />;
    case 'beach':
      return <Waves className="h-4.5 w-4.5 text-sky-300" />;
    default:
      return <MapPin className="h-4.5 w-4.5 text-cyan-300" />;
  }
}

export function ItineraryPage() {
  const { state, summary, upsertItineraryEvent, openEditExpenseModal } = useTrip();
  const [activeDay, setActiveDay] = useState<number | 'all'>('all');
  const [editing, setEditing] = useState<ItineraryEvent | null>(null);

  const daysToShow = activeDay === 'all' ? [1, 2, 3, 4, 5] : [activeDay];

  // Live "Current Journey Step" indicator (Feature 8)
  const todayDayOfMonth = new Date().getDate();
  const currentTourDay =
    todayDayOfMonth >= 21 && todayDayOfMonth <= 25 ? todayDayOfMonth - 20 : 1;

  const groupedEvents = useMemo(() => {
    const map: Record<number, ItineraryEvent[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (const evt of state.itinerary) {
      if (!map[evt.dayNumber]) map[evt.dayNumber] = [];
      map[evt.dayNumber].push(evt);
    }
    Object.values(map).forEach((list) =>
      list.sort((a, b) => a.startTime.localeCompare(b.startTime))
    );
    return map;
  }, [state.itinerary]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await upsertItineraryEvent(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      {/* Day Filter Tabs */}
      <div className="glass-card rounded-3xl p-2.5 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setActiveDay('all')}
          className={`shrink-0 rounded-2xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
            activeDay === 'all'
              ? 'gradient-accent-btn text-white'
              : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
          }`}
        >
          সব ৫ দিন (২১শে–২৫শে)
        </button>
        {[1, 2, 3, 4, 5].map((day) => {
          const dayOfMonth = 20 + day;
          const active = activeDay === day;
          return (
            <button
              key={day}
              onClick={() => setActiveDay(day)}
              className={`shrink-0 rounded-2xl px-3 py-2 text-left transition cursor-pointer ${
                active
                  ? 'bg-cyan-500/25 border border-cyan-400/40 text-[#18211E]'
                  : 'bg-white/[0.04] border border-transparent text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              <span className="text-xs font-bold">দিন {day}</span>
              <span className="ml-1.5 text-[11px] text-cyan-300">{ordinalDay(dayOfMonth)}</span>
            </button>
          );
        })}
      </div>

      {/* Day Sections */}
      <div className="space-y-7">
        {daysToShow.map((day) => {
          const meta = DAY_META[day];
          const events = groupedEvents[day] ?? [];
          const plannedTotal = summary.byDay[day]?.plannedPoisha ?? 0;
          const actualTotal = summary.byDay[day]?.actualPoisha ?? 0;

          return (
            <section key={day} className="space-y-4">
              {/* Day Hero Header */}
              <div className="relative overflow-hidden rounded-3xl border border-white/12 shadow-xl">
                <img
                  src={resolveAssetUrl(meta.image)}
                  alt={meta.title}
                  className="absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div className={`absolute inset-0 bg-gradient-to-r ${meta.accent} from-[#070C17]/95 via-[#091224]/85 to-[#0D1526]/70`} />
                <div className="relative p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone="cyan">দিন {day}</Badge>
                      {day === currentTourDay && (
                        <Badge tone="emerald">বর্তমান যাত্রার ধাপ</Badge>
                      )}
                      <span className="text-xs font-medium text-slate-200">
                        {formatShortTourDate(state.trip.tourYear, state.trip.tourMonth, day)}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold text-[#18211E]">
                      {meta.title}
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5">{meta.route}</p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="rounded-2xl bg-white border border-white/12 px-3.5 py-2 backdrop-blur-md">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Planned</p>
                      <p className="tabular-nums-bdt text-sm font-bold text-[#18211E]">
                        {formatBDT(plannedTotal)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white border border-white/12 px-3.5 py-2 backdrop-blur-md">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Actual</p>
                      <p className="tabular-nums-bdt text-sm font-bold text-emerald-300">
                        {formatBDT(actualTotal)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Animated Vertical Timeline */}
              <div className="relative pl-7 sm:pl-9 space-y-3.5">
                <div className="absolute left-3 sm:left-4 top-2 bottom-2 w-0.5 bg-gradient-to-b from-cyan-400/70 via-violet-500/50 to-slate-700/30 rounded-full" />

                {events.map((evt, index) => {
                  const linkedExp = evt.linkedExpenseId
                    ? state.expenses.find((e) => e.id === evt.linkedExpenseId)
                    : undefined;

                  return (
                    <motion.div
                      key={evt.id}
                      initial={{ opacity: 0, x: -8 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.2) }}
                      className="relative"
                    >
                      {/* Timeline node dot */}
                      <div className="absolute -left-7 sm:-left-9 top-4 h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-[#0D1526] border-2 border-cyan-400/60 flex items-center justify-center shadow-lg shadow-cyan-500/20">
                        <EventIcon type={evt.icon} />
                      </div>

                      <div className="glass-card glass-card-hover rounded-2xl p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-200">
                                <Clock className="h-3 w-3" />
                                {evt.startTime}
                                {evt.endTime ? ` – ${evt.endTime}` : ''}
                              </span>
                              {evt.includedZeroCost && (
                                <Badge tone="emerald">Included · ৳0 Extra</Badge>
                              )}
                              {evt.transportMode === 'bus' && <Badge tone="cyan">Bus</Badge>}
                              {evt.transportMode === 'auto' && <Badge tone="violet">Auto</Badge>}
                            </div>

                            <h3 className="mt-1.5 font-display text-sm sm:text-base font-bold text-[#18211E]">
                              {evt.title}
                            </h3>
                            <p className="text-xs text-cyan-200/90 font-medium">{evt.subtitle}</p>
                          </div>

                          <button
                            onClick={() => setEditing(evt)}
                            className="rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] p-2 text-slate-300 cursor-pointer shrink-0"
                            title="Edit itinerary event"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">{evt.description}</p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-slate-500" />
                            {evt.location}
                          </span>
                          {evt.accommodation && (
                            <span className="inline-flex items-center gap-1 text-violet-300">
                              <BedDouble className="h-3 w-3" />
                              {evt.accommodation}
                            </span>
                          )}
                          {evt.mealInfo && (
                            <span className="inline-flex items-center gap-1 text-amber-300">
                              <Utensils className="h-3 w-3" />
                              {evt.mealInfo}
                            </span>
                          )}
                        </div>

                        {evt.importantNote && (
                          <div className="flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-300" />
                            <span>{evt.importantNote}</span>
                          </div>
                        )}

                        {linkedExp && (
                          <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2">
                            <div className="text-[11px] text-slate-400">
                              Linked expense:{' '}
                              <Badge tone={linkedExp.status === 'confirmed' ? 'emerald' : 'amber'}>
                                {linkedExp.status === 'confirmed' ? 'Actual Paid' : 'Planned'}
                              </Badge>
                            </div>
                            <button
                              onClick={() => openEditExpenseModal(linkedExp)}
                              className="tabular-nums-bdt text-xs font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                            >
                              {formatBDT(linkedExp.groupTotalPoisha)} · Edit →
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}

                <button
                  onClick={() =>
                    setEditing({
                      id: `evt-d${day}-${Date.now()}`,
                      tripId: state.trip.id,
                      dayNumber: day,
                      dayOfMonth: 20 + day,
                      title: '',
                      subtitle: '',
                      startTime: '10:00',
                      location: '',
                      description: '',
                      icon: 'pin',
                      updatedAt: new Date().toISOString()
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-white/20 hover:border-cyan-400/40 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-cyan-200 cursor-pointer transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Event to Day {day}
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Edit Itinerary Event Modal */}
      <AnimatePresence>
        {editing && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditing(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.form
              onSubmit={handleSaveEdit}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              className="relative w-full sm:max-w-lg glass-card rounded-t-3xl sm:rounded-3xl border border-white/15 p-5 space-y-3.5 safe-pb"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#18211E]">Edit Itinerary Event</h3>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">Title</label>
                  <input
                    required
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-sm text-[#18211E]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Start Time</label>
                  <input
                    value={editing.startTime}
                    onChange={(e) => setEditing({ ...editing, startTime: e.target.value })}
                    className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 font-mono text-sm text-[#18211E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Subtitle</label>
                <input
                  value={editing.subtitle}
                  onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                  className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-sm text-[#18211E]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Location</label>
                <input
                  value={editing.location}
                  onChange={(e) => setEditing({ ...editing, location: e.target.value })}
                  className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-sm text-[#18211E]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-sm text-[#18211E]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-white/12 px-4 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Event
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

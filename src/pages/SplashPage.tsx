import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, ShieldCheck, Smartphone, Sparkles, Users, Wallet, WifiOff } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import { Avatar } from '../components/ui/Avatar';
import { InstallAppBanner } from '../components/InstallAppBanner';
import { formatBDT, MONTH_NAMES } from '../lib/format';

export function SplashPage() {
  const { state, summary, enterApp, setActiveMemberId, syncMode } = useTrip();
  const monthLabel = MONTH_NAMES[(state.trip.tourMonth - 1 + 12) % 12];

  return (
    <div className="min-h-screen app-ambient-bg text-slate-100 relative overflow-hidden">
      {/* Subtle hero backdrop using Merinja Valley */}
      <div className="absolute inset-x-0 top-0 h-[56vh] overflow-hidden pointer-events-none">
        <img
          src={`${import.meta.env.BASE_URL}images/merinja-valley.jpg`}
          alt="Merinja Valley above the clouds"
          className="h-full w-full object-cover opacity-28 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070C17]/50 via-[#070C17]/75 to-[#070C17]" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-5 py-8 sm:py-12 min-h-screen flex flex-col justify-between">
        {/* Top brand bar */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-cyan-500/30">
              <Compass className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="font-display text-xl font-extrabold tracking-tight text-white">
                TRIPMATE <span className="text-cyan-400">4</span>
              </span>
              <p className="text-[11px] text-slate-300/80 leading-none">
                Private Group Travel &amp; Finance PWA
              </p>
            </div>
          </div>

          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-200 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5" />
            {syncMode === 'cloud' ? 'Cloud Live Sync Active' : 'Local Multi-Tab Ready'}
          </span>
        </header>

        {/* Install App Banner right on arrival */}
        <InstallAppBanner className="mt-4" />

        {/* Main Hero */}
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center py-6 sm:py-10">
          <div className="lg:col-span-7 space-y-5">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-cyan-200 backdrop-blur-md"
            >
              <span>21st–25th {monthLabel} {state.trip.tourYear}</span>
              <span className="text-slate-500">•</span>
              <span>Dhaka → Merinja → Cox’s Bazar</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="font-display text-3xl sm:text-5xl lg:text-5xl font-extrabold tracking-tight leading-[1.08] text-white"
            >
              তুমি কে?{' '}
              <span className="text-gradient">Who are you?</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.14 }}
              className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed"
            >
              নিজের নাম সিলেক্ট করে ট্রিপ রুমে ঢোকো! একবার সিলেক্ট করলে এই ফোনে সেভ থাকবে (যেকোনো সময় Settings থেকে পরিবর্তন করা যাবে)।
            </motion.p>

            {/* Primary 4-Member Identity Picker */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18 }}
              className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl"
            >
              {state.members.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setActiveMemberId(m.id);
                    enterApp('home');
                  }}
                  className="glass-card glass-card-hover group flex flex-col items-center gap-2.5 rounded-3xl border border-white/15 hover:border-cyan-400/60 p-4 cursor-pointer active:scale-[0.97] transition"
                >
                  <Avatar member={m} size="lg" showOnline />
                  <div className="text-center">
                    <p className="font-display text-base font-extrabold text-white group-hover:text-cyan-200 transition">
                      {m.name}
                    </p>
                    <p className="text-[10px] text-slate-400">{m.tagline}</p>
                  </div>
                </button>
              ))}
            </motion.div>

            {/* Planned KPIs */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.22 }}
              className="grid grid-cols-3 gap-3 max-w-lg pt-1"
            >
              <div className="glass-card rounded-2xl p-3.5">
                <p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Planned Total</p>
                <p className="mt-1 tabular-nums-bdt text-lg sm:text-xl font-bold text-white">
                  {formatBDT(summary.totalPlannedPoisha)}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-3.5">
                <p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Per Person</p>
                <p className="mt-1 tabular-nums-bdt text-lg sm:text-xl font-bold text-cyan-300">
                  {formatBDT(summary.plannedPerPersonPoisha)}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-3.5">
                <p className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Travelers</p>
                <p className="mt-1 font-display text-lg sm:text-xl font-bold text-violet-300">4 Equal</p>
              </div>
            </motion.div>

            {/* Secondary actions */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.26 }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <button
                onClick={() => enterApp('home')}
                className="gradient-accent-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-white shadow-xl cursor-pointer transition active:scale-[0.98]"
              >
                Open Trip Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => enterApp('join')}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.11] px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition cursor-pointer"
              >
                <Users className="h-4 w-4 text-cyan-300" />
                Cloud Sign In / Room
              </button>
            </motion.div>
          </div>

          {/* Right visual collage of all 4 uploaded destination photos */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.15 }}
            className="lg:col-span-5 grid grid-cols-2 gap-3"
          >
            {[
              { src: `${import.meta.env.BASE_URL}images/merinja-valley.jpg`, day: 'Day 2 · 22nd', title: 'Merinja Valley', sub: 'Resort ৳6,000' },
              { src: `${import.meta.env.BASE_URL}images/beach-valley-resort.jpg`, day: 'Day 3 · 23rd', title: 'Beach Valley Resort', sub: 'Stay+Food ৳6,800' },
              { src: `${import.meta.env.BASE_URL}images/hotel-regal-palace.jpg`, day: 'Day 4 · 24th', title: 'Hotel Regal Park', sub: 'Incl. Breakfast ৳5,500' },
              { src: `${import.meta.env.BASE_URL}images/patuartek-beach.jpg`, day: 'Day 5 · 25th', title: 'Marine Drive & Patuartek', sub: 'Auto ৳1,000 group' }
            ].map((card, idx) => (
              <div
                key={card.title}
                className={`group relative overflow-hidden rounded-3xl border border-white/12 shadow-2xl ${
                  idx % 2 === 1 ? 'mt-5' : ''
                }`}
              >
                <img
                  src={card.src}
                  alt={card.title}
                  className="h-44 sm:h-48 w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070C17]/95 via-[#070C17]/30 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3.5">
                  <span className="inline-block rounded-full bg-cyan-500/25 border border-cyan-400/30 px-2 py-0.5 text-[10px] font-semibold text-cyan-200 backdrop-blur-sm">
                    {card.day}
                  </span>
                  <p className="mt-1.5 font-display text-sm font-bold text-white leading-tight">{card.title}</p>
                  <p className="text-[11px] text-slate-300">{card.sub}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Footer feature highlights */}
        <footer className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10">
          {[
            { icon: Wallet, title: 'Integer Poisha Engine', desc: 'Exact ÷4 split, zero rounding drift' },
            { icon: ShieldCheck, title: 'Private Trip Security', desc: 'Firebase Auth + Firestore Rules' },
            { icon: WifiOff, title: 'Offline Queue Ready', desc: 'IndexedDB cache + auto-sync' },
            { icon: Smartphone, title: 'Installable PWA', desc: 'Works on Android & iPhone' }
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="flex items-start gap-2.5">
                <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2 shrink-0">
                  <Icon className="h-4 w-4 text-cyan-300" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">{f.title}</p>
                  <p className="text-[11px] text-slate-400">{f.desc}</p>
                </div>
              </div>
            );
          })}
        </footer>
      </div>
    </div>
  );
}

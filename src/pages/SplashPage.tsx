import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Cloud, Users, WifiOff } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import { Avatar } from '../components/ui/Avatar';
import { BrandMark } from '../components/BrandMark';
import { InstallAppBanner } from '../components/InstallAppBanner';
import { formatBDT, MONTH_NAMES } from '../lib/format';
import { bnMemberName, bnMemberTagline } from '../lib/i18nBn';

export function SplashPage() {
  const { state, summary, enterApp, setActiveMemberId, syncMode } = useTrip();
  const monthLabel = MONTH_NAMES[(state.trip.tourMonth - 1 + 12) % 12];

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#18211E]">
      <div className="max-w-5xl mx-auto px-5 py-7 sm:py-10 min-h-screen flex flex-col justify-between gap-8">
        {/* Clean Minimal Header */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandMark size="md" />
            <div>
              <span className="font-display text-base font-bold tracking-tight text-[#18211E]">
                TRIPMATE <span className="text-[#143D32]">4</span>
              </span>
              <p className="text-[11px] text-[#76827D] leading-none mt-0.5">
                গ্রুপ ভ্রমণ ও হিসাব ব্যবস্থাপনা
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5DDD0] bg-[#EAF3EE] px-2.5 py-1 text-[11px] font-medium text-[#2D6A4F]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2D6A4F]" />
            {syncMode === 'cloud' ? 'লাইভ সিঙ্ক' : 'প্রস্তুত'}
          </span>
        </header>

        <InstallAppBanner />

        {/* Main Editorial Split */}
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center py-2">
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2.5">
              <p className="text-[12px] font-medium text-[#143D32]">
                ২১শে–২৫শে {monthLabel} {state.trip.tourYear} · ঢাকা → মেরিনজা → কক্সবাজার
              </p>
              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="font-display text-[28px] sm:text-[38px] font-bold tracking-tight leading-[1.16] text-[#18211E]"
              >
                আপনার ভ্রমণ, একসাথে।
              </motion.h1>
              <p className="text-[14px] sm:text-[15px] text-[#53605B] leading-relaxed max-w-md">
                শুরু করতে নিজের প্রোফাইল নির্বাচন করুন। একবার বেছে নিলে এই ডিভাইসে সংরক্ষিত থাকবে এবং যেকোনো সময় পরিবর্তন করা যাবে।
              </p>
            </div>

            {/* 4-Member Identity Grid */}
            <div className="grid grid-cols-2 gap-2.5 max-w-md">
              {state.members.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setActiveMemberId(m.id);
                    enterApp('home');
                  }}
                  className="bg-white border border-[#E4E2DA] hover:border-[#143D32] hover:bg-[#F2F6F4] rounded-xl p-3.5 flex items-center gap-3 text-left transition cursor-pointer active:scale-[0.99]"
                >
                  <Avatar member={m} size="md" showOnline />
                  <div className="min-w-0">
                    <p className="font-display text-[14px] font-semibold text-[#18211E] truncate">
                      {bnMemberName(m.id, m.name)}
                    </p>
                    <p className="text-[11px] text-[#76827D] truncate">
                      {bnMemberTagline(m.id, m.tagline)}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {/* Quiet Trip Numbers */}
            <div className="flex items-center gap-6 pt-2 border-t border-[#E4E2DA] max-w-md text-[13px]">
              <div>
                <p className="text-[11px] text-[#76827D]">পরিকল্পিত বাজেট</p>
                <p className="tabular-nums-bdt text-[18px] font-semibold text-[#18211E] mt-0.5">
                  {formatBDT(summary.totalPlannedPoisha)}
                </p>
              </div>
              <div className="h-8 w-px bg-[#E4E2DA]" />
              <div>
                <p className="text-[11px] text-[#76827D]">জনপ্রতি (৪ জন)</p>
                <p className="tabular-nums-bdt text-[18px] font-semibold text-[#143D32] mt-0.5">
                  {formatBDT(summary.plannedPerPersonPoisha)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => enterApp('home')}
                className="tm-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-[14px] font-semibold cursor-pointer"
              >
                ড্যাশবোর্ডে যান
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => enterApp('join')}
                className="tm-btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-medium cursor-pointer"
              >
                <Users className="h-4 w-4 text-[#53605B]" />
                রুম ও সিঙ্ক
              </button>
            </div>
          </div>

          {/* Right Editorial Photography Grid */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-3">
            {[
              { src: `${import.meta.env.BASE_URL}images/merinja-valley.jpg`, day: 'দিন ২ · ২২শে', title: 'মেরিনজা ভ্যালি' },
              { src: `${import.meta.env.BASE_URL}images/beach-valley-resort.jpg`, day: 'দিন ৩ · ২৩শে', title: 'বিচ ভ্যালি রিসোর্ট' },
              { src: `${import.meta.env.BASE_URL}images/hotel-regal-palace.jpg`, day: 'দিন ৪ · ২৪শে', title: 'হোটেল রিগ্যাল পার্ক' },
              { src: `${import.meta.env.BASE_URL}images/patuartek-beach.jpg`, day: 'দিন ৫ · ২৫শে', title: 'মেরিন ড্রাইভ ও পাটুয়ারটেক' }
            ].map((card, idx) => (
              <div
                key={card.title}
                className={`overflow-hidden rounded-xl border border-[#E4E2DA] bg-white ${
                  idx % 2 === 1 ? 'mt-4' : ''
                }`}
              >
                <img
                  src={card.src}
                  alt={card.title}
                  className="h-36 sm:h-44 w-full object-cover"
                />
                <div className="px-3 py-2.5">
                  <p className="text-[10px] font-medium text-[#76827D]">{card.day}</p>
                  <p className="text-[13px] font-semibold text-[#18211E] truncate mt-0.5">{card.title}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Restrained Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[#E4E2DA] text-[12px] text-[#53605B]">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#2D6A4F]" />
            <span>নিখুঁত সমান ৪ ভাগ হিসাব</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Cloud className="h-3.5 w-3.5 text-[#2D6A4F]" />
            <span>রিয়েল-টাইম ক্লাউড সিঙ্ক</span>
          </div>
          <div className="flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 text-[#53605B]" />
            <span>অফলাইন সাপোর্ট</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

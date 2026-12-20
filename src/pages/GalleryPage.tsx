import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Image, Trash2, Upload, Video, X } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { GalleryPhoto } from '../types/tripmate';
import { createId, formatRelativeTime, resolveAssetUrl } from '../lib/format';
import { bnDayOrdinal, bnMemberName } from '../lib/i18nBn';
import { Badge } from '../components/ui/Badge';

const MAX_VIDEO_BYTES = 1.2 * 1024 * 1024; // Free-tier safety cap
const REACTION_EMOJIS = ['❤️', '😍', '🔥', '😂'];

function compressImageToDataUrl(file: File, maxWidth = 960, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function GalleryPage() {
  const {
    state,
    activeMemberId,
    upsertGalleryPhoto,
    deleteGalleryPhoto,
    toggleGalleryReaction,
    pushToast
  } = useTrip();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selected, setSelected] = useState<GalleryPhoto | null>(null);
  const [dayFilter, setDayFilter] = useState<number | 'all'>('all');
  const [captionDraft, setCaptionDraft] = useState('');
  const [dayDraft, setDayDraft] = useState(2);

  const photos = state.gallery.filter((p) => dayFilter === 'all' || p.dayNumber === dayFilter);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const isVideo = file.type.startsWith('video/');
      let dataUrl: string;

      if (isVideo) {
        if (file.size > MAX_VIDEO_BYTES) {
          pushToast({
            title: 'ভিডিওটি অনেক বড়',
            description: 'ফ্রি স্টোরেজের জন্য সর্বোচ্চ ১.২ MB ছোট ভিডিও দিন।',
            tone: 'warning'
          });
          return;
        }
        dataUrl = await new Promise<string>((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result));
          r.onerror = rej;
          r.readAsDataURL(file);
        });
      } else {
        dataUrl = await compressImageToDataUrl(file);
      }

      await upsertGalleryPhoto({
        id: createId('gal'),
        tripId: state.trip.id,
        title: file.name.replace(/\.[^.]+$/, '') || (isVideo ? 'ট্যুর ভিডিও' : 'ট্যুরের ছবি'),
        caption: captionDraft.trim() || 'ভ্রমণের স্মৃতি',
        dayNumber: dayDraft,
        location: `দিন ${dayDraft}`,
        url: dataUrl,
        mediaType: isVideo ? 'video' : 'image',
        reactions: {},
        uploadedBy: activeMemberId,
        createdAt: new Date().toISOString()
      });
      setCaptionDraft('');
    } catch {
      pushToast({ title: 'আপলোড হয়নি', description: 'ছোট ছবি বা ছোট ভিডিও বেছে নিন।', tone: 'error' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-card rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#18211E] flex items-center gap-2">
            <Image className="h-5 w-5 text-cyan-300" />
            ট্যুর ছবি ও ভিডিও গ্যালারি ({state.gallery.length})
          </h2>
          <p className="text-xs text-slate-400">
            শুধু ৪ সদস্যের জন্য প্রাইভেট · ছবি ও ছোট ভিডিও (≤১.২ MB) সবার ফোনে লাইভ আপডেট হবে।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            placeholder="ক্যাপশন লিখুন..."
            className="rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-xs text-[#18211E] w-40"
          />
          <select
            value={dayDraft}
            onChange={(e) => setDayDraft(Number(e.target.value))}
            className="rounded-xl bg-[#0D1526] border border-white/12 px-2.5 py-2 text-xs text-[#18211E]"
          >
            {[1, 2, 3, 4, 5].map((d) => (
              <option key={d} value={d}>দিন {d}</option>
            ))}
          </select>
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={handleUpload} />
          <button
            onClick={() => fileRef.current?.click()}
            className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            ছবি/ভিডিও যোগ
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setDayFilter('all')}
          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
            dayFilter === 'all' ? 'bg-cyan-500/25 border border-cyan-400/40 text-[#18211E]' : 'bg-white/[0.04] text-slate-400'
          }`}
        >
          সব দিন
        </button>
        {[1, 2, 3, 4, 5].map((d) => (
          <button
            key={d}
            onClick={() => setDayFilter(d)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer shrink-0 ${
              dayFilter === d ? 'bg-cyan-500/25 border border-cyan-400/40 text-[#18211E]' : 'bg-white/[0.04] text-slate-400'
            }`}
          >
            দিন {d} ({bnDayOrdinal(20 + d)})
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {photos.map((photo) => {
          const isVideo = photo.mediaType === 'video';
          const reactions = photo.reactions ?? {};
          const reactionEntries = REACTION_EMOJIS.map((emoji) => ({
            emoji,
            count: Object.values(reactions).filter((e) => e === emoji).length,
            mine: reactions[activeMemberId] === emoji
          }));
          return (
            <div key={photo.id} className="group glass-card rounded-3xl overflow-hidden border border-white/12">
              <div className="relative h-52 overflow-hidden cursor-pointer" onClick={() => setSelected(photo)}>
                {isVideo ? (
                  <video
                    src={photo.url}
                    className="h-full w-full object-cover"
                    preload="metadata"
                    muted
                  />
                ) : (
                  <img
                    src={resolveAssetUrl(photo.url)}
                    alt={photo.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#070C17]/85 via-transparent to-transparent" />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <Badge tone="cyan">দিন {photo.dayNumber}</Badge>
                  {isVideo && (
                    <Badge tone="violet">
                      <Video className="h-3 w-3" /> ভিডিও
                    </Badge>
                  )}
                </div>
              </div>
              <div className="p-4 space-y-2.5">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#18211E]">{photo.title}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2">{photo.caption}</p>
                  <p className="text-[11px] text-slate-500 pt-1">
                    {bnMemberName(photo.uploadedBy)} · {formatRelativeTime(photo.createdAt)}
                  </p>
                </div>

                {/* Live Emoji Reactions */}
                <div className="flex items-center gap-1.5 pt-1 border-t border-white/[0.07]">
                  {reactionEntries.map((r) => (
                    <button
                      key={r.emoji}
                      onClick={() => toggleGalleryReaction(photo.id, r.emoji)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition cursor-pointer ${
                        r.mine
                          ? 'border-cyan-400/45 bg-cyan-500/20 text-[#18211E]'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      <span>{r.emoji}</span>
                      {r.count > 0 && <span className="font-mono text-[10px]">{r.count}</span>}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {selected && (
          <div
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setSelected(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full glass-card rounded-3xl overflow-hidden border border-white/15"
            >
              {selected.mediaType === 'video' ? (
                <video src={selected.url} controls className="max-h-[65vh] w-full bg-black" />
              ) : (
                <img src={resolveAssetUrl(selected.url)} alt={selected.title} className="max-h-[65vh] w-full object-contain bg-black" />
              )}
              <div className="p-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#18211E]">{selected.title}</h3>
                  <p className="text-xs text-slate-300">{selected.caption}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!selected.isBundled && (selected.uploadedBy === activeMemberId || activeMemberId === 'abid') && (
                    <button
                      onClick={() => {
                        deleteGalleryPhoto(selected.id);
                        setSelected(null);
                      }}
                      className="rounded-xl p-2 bg-rose-500/20 text-rose-300 cursor-pointer"
                      aria-label="মুছে ফেলুন"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={() => setSelected(null)}
                    className="rounded-xl p-2 bg-white/10 text-[#18211E] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

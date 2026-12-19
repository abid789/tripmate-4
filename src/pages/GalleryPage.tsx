import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Image, Trash2, Upload, X } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { GalleryPhoto } from '../types/tripmate';
import { createId, ordinalDay, resolveAssetUrl } from '../lib/format';
import { Badge } from '../components/ui/Badge';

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
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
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
  const { state, activeMemberId, upsertGalleryPhoto, deleteGalleryPhoto, getMemberName, pushToast } = useTrip();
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
      const dataUrl = await compressImageToDataUrl(file);
      await upsertGalleryPhoto({
        id: createId('gal'),
        tripId: state.trip.id,
        title: file.name.replace(/\.[^.]+$/, '') || 'Trip Memory',
        caption: captionDraft.trim() || 'Uploaded by traveler.',
        dayNumber: dayDraft,
        location: `Day ${dayDraft} location`,
        url: dataUrl,
        uploadedBy: activeMemberId,
        createdAt: new Date().toISOString()
      });
      setCaptionDraft('');
    } catch {
      pushToast({ title: 'Image upload failed', description: 'Please choose a smaller JPG or PNG image.', tone: 'error' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-card rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Image className="h-5 w-5 text-cyan-300" />
            Trip Photo Gallery ({state.gallery.length})
          </h2>
          <p className="text-xs text-slate-400">
            Pre-loaded with Merinja Valley, Beach Valley Resort, Hotel Regal Park &amp; Patuartek Beach photos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            placeholder="Optional caption..."
            className="rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-xs text-white w-44"
          />
          <select
            value={dayDraft}
            onChange={(e) => setDayDraft(Number(e.target.value))}
            className="rounded-xl bg-[#0D1526] border border-white/12 px-2.5 py-2 text-xs text-white"
          >
            {[1, 2, 3, 4, 5].map((d) => (
              <option key={d} value={d}>Day {d}</option>
            ))}
          </select>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleUpload}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Add Photo
          </button>
        </div>
      </div>

      {/* Day filter pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setDayFilter('all')}
          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
            dayFilter === 'all' ? 'bg-cyan-500/25 border border-cyan-400/40 text-white' : 'bg-white/[0.04] text-slate-400'
          }`}
        >
          All Days
        </button>
        {[1, 2, 3, 4, 5].map((d) => (
          <button
            key={d}
            onClick={() => setDayFilter(d)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              dayFilter === d ? 'bg-cyan-500/25 border border-cyan-400/40 text-white' : 'bg-white/[0.04] text-slate-400'
            }`}
          >
            Day {d} ({ordinalDay(20 + d)})
          </button>
        ))}
      </div>

      {/* Photo Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="group glass-card rounded-3xl overflow-hidden border border-white/12 cursor-pointer"
            onClick={() => setSelected(photo)}
          >
            <div className="relative h-52 overflow-hidden">
              <img
                src={resolveAssetUrl(photo.url)}
                alt={photo.title}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070C17]/85 via-transparent to-transparent" />
              <Badge tone="cyan" className="absolute top-3 left-3">
                Day {photo.dayNumber}
              </Badge>
            </div>
            <div className="p-4 space-y-1">
              <h3 className="font-display text-sm font-bold text-white">{photo.title}</h3>
              <p className="text-xs text-slate-400 line-clamp-2">{photo.caption}</p>
              <p className="text-[11px] text-slate-500 pt-1">
                {photo.location} · By {getMemberName(photo.uploadedBy)}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Lightbox */}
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
              <img src={resolveAssetUrl(selected.url)} alt={selected.title} className="max-h-[65vh] w-full object-contain bg-black" />
              <div className="p-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-white">{selected.title}</h3>
                  <p className="text-xs text-slate-300">{selected.caption}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!selected.isBundled && (
                    <button
                      onClick={() => {
                        deleteGalleryPhoto(selected.id);
                        setSelected(null);
                      }}
                      className="rounded-xl p-2 bg-rose-500/20 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={() => setSelected(null)}
                    className="rounded-xl p-2 bg-white/10 text-white cursor-pointer"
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

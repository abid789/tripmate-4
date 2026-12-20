import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  Bus,
  Car,
  CheckCircle2,
  Edit3,
  LocateFixed,
  MapPin,
  Maximize2,
  Navigation,
  Pause,
  Save,
  ShieldCheck,
  Square,
  X
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { MapStop } from '../types/tripmate';
import { Badge } from '../components/ui/Badge';
import { formatBDT, formatRelativeTime, resolveAssetUrl } from '../lib/format';
import { bnMemberName } from '../lib/i18nBn';

function getStopColor(type: MapStop['type']): string {
  switch (type) {
    case 'city': return '#38BDF8';
    case 'mountain': return '#10B981';
    case 'resort': return '#22D3EE';
    case 'hotel': return '#A78BFA';
    case 'beach': return '#F59E0B';
  }
}

function getStopGlyph(type: MapStop['type']): string {
  switch (type) {
    case 'city': return '🏙';
    case 'mountain': return '⛰';
    case 'resort': return '🏝';
    case 'hotel': return '🏨';
    case 'beach': return '🌊';
  }
}

function makeCustomMarkerIcon(stop: MapStop, isSelected: boolean): L.DivIcon {
  const color = getStopColor(stop.type);
  const ring = isSelected ? 'box-shadow:0 0 0 6px rgba(34,211,238,0.35), 0 8px 24px rgba(0,0,0,0.6); transform:scale(1.14);' : 'box-shadow:0 6px 18px rgba(0,0,0,0.55);';
  const badge = stop.coordStatus === 'approximate'
    ? '<span style="position:absolute;top:-5px;right:-6px;background:#F59E0B;color:#070C17;border-radius:999px;font-size:8px;font-weight:800;padding:0 3px;line-height:13px;">~</span>'
    : '';
  return L.divIcon({
    className: 'custom-tripmate-pin',
    html: `<div style="position:relative;width:36px;height:36px;border-radius:14px;background:#0D1526;border:2.5px solid ${color};display:flex;align-items:center;justify-content:center;font-size:16px;transition:all 0.2s;${ring}">
      ${getStopGlyph(stop.type)}
      <span style="position:absolute;bottom:-7px;left:50%;transform:translateX(-50%);background:${color};color:#070C17;font-size:9px;font-weight:800;border-radius:999px;padding:0 5px;line-height:13px;font-family:monospace;">${stop.order}</span>
      ${badge}
    </div>`,
    iconSize: [36, 40],
    iconAnchor: [18, 22],
    popupAnchor: [0, -24]
  });
}

export function MapPage() {
  const {
    state,
    activeMemberId,
    upsertLocation,
    stopSharingLocation,
    updateMapStop,
    openEditExpenseModal,
    setActivePage,
    getMember,
    pushToast
  } = useTrip();
  const stops = state.trip.mapStops;
  const sharedLocations = state.locations ?? [];
  const myLocation = sharedLocations.find((l) => l.memberId === activeMemberId) ?? null;

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [isLocTracking, setIsLocTracking] = useState(false);

  const startSharingLocation = () => {
    setLocError(null);
    if (!('geolocation' in navigator)) {
      setLocError('তোমার ডিভাইসে লোকেশন সুবিধা পাওয়া যাচ্ছে না।');
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    setIsLocTracking(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        void upsertLocation({
          id: activeMemberId,
          tripId: state.trip.id,
          memberId: activeMemberId,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
          status: 'active',
          updatedAt: new Date().toISOString()
        });
      },
      (err) => {
        setIsLocTracking(false);
        setLocError(
          err.code === 1
            ? 'লোকেশন অনুমতি বাতিল করা হয়েছে। ব্রাউজার সেটিংস থেকে অনুমতি দিন।'
            : 'লোকেশন পাওয়া যায়নি। GPS ও ইন্টারনেট চেক করুন।'
        );
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 15000 }
    );
    pushToast({ title: 'লোকেশন শেয়ারিং চালু হয়েছে', description: 'যেকোনো সময় বন্ধ বা বিরতি দিতে পারবেন।', tone: 'success' });
  };

  const pauseSharingLocation = async () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsLocTracking(false);
    if (myLocation) {
      await upsertLocation({ ...myLocation, status: 'paused', updatedAt: new Date().toISOString() });
    }
  };

  const handleStopLocation = async () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsLocTracking(false);
    await stopSharingLocation(activeMemberId);
  };

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const [selectedStopId, setSelectedStopId] = useState<string>(stops[0]?.id ?? 'stop-dhaka');
  const [editingPin, setEditingPin] = useState(false);
  const [latDraft, setLatDraft] = useState('');
  const [lngDraft, setLngDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<MapStop['coordStatus']>('verified');

  const selectedStop = useMemo(
    () => stops.find((s) => s.id === selectedStopId) ?? stops[0],
    [selectedStopId, stops]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [22.15, 91.6],
      zoom: 7,
      zoomControl: true,
      scrollWheelZoom: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-draw markers and route segments when stops or selection changes
  useEffect(() => {
    const map = mapRef.current;
    const lg = layerGroupRef.current;
    if (!map || !lg) return;

    lg.clearLayers();

    // Draw route segments between sequential stops
    for (let i = 0; i < stops.length - 1; i++) {
      const from = stops[i];
      const to = stops[i + 1];
      const isBus = to.transportToHere === 'bus';
      const isApprox = from.coordStatus === 'approximate' || to.coordStatus === 'approximate';

      const line = L.polyline(
        [
          [from.lat, from.lng],
          [to.lat, to.lng]
        ],
        {
          color: isBus ? '#22D3EE' : '#A78BFA',
          weight: isBus ? 4 : 3.5,
          opacity: 0.9,
          dashArray: isApprox ? '8 8' : undefined
        }
      );

      line.bindTooltip(
        `${isBus ? '🚌 Bus' : '🛺 Auto'}: ${from.shortLabel} → ${to.shortLabel}${isApprox ? ' (approx line)' : ''}`,
        { sticky: true, direction: 'top' }
      );
      line.addTo(lg);
    }

    // Add return sleeper bus arc from Cox's Bazar back to Dhaka
    const returnStop = stops[stops.length - 1];
    const dhakaStop = stops[0];
    if (returnStop && dhakaStop && returnStop.id !== dhakaStop.id) {
      L.polyline(
        [
          [returnStop.lat, returnStop.lng],
          [dhakaStop.lat, dhakaStop.lng]
        ],
        {
          color: '#38BDF8',
          weight: 2.5,
          opacity: 0.55,
          dashArray: '6 10'
        }
      )
        .bindTooltip("🚌 Return Sleeper Bus: Cox's Bazar → Dhaka (৳1,000/person)", { sticky: true })
        .addTo(lg);
    }

    // Draw custom markers
    stops.forEach((stop) => {
      const marker = L.marker([stop.lat, stop.lng], {
        icon: makeCustomMarkerIcon(stop, stop.id === selectedStopId)
      });

      marker.on('click', () => {
        setSelectedStopId(stop.id);
        setEditingPin(false);
      });

      marker.bindPopup(`
        <div style="min-width:190px;font-family:Inter,sans-serif;">
          <div style="font-size:10px;color:#67E8F9;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">Stop #${stop.order} · Day ${stop.dayNumber} (${20 + stop.dayNumber}th)</div>
          <div style="font-size:14px;font-weight:700;color:#fff;margin-top:2px;">${stop.name}</div>
          <div style="font-size:11px;color:#cbd5e1;margin-top:4px;line-height:1.35;">${stop.description}</div>
          <div style="font-size:10px;margin-top:6px;color:${stop.coordStatus === 'verified' ? '#6EE7B7' : '#FCD34D'};">
            ${stop.coordStatus === 'verified' ? '✓ Verified reference' : stop.coordStatus === 'custom' ? '✓ Custom user pin' : '⚠ Approximate pin (editable)'}
          </div>
        </div>
      `);

      marker.addTo(lg);
    });

    // Draw opt-in live friend location markers (Feature 12)
    sharedLocations.forEach((loc) => {
      const m = getMember(loc.memberId);
      const isPaused = loc.status === 'paused';
      const icon = L.divIcon({
        className: 'custom-friend-pin',
        html: `<div style="display:flex;align-items:center;gap:4px;background:#070C17;border:2px solid ${isPaused ? '#F59E0B' : '#10B981'};border-radius:999px;padding:2px 8px 2px 3px;box-shadow:0 6px 18px rgba(0,0,0,0.65);white-space:nowrap;">
          <span style="width:20px;height:20px;border-radius:999px;background:${m.avatarColor};color:#fff;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;">${m.initials}</span>
          <span style="color:#fff;font-size:11px;font-weight:700;">${bnMemberName(m.id, m.name)}</span>
        </div>`,
        iconSize: [90, 28],
        iconAnchor: [45, 14]
      });
      L.marker([loc.lat, loc.lng], { icon })
        .bindPopup(
          `<div style="font-family:Hind Siliguri,sans-serif;">
            <strong>${bnMemberName(m.id, m.name)}</strong> (${isPaused ? 'বিরতিতে' : 'লাইভ'})<br/>
            <span style="font-size:11px;color:#94a3b8;">আপডেট: ${formatRelativeTime(loc.updatedAt)}</span>
          </div>`
        )
        .addTo(lg);
    });
  }, [getMember, selectedStopId, sharedLocations, stops]);

  const fitFullRoute = () => {
    const map = mapRef.current;
    if (!map || stops.length === 0) return;
    const bounds = L.latLngBounds(stops.map((s) => [s.lat, s.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [45, 45], maxZoom: 12 });
  };

  const focusCoxsBazarLoop = () => {
    const map = mapRef.current;
    if (!map) return;
    const coxStops = stops.filter((s) => s.order >= 3);
    const bounds = L.latLngBounds(coxStops.map((s) => [s.lat, s.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [55, 55], maxZoom: 13 });
  };

  const focusStop = (stop: MapStop) => {
    setSelectedStopId(stop.id);
    setEditingPin(false);
    mapRef.current?.flyTo([stop.lat, stop.lng], stop.order === 1 ? 10 : 12, { duration: 0.7 });
  };

  const startEditPin = () => {
    setLatDraft(String(selectedStop.lat));
    setLngDraft(String(selectedStop.lng));
    setStatusDraft('custom');
    setEditingPin(true);
  };

  const savePin = async () => {
    const lat = Number.parseFloat(latDraft);
    const lng = Number.parseFloat(lngDraft);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return;
    }
    await updateMapStop({
      ...selectedStop,
      lat,
      lng,
      coordStatus: statusDraft,
      coordSourceNote: 'Manually adjusted and saved by trip member.'
    });
    setEditingPin(false);
    mapRef.current?.flyTo([lat, lng], 13, { duration: 0.6 });
  };

  const linkedEvents = state.itinerary.filter((e) => selectedStop.linkedEventIds.includes(e.id));
  const linkedExpenses = state.expenses.filter((e) => selectedStop.linkedExpenseIds.includes(e.id));

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#18211E] flex items-center gap-2">
            <MapPin className="h-5 w-5 text-cyan-300" />
            ইন্টারেক্টিভ রুট ম্যাপ (OpenStreetMap)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            ৮টি লোকেশন · ড্যাশ লাইন আনুমানিক রুট বোঝায়, প্রয়োজনে পিন এডিট করা যাবে।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 mr-2 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1"><span className="h-0.5 w-4 bg-cyan-400 inline-block" /> বাস</span>
            <span className="inline-flex items-center gap-1"><span className="h-0.5 w-4 bg-violet-400 inline-block" /> অটো</span>
          </div>
          <button
            onClick={focusCoxsBazarLoop}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/30 bg-violet-500/15 hover:bg-violet-500/25 px-3 py-2 text-xs font-semibold text-violet-200 cursor-pointer"
          >
            <Navigation className="h-3.5 w-3.5" />
            বিচ রুট
          </button>
          <button
            onClick={fitFullRoute}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-2 text-xs font-semibold text-cyan-200 cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            পুরো রুট
          </button>
        </div>
      </div>

      {/* Opt-in Friend Location Sharing Card (Feature 12 — Strict Privacy) */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 border border-emerald-400/20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-[#18211E] flex items-center gap-2">
              <LocateFixed className="h-4.5 w-4.5 text-emerald-400" />
              বন্ধুদের লাইভ লোকেশন শেয়ারিং (ঐচ্ছিক)
              {myLocation && (
                <Badge tone={myLocation.status === 'active' ? 'emerald' : 'amber'}>
                  {myLocation.status === 'active' ? 'শেয়ারিং চালু' : 'বিরতিতে'}
                </Badge>
              )}
            </h3>
            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              সম্পূর্ণ অপ্ট-ইন · বন্ধ করলে তাৎক্ষণিক মুছে যায় · কোনো হিস্টোরি রাখা হয় না।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isLocTracking && myLocation?.status !== 'active' ? (
              <button
                onClick={startSharingLocation}
                className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                আমার লোকেশন শেয়ার করুন
              </button>
            ) : (
              <button
                onClick={pauseSharingLocation}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 cursor-pointer"
              >
                <Pause className="h-3.5 w-3.5" />
                বিরতি দিন
              </button>
            )}
            {(myLocation || isLocTracking) && (
              <button
                onClick={handleStopLocation}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 cursor-pointer"
              >
                <Square className="h-3 w-3" />
                বন্ধ করুন
              </button>
            )}
          </div>
        </div>

        {locError && (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-xl px-3 py-2">
            {locError}
          </p>
        )}

        {sharedLocations.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {sharedLocations.map((loc) => (
              <button
                key={loc.memberId}
                onClick={() => mapRef.current?.flyTo([loc.lat, loc.lng], 14, { duration: 0.6 })}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] border border-white/12 px-3 py-1 text-xs text-[#18211E] cursor-pointer hover:bg-white/[0.1]"
              >
                <span className={`h-2 w-2 rounded-full ${loc.status === 'active' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                <strong>{bnMemberName(loc.memberId)}</strong>
                <span className="text-[10px] text-slate-400">· {formatRelativeTime(loc.updatedAt)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Map + Inspector */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 glass-card rounded-3xl overflow-hidden border border-white/15 relative">
          <div ref={mapContainerRef} className="h-[420px] sm:h-[520px] w-full" />
          <div className="absolute bottom-3 left-3 z-[400] rounded-xl bg-white backdrop-blur-md border border-white/15 px-3 py-1.5 text-[11px] text-slate-300 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span>Unverified resort/hotel lines labeled approximate</span>
          </div>
        </div>

        {/* Selected Stop Detail Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-card rounded-3xl overflow-hidden border border-white/12">
            {selectedStop.imageUrl && (
              <div className="relative h-36 w-full overflow-hidden">
                <img
                  src={resolveAssetUrl(selectedStop.imageUrl)}
                  alt={selectedStop.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1526] via-transparent to-transparent" />
                <Badge tone="cyan" className="absolute top-3 left-3">
                  Stop #{selectedStop.order} · Day {selectedStop.dayNumber}
                </Badge>
              </div>
            )}

            <div className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  {!selectedStop.imageUrl && (
                    <Badge tone="cyan" className="mb-1.5">
                      Stop #{selectedStop.order} · Day {selectedStop.dayNumber}
                    </Badge>
                  )}
                  <h3 className="font-display text-base font-bold text-[#18211E] leading-snug">
                    {selectedStop.name}
                  </h3>
                  <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                    <Badge
                      tone={
                        selectedStop.coordStatus === 'verified'
                          ? 'emerald'
                          : selectedStop.coordStatus === 'custom'
                          ? 'blue'
                          : 'amber'
                      }
                    >
                      {selectedStop.coordStatus === 'verified' ? (
                        <><CheckCircle2 className="h-3 w-3" /> Verified</>
                      ) : selectedStop.coordStatus === 'custom' ? (
                        <><CheckCircle2 className="h-3 w-3" /> Custom Pin</>
                      ) : (
                        <><AlertTriangle className="h-3 w-3" /> Approximate</>
                      )}
                    </Badge>
                    {selectedStop.transportToHere && selectedStop.transportToHere !== 'start' && (
                      <Badge tone={selectedStop.transportToHere === 'bus' ? 'cyan' : 'violet'}>
                        {selectedStop.transportToHere === 'bus' ? (
                          <Bus className="h-3 w-3" />
                        ) : (
                          <Car className="h-3 w-3" />
                        )}
                        {selectedStop.transportToHere === 'bus' ? 'Bus' : 'Auto'}
                      </Badge>
                    )}
                  </div>
                </div>
                {!editingPin && (
                  <button
                    onClick={startEditPin}
                    className="rounded-xl border border-white/12 bg-white/[0.05] hover:bg-white/[0.1] p-2 text-slate-300 cursor-pointer shrink-0"
                    title="Adjust pin coordinates"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{selectedStop.description}</p>
              <p className="text-[11px] text-slate-400 bg-white/[0.03] rounded-xl p-2.5 border border-white/[0.06]">
                <span className="font-mono text-cyan-300">{selectedStop.lat.toFixed(4)}° N, {selectedStop.lng.toFixed(4)}° E</span>
                <br />
                {selectedStop.coordSourceNote}
              </p>

              {/* Inline Pin Coordinate Editor */}
              {editingPin && (
                <div className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-cyan-200">Update Exact Coordinates</span>
                    <button onClick={() => setEditingPin(false)} className="text-slate-400 hover:text-[#18211E] cursor-pointer">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400">Latitude</label>
                      <input
                        type="number"
                        step="0.0001"
                        value={latDraft}
                        onChange={(e) => setLatDraft(e.target.value)}
                        className="w-full rounded-lg bg-white border border-white/15 px-2.5 py-1.5 font-mono text-xs text-[#18211E]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400">Longitude</label>
                      <input
                        type="number"
                        step="0.0001"
                        value={lngDraft}
                        onChange={(e) => setLngDraft(e.target.value)}
                        className="w-full rounded-lg bg-white border border-white/15 px-2.5 py-1.5 font-mono text-xs text-[#18211E]"
                      />
                    </div>
                  </div>
                  <button
                    onClick={savePin}
                    className="w-full gradient-accent-btn inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Custom Pin
                  </button>
                </div>
              )}

              {/* Related Expenses */}
              {linkedExpenses.length > 0 && (
                <div className="pt-2 border-t border-white/[0.08] space-y-2">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Related Expenses
                  </p>
                  {linkedExpenses.map((exp) => (
                    <button
                      key={exp.id}
                      onClick={() => openEditExpenseModal(exp)}
                      className="w-full flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-2 text-left transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#18211E] truncate">{exp.title}</p>
                        <p className="text-[10px] text-slate-400 capitalize">{exp.status}</p>
                      </div>
                      <span className="tabular-nums-bdt text-xs font-bold text-cyan-300 shrink-0">
                        {formatBDT(exp.groupTotalPoisha)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Related Itinerary Events */}
              {linkedEvents.length > 0 && (
                <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      Itinerary Events
                    </p>
                    <button
                      onClick={() => setActivePage('itinerary')}
                      className="text-[11px] text-cyan-300 hover:underline cursor-pointer"
                    >
                      Open timeline
                    </button>
                  </div>
                  {linkedEvents.map((ev) => (
                    <div key={ev.id} className="text-xs text-slate-300 flex items-center gap-2">
                      <span className="font-mono text-[10px] text-violet-300 shrink-0">{ev.startTime}</span>
                      <span className="truncate">{ev.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Route Stop Selector */}
      <div className="glass-card rounded-3xl p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
          Stop Sequence (Click to Fly)
        </p>
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {stops.map((stop) => {
            const active = stop.id === selectedStopId;
            return (
              <button
                key={stop.id}
                onClick={() => focusStop(stop)}
                className={`shrink-0 rounded-2xl border px-3.5 py-2.5 text-left transition cursor-pointer min-w-[165px] ${
                  active
                    ? 'border-cyan-400/50 bg-cyan-500/18'
                    : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold text-cyan-300">
                    #{stop.order} · D{stop.dayNumber}
                  </span>
                  <span className="text-xs">{getStopGlyph(stop.type)}</span>
                </div>
                <p className="mt-1 text-xs font-bold text-[#18211E] truncate">{stop.shortLabel}</p>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                  {stop.transportLabel || 'Tour stop'}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

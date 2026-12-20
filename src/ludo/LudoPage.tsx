import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  Dices,
  History,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  Zap
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { MemberId } from '../types/tripmate';
import { isSupabaseConfigured } from '../services/supabase';
import { Avatar } from '../components/ui/Avatar';
import {
  FINISH_PROGRESS,
  getMemberProgressTotal,
  LUDO_PLAYERS,
  LUDO_TURN_ORDER
} from './ludoBoard';
import {
  abandonLudoMatch,
  createLudoMatch,
  fetchLudoSnapshot,
  joinLudoMatch,
  moveLudoToken,
  rollLudoDice,
  sendLudoEmote,
  sendLudoHeartbeat,
  setLudoMatchMode,
  setLudoReady,
  startLudoMatch,
  subscribeLudoRealtime,
  syncCallerMembership,
  triggerLudoTimeout
} from './ludoService';
import {
  DEFAULT_LUDO_SETTINGS,
  LUDO_PRESET_EMOTES,
  type LudoMatch,
  type LudoMatchPlayer,
  type LudoMode,
  type LudoPlayerStat,
  type LudoSettings
} from './ludoTypes';
import { LudoBoardView } from './LudoBoardView';
import { LudoDice } from './LudoDice';
import {
  playCaptureSound,
  playDiceRollSound,
  playHomeSound,
  playSixSound,
  playWinSound
} from './ludoSound';

const LUDO_SETTINGS_KEY = 'tripmate4_ludo_settings_v1';

function loadLudoSettings(): LudoSettings {
  try {
    const raw = localStorage.getItem(LUDO_SETTINGS_KEY);
    if (!raw) return DEFAULT_LUDO_SETTINGS;
    return { ...DEFAULT_LUDO_SETTINGS, ...(JSON.parse(raw) as Partial<LudoSettings>) };
  } catch {
    return DEFAULT_LUDO_SETTINGS;
  }
}

function formatDuration(startIso: string | null, endIso: string | null): string {
  if (!startIso || !endIso) return '—';
  const secs = Math.max(1, Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}মি ${s}সে`;
}

function getEffectiveConnStatus(player?: LudoMatchPlayer): 'online' | 'reconnecting' | 'offline' | 'absent' {
  if (!player) return 'absent';
  if (player.connectionStatus === 'offline') return 'offline';
  const ageMs = Date.now() - new Date(player.lastHeartbeatAt).getTime();
  if (ageMs > 60_000) return 'offline';
  if (ageMs > 28_000 || player.connectionStatus === 'reconnecting') return 'reconnecting';
  return 'online';
}

type LudoTab = 'play' | 'rules' | 'history' | 'stats' | 'settings';

export function LudoPage() {
  const { state, activeMemberId, isOnline, pushToast } = useTrip();
  const activeTripId = state.trip.id;

  const [tab, setTab] = useState<LudoTab>('play');
  const [settings, setSettings] = useState<LudoSettings>(loadLudoSettings);
  const [loading, setLoading] = useState(true);
  const [reconnecting, setReconnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeMatch, setActiveMatch] = useState<LudoMatch | null>(null);
  const [finishedBannerMatch, setFinishedBannerMatch] = useState<LudoMatch | null>(null);
  const [players, setPlayers] = useState<LudoMatchPlayer[]>([]);
  const [history, setHistory] = useState<LudoMatch[]>([]);
  const [stats, setStats] = useState<LudoPlayerStat[]>([]);
  const [selectedMode, setSelectedMode] = useState<LudoMode>('classic');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [floatingEmote, setFloatingEmote] = useState<{ emoji: string; text: string; memberId: MemberId; seq: number } | null>(null);
  const [, setTick] = useState(0);

  const lastEventSeqRef = useRef<number>(0);
  const timeoutFiredRef = useRef<string | null>(null);

  const updateSettings = (patch: Partial<LudoSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(LUDO_SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const getMemberObj = useCallback(
    (mid: MemberId) => state.members.find((m) => m.id === mid) ?? state.members[0],
    [state.members]
  );

  // Initial sync & realtime subscription
  const loadRoom = useCallback(
    async (quiet = false) => {
      if (!isSupabaseConfigured) {
        setErrorMsg('মাল্টিপ্লেয়ার লুডো খেলার জন্য সুপাবেস ক্লাউড সিঙ্ক প্রয়োজন।');
        setLoading(false);
        return;
      }
      if (!quiet) setLoading(true);
      try {
        await syncCallerMembership(state.trip.inviteCode || 'TM4-COXS', activeMemberId);
        const snap = await fetchLudoSnapshot(activeTripId);
        setActiveMatch(snap.activeMatch);
        setPlayers(snap.players);
        setHistory(snap.history);
        setStats(snap.stats);
        if (snap.activeMatch) {
          setSelectedMode(snap.activeMatch.gameMode);
          lastEventSeqRef.current = snap.activeMatch.gameState.eventSeq ?? 0;
        }
        setErrorMsg(null);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'লুডো রুমে সংযোগ করতে সমস্যা হয়েছে।');
      } finally {
        setLoading(false);
        setReconnecting(false);
      }
    },
    [activeTripId, activeMemberId, state.trip.inviteCode]
  );

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  // Real-time WebSocket subscription (with clean unmount cleanup!)
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const unsub = subscribeLudoRealtime(activeTripId, {
      onMatchChange: (incoming) => {
        if (incoming.matchStatus === 'finished') {
          setFinishedBannerMatch(incoming);
          setActiveMatch((prev) => (prev?.id === incoming.id ? null : prev));
          setPlayers((prev) => (prev[0]?.matchId === incoming.id ? [] : prev));
          // Refresh history & stats cleanly
          fetchLudoSnapshot(activeTripId)
            .then((snap) => {
              setHistory(snap.history);
              setStats(snap.stats);
            })
            .catch(() => {});
          playWinSound(settings.soundEnabled);
          return;
        }
        if (incoming.matchStatus === 'abandoned') {
          setActiveMatch((prev) => (prev?.id === incoming.id ? null : prev));
          setPlayers([]);
          return;
        }

        // Play synchronized audio & emote notifications on new server events
        const evt = incoming.gameState.lastEvent;
        if (evt && evt.seq > lastEventSeqRef.current) {
          lastEventSeqRef.current = evt.seq;
          if (evt.type === 'dice_rolled' || evt.type === 'turn_passed' || evt.type === 'three_sixes') {
            if (evt.dice === 6) playSixSound(settings.soundEnabled);
            else playDiceRollSound(settings.soundEnabled);
          } else if (evt.type === 'token_captured') {
            playCaptureSound(settings.soundEnabled);
          } else if (evt.type === 'token_finished') {
            playHomeSound(settings.soundEnabled);
          } else if (evt.type === 'emote' && evt.memberId && evt.emoteEmoji) {
            setFloatingEmote({
              emoji: evt.emoteEmoji,
              text: evt.emoteText ?? '',
              memberId: evt.memberId,
              seq: evt.seq
            });
          }
        }

        setActiveMatch((prev) => {
          if (!prev || prev.id !== incoming.id) {
            // New match created by another friend — fetch players immediately
            fetchLudoSnapshot(activeTripId)
              .then((snap) => setPlayers(snap.players))
              .catch(() => {});
          }
          return incoming;
        });
      },
      onPlayerChange: (incomingPlayer) => {
        setPlayers((prev) => {
          const exists = prev.findIndex((p) => p.id === incomingPlayer.id || p.memberId === incomingPlayer.memberId);
          if (exists === -1) return [...prev, incomingPlayer];
          const next = [...prev];
          next[exists] = incomingPlayer;
          return next;
        });
      },
      onStatsChange: () => {
        fetchLudoSnapshot(activeTripId)
          .then((snap) => {
            setStats(snap.stats);
            setHistory(snap.history);
          })
          .catch(() => {});
      }
    });

    return () => unsub();
  }, [activeTripId, settings.soundEnabled]);

  // Automatic reconnection banner & recovery when internet returns
  useEffect(() => {
    if (!isOnline) {
      setReconnecting(true);
    } else if (reconnecting) {
      loadRoom(true);
    }
  }, [isOnline, reconnecting, loadRoom]);

  // Auto-hide floating emote after 3.2s
  useEffect(() => {
    if (!floatingEmote) return;
    const t = window.setTimeout(() => setFloatingEmote(null), 3200);
    return () => window.clearTimeout(t);
  }, [floatingEmote]);

  // Heartbeat every 12 seconds so all 4 players see accurate Online/Reconnecting/Offline status
  useEffect(() => {
    if (!activeMatch) return;
    const amJoined = players.some((p) => p.memberId === activeMemberId);
    if (!amJoined) return;

    sendLudoHeartbeat(activeMatch.id, activeMemberId, isOnline ? 'online' : 'offline').catch(() => {});
    const hb = window.setInterval(() => {
      sendLudoHeartbeat(activeMatch.id, activeMemberId, navigator.onLine ? 'online' : 'offline').catch(() => {});
      setTick((v) => v + 1);
    }, 12_000);

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        sendLudoHeartbeat(activeMatch.id, activeMemberId, 'online').catch(() => {});
        loadRoom(true);
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.clearInterval(hb);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [activeMatch, players, activeMemberId, isOnline, loadRoom]);

  // Server-synced turn timer countdown + auto-pass trigger
  useEffect(() => {
    if (!activeMatch || activeMatch.matchStatus !== 'active' || !activeMatch.gameState.turnDeadlineAt) {
      setSecondsLeft(0);
      return;
    }

    const update = () => {
      const ms = new Date(activeMatch.gameState.turnDeadlineAt!).getTime() - Date.now();
      const s = Math.max(0, Math.ceil(ms / 1000));
      setSecondsLeft(s);

      const fireKey = `${activeMatch.id}-${activeMatch.currentTurnNumber}-${activeMatch.gameState.diceSeq}`;
      if (ms < -1500 && timeoutFiredRef.current !== fireKey && isOnline) {
        timeoutFiredRef.current = fireKey;
        triggerLudoTimeout(activeMatch.id, activeMemberId).catch(() => {});
      }
    };

    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [activeMatch, activeMemberId, isOnline]);

  // Action wrappers
  const runAction = async (label: string, fn: () => Promise<void>) => {
    setBusyAction(label);
    try {
      await fn();
    } catch (err) {
      pushToast({
        title: 'অ্যাকশন সম্পন্ন হয়নি',
        description: err instanceof Error ? err.message : 'আবার চেষ্টা করুন।',
        tone: 'error'
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateMatch = () =>
    runAction('create', async () => {
      setFinishedBannerMatch(null);
      await syncCallerMembership(state.trip.inviteCode || 'TM4-COXS', activeMemberId);
      const m = await createLudoMatch(
        activeTripId,
        activeMemberId,
        selectedMode,
        selectedMode === 'quick' ? settings.turnTimerQuick : settings.turnTimerClassic
      );
      setActiveMatch(m);
      const snap = await fetchLudoSnapshot(activeTripId);
      setPlayers(snap.players);
    });

  const handleJoinMatch = () =>
    activeMatch &&
    runAction('join', async () => {
      await syncCallerMembership(state.trip.inviteCode || 'TM4-COXS', activeMemberId);
      await joinLudoMatch(activeMatch.id, activeMemberId);
      const snap = await fetchLudoSnapshot(activeTripId);
      setPlayers(snap.players);
    });

  const handleToggleReady = () => {
    if (!activeMatch) return;
    const me = players.find((p) => p.memberId === activeMemberId);
    if (!me) return;
    runAction('ready', async () => {
      await setLudoReady(activeMatch.id, activeMemberId, !me.readyStatus);
    });
  };

  const handleChangeMode = (mode: LudoMode) => {
    setSelectedMode(mode);
    if (activeMatch && activeMatch.matchStatus === 'waiting' && activeMatch.hostMemberId === activeMemberId) {
      runAction('mode', async () => {
        const updated = await setLudoMatchMode(
          activeMatch.id,
          activeMemberId,
          mode,
          mode === 'quick' ? settings.turnTimerQuick : settings.turnTimerClassic
        );
        setActiveMatch(updated);
      });
    }
  };

  const handleStartMatch = () =>
    activeMatch &&
    runAction('start', async () => {
      const updated = await startLudoMatch(activeMatch.id, activeMemberId);
      setActiveMatch(updated);
    });

  const handleRollDice = () =>
    activeMatch &&
    runAction('roll', async () => {
      playDiceRollSound(settings.soundEnabled);
      const updated = await rollLudoDice(activeMatch.id, activeMemberId);
      setActiveMatch(updated);
    });

  const handleMoveToken = (tokenIndex: number) =>
    activeMatch &&
    runAction('move', async () => {
      const updated = await moveLudoToken(activeMatch.id, activeMemberId, tokenIndex);
      setActiveMatch(updated);
    });

  const handleSendEmote = (emoji: string, label: string) =>
    activeMatch &&
    runAction('emote', async () => {
      await sendLudoEmote(activeMatch.id, activeMemberId, emoji, label);
    });

  const handleAbandonLobby = () =>
    activeMatch &&
    runAction('abandon', async () => {
      await abandonLudoMatch(activeMatch.id, activeMemberId);
      setActiveMatch(null);
      setPlayers([]);
    });

  // Derived UI states
  const mySlot = players.find((p) => p.memberId === activeMemberId) ?? null;
  const readyCount = players.filter((p) => p.readyStatus).length;
  const missingNames = LUDO_TURN_ORDER.filter((mid) => !players.some((p) => p.memberId === mid)).map(
    (mid) => LUDO_PLAYERS[mid].bnName
  );
  const notReadyNames = LUDO_TURN_ORDER.filter((mid) => {
    const p = players.find((s) => s.memberId === mid);
    return p && !p.readyStatus;
  }).map((mid) => LUDO_PLAYERS[mid].bnName);

  const isMyTurn =
    activeMatch?.matchStatus === 'active' && activeMatch.currentPlayerId === activeMemberId && mySlot !== null;
  const canRoll = isMyTurn && activeMatch?.gameState.turnPhase === 'roll' && busyAction === null && isOnline;
  const canMove = isMyTurn && activeMatch?.gameState.turnPhase === 'move' && busyAction === null && isOnline;

  const currentMeta = activeMatch?.currentPlayerId ? LUDO_PLAYERS[activeMatch.currentPlayerId] : LUDO_PLAYERS.abid;
  const lastEvt = activeMatch?.gameState.lastEvent;

  const lastEvtText = useMemo(() => {
    if (!lastEvt || !lastEvt.memberId) return null;
    const who = LUDO_PLAYERS[lastEvt.memberId].bnName;
    switch (lastEvt.type) {
      case 'match_started':
        return 'ম্যাচ শুরু হয়েছে! প্রথমে আবিদের পালা।';
      case 'dice_rolled':
        return `${who} ছক্কায় ${lastEvt.dice} ফেলেছে — ঘুঁটি বাছাই করুন।`;
      case 'turn_passed':
        return `${who} ${lastEvt.dice} ফেলেছে — বৈধ চাল না থাকায় পালা পরিবর্তন।`;
      case 'three_sixes':
        return `${who} টানা ৩টি ৬ ফেলেছে — পালা বাতিল!`;
      case 'token_entered':
        return `${who} ঘর থেকে একটি ঘুঁটি বের করেছে!`;
      case 'token_captured':
        return `💥 ${who} প্রতিপক্ষের ঘুঁটি কেটে বাড়ি পাঠিয়ে দিয়েছে! বোনাস চাল!`;
      case 'token_finished':
        return `🎉 ${who}-এর একটি ঘুঁটি ঘরে পৌঁছেছে! বোনাস চাল!`;
      case 'turn_timeout':
        return `⏱️ ${who}-এর সময় শেষ — পরবর্তী বন্ধুর পালা।`;
      default:
        return null;
    }
  }, [lastEvt]);

  if (loading) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-400 mx-auto" />
        <p className="text-sm text-slate-300">প্রাইভেট লুডো রুমে সংযোগ হচ্ছে…</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Header Card */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 border border-white/12 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-rose-500 via-amber-400 to-emerald-500 flex items-center justify-center shadow-lg">
            <Dices className="h-6 w-6 text-slate-950" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#18211E] tracking-tight flex items-center gap-2">
              🎲 ট্রিপমেট লুডো
              {activeMatch?.gameMode === 'quick' && (
                <span className="rounded-full bg-amber-400/20 border border-amber-300/40 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  দ্রুত মোড
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-400">
              শুধু আবিদ, ফারদিন, নেহা ও মিম্মার প্রাইভেট ৪-প্লেয়ার রুম · সার্ভার-সুরক্ষিত ছক্কা
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold ${
              isOnline && !reconnecting
                ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
            }`}
          >
            {isOnline && !reconnecting ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {isOnline && !reconnecting ? 'লাইভ' : 'পুনঃসংযোগ হচ্ছে…'}
          </span>
          <button
            type="button"
            onClick={() => loadRoom(true)}
            className="rounded-full border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] p-1.5 text-slate-300 cursor-pointer"
            aria-label="রিফ্রেশ"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Reconnection Alert */}
      {reconnecting && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs text-amber-100 flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-amber-300 shrink-0" />
          <span>লুডো রুমে পুনরায় সংযোগ হচ্ছে… ম্যাচের কোনো অগ্রগতি হারাবে না।</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-100 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => loadRoom()}
            className="rounded-lg bg-rose-400/20 px-2.5 py-1 font-semibold hover:bg-rose-400/30 cursor-pointer"
          >
            আবার চেষ্টা
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'play', label: 'খেলুন', icon: Dices },
            { id: 'rules', label: 'নিয়মাবলী', icon: BookOpen },
            { id: 'history', label: 'ম্যাচ হিস্টোরি', icon: History },
            { id: 'stats', label: 'পরিসংখ্যান', icon: Trophy },
            { id: 'settings', label: 'সেটিংস', icon: Settings2 }
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'border-cyan-400/45 bg-cyan-500/20 text-cyan-100'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* WINNER CELEBRATION OVERLAY / BANNER */}
      <AnimatePresence>
        {finishedBannerMatch && finishedBannerMatch.winnerId && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            className="glass-card rounded-3xl p-6 border border-amber-400/50 bg-gradient-to-br from-amber-500/15 via-slate-900/90 to-rose-500/15 text-center space-y-4 shadow-2xl"
          >
            <div className="flex justify-center">
              <div className="relative">
                <Avatar member={getMemberObj(finishedBannerMatch.winnerId)} size="lg" />
                <Crown className="h-7 w-7 text-amber-300 absolute -top-4 left-1/2 -translate-x-1/2 drop-shadow" />
              </div>
            </div>
            <div>
              <p className="text-xs font-bold tracking-widest text-amber-300">🏆 বিজয়ী উদযাপন</p>
              <h3 className="mt-1 font-display text-2xl font-extrabold text-[#18211E]">
                {LUDO_PLAYERS[finishedBannerMatch.winnerId].bnName} জিতে গেছে!
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                মোড: {finishedBannerMatch.gameMode === 'quick' ? 'দ্রুত লুডো' : 'ক্লাসিক লুডো'} · সময়:{' '}
                {formatDuration(finishedBannerMatch.startedAt, finishedBannerMatch.finishedAt)} · মোট চাল:{' '}
                {finishedBannerMatch.gameState.moveCount}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-lg mx-auto">
              {(finishedBannerMatch.gameState.rankings.length > 0
                ? finishedBannerMatch.gameState.rankings
                : LUDO_TURN_ORDER
              ).map((mid, idx) => {
                const fin = finishedBannerMatch.gameState.tokens[mid].filter((p) => p === FINISH_PROGRESS).length;
                return (
                  <div
                    key={mid}
                    className="rounded-2xl bg-white/[0.05] border border-white/10 p-2.5 text-center"
                  >
                    <p className="text-[11px] font-bold text-amber-300">#{idx + 1}</p>
                    <p className="text-xs font-bold text-[#18211E] mt-0.5">{LUDO_PLAYERS[mid].bnName}</p>
                    <p className="text-[10px] text-slate-400">
                      ঘরে: {fin}/{finishedBannerMatch.gameState.winTargetTokens}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setFinishedBannerMatch(null);
                  handleCreateMatch();
                }}
                className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                আবার খেলুন
              </button>
              <button
                type="button"
                onClick={() => setFinishedBannerMatch(null)}
                className="rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-4 py-2.5 text-xs font-semibold text-[#18211E] cursor-pointer"
              >
                লবিতে ফিরুন
              </button>
              <button
                type="button"
                onClick={() => {
                  setFinishedBannerMatch(null);
                  setTab('history');
                }}
                className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-200 cursor-pointer"
              >
                ম্যাচ হিস্টোরি
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== TAB 1: PLAY (LOBBY OR ACTIVE GAME) ==================== */}
      {tab === 'play' && (
        <>
          {/* NO MATCH OR WAITING LOBBY */}
          {(!activeMatch || activeMatch.matchStatus === 'waiting') && (
            <div className="glass-card rounded-3xl p-5 sm:p-6 border border-white/12 space-y-5">
              {/* Mode Picker */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-300">গেম মোড নির্বাচন করুন</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleChangeMode('classic')}
                    disabled={activeMatch?.matchStatus === 'waiting' && activeMatch.hostMemberId !== activeMemberId}
                    className={`rounded-2xl border p-4 text-left transition cursor-pointer disabled:opacity-70 ${
                      selectedMode === 'classic'
                        ? 'border-cyan-400/60 bg-cyan-500/15 shadow-lg shadow-cyan-500/10'
                        : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-[#18211E]">👑 ক্লাসিক লুডো</span>
                      <span className="text-[10px] font-semibold text-cyan-300">৪টি ঘুঁটি ঘরে</span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
                      ট্র্যাডিশনাল নিয়ম: ঘর থেকে বের হতে ৬ লাগবে, সব ৪টি ঘুঁটি ঘরে পৌঁছাতে হবে, ৪৫ সেকেন্ড টাইমার।
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleChangeMode('quick')}
                    disabled={activeMatch?.matchStatus === 'waiting' && activeMatch.hostMemberId !== activeMemberId}
                    className={`rounded-2xl border p-4 text-left transition cursor-pointer disabled:opacity-70 ${
                      selectedMode === 'quick'
                        ? 'border-amber-400/60 bg-amber-500/15 shadow-lg shadow-amber-500/10'
                        : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-[#18211E] flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5 text-amber-300" />
                        দ্রুত লুডো (Quick)
                      </span>
                      <span className="text-[10px] font-semibold text-amber-300">২টি ঘুঁটি ঘরে</span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
                      দ্রুত ম্যাচ: শুরুতে ২টি ঘুঁটি স্টার্টে, ১ বা ৬-এ বের হয়, যে আগে ২টি ঘুঁটি ঘরে নেবে সে জিতবে (২০ সেকেন্ড টাইমার)।
                    </p>
                  </button>
                </div>
              </div>

              {/* 4 Authorized Player Cards */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-cyan-300" />
                    অনুমোদিত ৪ জন খেলোয়াড় ({players.length}/4 জয়েন · {readyCount}/4 রেডি)
                  </p>
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300 font-semibold">
                    <ShieldCheck className="h-3 w-3" /> প্রাইভেট রুম
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {LUDO_TURN_ORDER.map((mid) => {
                    const meta = LUDO_PLAYERS[mid];
                    const slot = players.find((p) => p.memberId === mid);
                    const conn = getEffectiveConnStatus(slot);
                    const member = getMemberObj(mid);
                    const isMe = mid === activeMemberId;
                    return (
                      <div
                        key={mid}
                        className={`rounded-2xl border p-3.5 flex flex-col items-center text-center gap-2 transition ${
                          slot?.readyStatus
                            ? 'border-emerald-400/45 bg-emerald-500/10'
                            : isMe
                            ? 'border-cyan-400/45 bg-cyan-500/10'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div className="relative">
                          <Avatar member={member} size="md" />
                          <span
                            className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-slate-900"
                            style={{ backgroundColor: meta.hex }}
                            title={meta.color}
                          />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#18211E] flex items-center justify-center gap-1">
                            {meta.bnName}
                            {activeMatch?.hostMemberId === mid && (
                              <Crown className="h-3 w-3 text-amber-300" />
                            )}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {meta.color.toUpperCase()} · {meta.boardPosition}
                          </p>
                        </div>

                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              conn === 'online'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : conn === 'reconnecting'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-white/10 text-slate-400'
                            }`}
                          >
                            {conn === 'online'
                              ? '● অনলাইন'
                              : conn === 'reconnecting'
                              ? '◌ পুনঃসংযোগ'
                              : conn === 'offline'
                              ? '○ অফলাইন'
                              : 'অপেক্ষায়'}
                          </span>
                          {slot ? (
                            <span
                              className={`text-[10px] font-bold flex items-center gap-1 ${
                                slot.readyStatus ? 'text-emerald-300' : 'text-amber-300'
                              }`}
                            >
                              {slot.readyStatus ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" /> রেডি
                                </>
                              ) : (
                                'রেডি নয়'
                              )}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500">জয়েন করেনি</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Waiting Message */}
              {activeMatch?.matchStatus === 'waiting' && (missingNames.length > 0 || notReadyNames.length > 0) && (
                <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 text-center">
                  {missingNames.length > 0
                    ? `${missingNames.join(', ')} জয়েন করার অপেক্ষায়…`
                    : `${notReadyNames.join(', ')}-এর রেডি হওয়ার অপেক্ষায়…`}
                </div>
              )}

              {/* Lobby Actions */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {!activeMatch ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleCreateMatch}
                    className="gradient-accent-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === 'create' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                    নতুন প্রাইভেট লবি তৈরি করুন
                  </button>
                ) : !mySlot ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleJoinMatch}
                    className="gradient-accent-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === 'join' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
                    {LUDO_PLAYERS[activeMemberId].bnName} হিসেবে জয়েন করুন
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={handleToggleReady}
                      className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-3 text-sm font-bold transition cursor-pointer ${
                        mySlot.readyStatus
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                          : 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {mySlot.readyStatus ? 'রেডি (বাতিল করুন)' : 'আমি রেডি!'}
                    </button>

                    {activeMatch.hostMemberId === activeMemberId && (
                      <button
                        type="button"
                        disabled={readyCount !== 4 || busyAction !== null}
                        onClick={handleStartMatch}
                        className="gradient-accent-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {busyAction === 'start' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                        ম্যাচ শুরু করুন ({readyCount}/4)
                      </button>
                    )}

                    {activeMatch.hostMemberId === activeMemberId && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleAbandonLobby}
                        className="rounded-2xl border border-white/15 bg-white/[0.04] hover:bg-rose-500/20 px-4 py-3 text-xs font-semibold text-slate-300 cursor-pointer"
                      >
                        লবি বন্ধ করুন
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ACTIVE GAME */}
          {activeMatch && activeMatch.matchStatus === 'active' && (
            <div className="space-y-4">
              {/* Prominent Turn Indicator + Timer */}
              <div
                className="glass-card rounded-2xl p-3.5 sm:p-4 border flex flex-wrap items-center justify-between gap-3"
                style={{ borderColor: `${currentMeta.hex}66` }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 shadow-lg"
                    style={{ backgroundColor: currentMeta.hex }}
                  >
                    <Dices className="h-5 w-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-extrabold text-[#18211E] truncate">
                      {isMyTurn ? `🎲 তোমার পালা, ${currentMeta.bnName}!` : `${currentMeta.bnName}-এর অপেক্ষায়…`}
                    </p>
                    <p className="text-[11px] text-slate-300 truncate">
                      {activeMatch.gameState.turnPhase === 'roll'
                        ? isMyTurn
                          ? 'ছক্কা চালুন'
                          : 'ছক্কা চালার অপেক্ষায়'
                        : isMyTurn
                        ? 'একটি উজ্জ্বল ঘুঁটিতে ট্যাপ করুন'
                        : 'ঘুঁটি চালার অপেক্ষায়'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold tabular-nums-bdt ${
                      secondsLeft <= 7
                        ? 'border-rose-400/50 bg-rose-500/20 text-rose-200 animate-pulse'
                        : 'border-[#E4E2DA] bg-[#F8F7F3] text-[#18211E]'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {secondsLeft}s
                  </span>
                </div>
              </div>

              {/* Floating Emote Banner */}
              <AnimatePresence>
                {floatingEmote && (
                  <motion.div
                    key={floatingEmote.seq}
                    initial={{ opacity: 0, y: -12, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -12, scale: 0.9 }}
                    className="rounded-2xl border border-violet-400/40 bg-violet-500/20 px-4 py-2 text-center text-sm font-bold text-[#18211E] flex items-center justify-center gap-2"
                  >
                    <span className="text-xl">{floatingEmote.emoji}</span>
                    <span>
                      {LUDO_PLAYERS[floatingEmote.memberId].bnName}: {floatingEmote.text}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Main Responsive Board */}
              <LudoBoardView
                gameState={activeMatch.gameState}
                gameMode={activeMatch.gameMode}
                currentPlayerId={activeMatch.currentPlayerId}
                myMemberId={activeMemberId}
                players={players}
                canMoveTokens={canMove}
                tokenAnimation={settings.tokenAnimation}
                reducedMotion={settings.reducedMotion}
                onTokenClick={handleMoveToken}
              />

              {/* Synchronized Dice + Event Status Bar */}
              <div className="glass-card rounded-3xl p-4 border border-white/12 flex flex-wrap items-center justify-between gap-4">
                <div className="flex-1 min-w-[180px] space-y-1.5">
                  {lastEvtText && (
                    <p className="text-xs font-semibold text-cyan-100 leading-snug">{lastEvtText}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-400">
                    <span>চাল #{activeMatch.gameState.moveCount}</span>
                    <span>·</span>
                    <span>লক্ষ্য: {activeMatch.gameState.winTargetTokens}টি ঘুঁটি ঘরে</span>
                    {activeMatch.gameState.consecutiveSixes > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-amber-300 font-bold">
                          টানা ৬: {activeMatch.gameState.consecutiveSixes}/3
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <LudoDice
                    value={activeMatch.gameState.diceValue}
                    diceSeq={activeMatch.gameState.diceSeq}
                    rolling={busyAction === 'roll'}
                    canRoll={canRoll}
                    accentHex={LUDO_PLAYERS[activeMemberId].hex}
                    animateEnabled={settings.diceAnimation && !settings.reducedMotion}
                    onRoll={handleRollDice}
                  />
                </div>
              </div>

              {/* Quick Token Choice Pills (helps easy thumb taps on mobile when multiple legal moves) */}
              {canMove && activeMatch.gameState.legalTokenIndices.length > 0 && (
                <div className="glass-card rounded-2xl p-3 border border-cyan-400/35 flex flex-wrap items-center justify-center gap-2">
                  <span className="text-xs font-bold text-cyan-200 mr-1">ঘুঁটি বাছাই করুন:</span>
                  {activeMatch.gameState.legalTokenIndices.map((idx) => {
                    const pos = activeMatch.gameState.tokens[activeMemberId][idx];
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleMoveToken(idx)}
                        disabled={busyAction !== null}
                        className="rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold text-[#18211E] cursor-pointer"
                      >
                        ঘুঁটি #{idx + 1} ({pos === -1 ? 'বাড়ি থেকে বের' : `ধাপ ${pos}→${pos + (activeMatch.gameState.diceValue ?? 0)}`})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Private In-Game Reactions / Emotes */}
              {mySlot && (
                <div className="glass-card rounded-2xl p-3 border border-white/10">
                  <p className="text-[10px] font-bold text-slate-400 mb-2">দ্রুত রিয়্যাকশন (শুধু ৪ বন্ধুর জন্য)</p>
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {LUDO_PRESET_EMOTES.map((em) => (
                      <button
                        key={em.id}
                        type="button"
                        onClick={() => handleSendEmote(em.emoji, em.label)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 cursor-pointer"
                      >
                        <span>{em.emoji}</span>
                        <span>{em.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Mini Player Status Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {LUDO_TURN_ORDER.map((mid) => {
                  const meta = LUDO_PLAYERS[mid];
                  const slot = players.find((p) => p.memberId === mid);
                  const conn = getEffectiveConnStatus(slot);
                  const fin = activeMatch.gameState.tokens[mid].filter((p) => p === FINISH_PROGRESS).length;
                  const caps = activeMatch.gameState.capturesByMember?.[mid] ?? 0;
                  return (
                    <div
                      key={mid}
                      className={`rounded-2xl border p-2.5 flex items-center gap-2 ${
                        activeMatch.currentPlayerId === mid
                          ? 'bg-white/[0.08] border-white/30'
                          : 'bg-white/[0.03] border-white/10'
                      }`}
                    >
                      <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: meta.hex }} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#18211E] truncate">{meta.bnName}</p>
                        <p className="text-[10px] text-slate-400">
                          ঘরে {fin}/{activeMatch.gameState.winTargetTokens} · কাট {caps}
                        </p>
                      </div>
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          conn === 'online' ? 'bg-emerald-400' : conn === 'reconnecting' ? 'bg-amber-400' : 'bg-slate-500'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* ==================== TAB 2: RULES ==================== */}
      {tab === 'rules' && (
        <div className="glass-card rounded-3xl p-5 sm:p-6 border border-white/12 space-y-4 text-xs text-slate-200">
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <BookOpen className="h-4.5 w-4.5 text-cyan-300" />
            ক্লাসিক ও দ্রুত লুডো মোডের নিয়মাবলী
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2 pr-3">বিষয়</th>
                  <th className="py-2 pr-3 text-cyan-300">ক্লাসিক মোড</th>
                  <th className="py-2 text-amber-300">দ্রুত মোড (Quick)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                <tr>
                  <td className="py-2 pr-3 font-semibold">শুরুর অবস্থান</td>
                  <td className="py-2 pr-3">৪টি ঘুঁটিই বাড়িতে</td>
                  <td className="py-2">২টি ঘুঁটি স্টার্টে, ২টি বাড়িতে</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-semibold">বাড়ি থেকে বের হওয়া</td>
                  <td className="py-2 pr-3">শুধু ৬ পড়লে</td>
                  <td className="py-2">১ অথবা ৬ পড়লে</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-semibold">জেতার শর্ত</td>
                  <td className="py-2 pr-3">৪টি ঘুঁটিই ঘরে</td>
                  <td className="py-2">আগে ২টি ঘুঁটি ঘরে</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-semibold">টার্ন টাইমার</td>
                  <td className="py-2 pr-3">{settings.turnTimerClassic} সেকেন্ড</td>
                  <td className="py-2">{settings.turnTimerQuick} সেকেন্ড</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-semibold">বোনাস চাল</td>
                  <td className="py-2 pr-3" colSpan={2}>৬ পড়লে, প্রতিপক্ষের ঘুঁটি কাটলে বা ঘুঁটি ঘরে পৌঁছালে ১টি বোনাস চাল। টানা ৩টি ৬ পড়লে পালা বাতিল।</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-semibold">নিরাপদ ঘর (Safe)</td>
                  <td className="py-2 pr-3" colSpan={2}>৪টি স্টার্ট ঘর ও ৪টি স্টার ঘর (মোট ৮টি) এবং পুরো রঙিন ফিনিশিং লেন।</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-semibold">ছক্কা ও নিরাপত্তা</td>
                  <td className="py-2 pr-3" colSpan={2}>১০০% সার্ভার-নিয়ন্ত্রিত ক্রিপ্টোগ্রাফিক ছক্কা (pgcrypto)। কোনো প্রতারণা বা অবৈধ চাল সম্ভব নয়।</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 space-y-1">
            <p className="font-bold text-[#18211E]">নির্ধারিত বোর্ড পজিশন:</p>
            <p className="text-slate-300">
              🔴 আবিদ (নিচে-ডানে) · 🔵 ফারদিন (উপরে-ডানে) · 🟢 নেহা (উপরে-বামে) · 🟡 মিম্মা (নিচে-বামে)
            </p>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: MATCH HISTORY ==================== */}
      {tab === 'history' && (
        <div className="glass-card rounded-3xl p-5 border border-white/12 space-y-3">
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <History className="h-4.5 w-4.5 text-cyan-300" />
            সম্পন্ন ম্যাচ হিস্টোরি ({history.length})
          </h3>
          {history.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">এখনো কোনো ম্যাচ সম্পন্ন হয়নি। প্রথম ম্যাচ খেলুন!</p>
          ) : (
            <div className="space-y-2.5">
              {history.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-[#18211E] flex items-center gap-1.5">
                      <Crown className="h-3.5 w-3.5 text-amber-300" />
                      বিজয়ী: {m.winnerId ? LUDO_PLAYERS[m.winnerId].bnName : '—'}
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">
                        {m.gameMode === 'quick' ? 'দ্রুত' : 'ক্লাসিক'}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      মোট চাল: {m.gameState.moveCount} · সময়: {formatDuration(m.startedAt, m.finishedAt)}
                    </p>
                  </div>
                  <div className="flex gap-1.5 text-[10px] text-slate-300">
                    {(m.gameState.rankings.length > 0 ? m.gameState.rankings : LUDO_TURN_ORDER).map((mid, i) => (
                      <span key={mid} className="rounded-lg bg-white/[0.05] px-2 py-1">
                        #{i + 1} {LUDO_PLAYERS[mid].bnName} ({getMemberProgressTotal(m.gameState.tokens[mid])})
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: STATISTICS ==================== */}
      {tab === 'stats' && (
        <div className="glass-card rounded-3xl p-5 border border-white/12 space-y-3">
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <Trophy className="h-4.5 w-4.5 text-amber-300" />
            খেলোয়াড়দের পরিসংখ্যান
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {stats.map((s) => {
              const meta = LUDO_PLAYERS[s.memberId];
              return (
                <div
                  key={s.memberId}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 flex items-center gap-3"
                >
                  <Avatar member={getMemberObj(s.memberId)} size="md" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-[#18211E] flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.hex }} />
                        {meta.bnName}
                      </p>
                      <span className="text-xs font-extrabold text-emerald-300">{s.winPercentage}% জয়</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-[10px] text-slate-300">
                      <span>ম্যাচ: <strong>{s.totalMatches}</strong></span>
                      <span>জয়: <strong className="text-emerald-300">{s.totalWins}</strong></span>
                      <span>হার: <strong className="text-rose-300">{s.totalLosses}</strong></span>
                      <span>ক্লাসিক জয়: <strong>{s.classicWins}</strong></span>
                      <span>দ্রুত জয়: <strong>{s.quickWins}</strong></span>
                      <span>ঘুঁটি কাটা: <strong>{s.totalCaptures}</strong></span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: SETTINGS ==================== */}
      {tab === 'settings' && (
        <div className="glass-card rounded-3xl p-5 border border-white/12 space-y-4">
          <h3 className="font-display text-base font-bold text-[#18211E] flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-violet-300" />
            লুডো সেটিংস (মূল অ্যাপের সেটিংস অপরিবর্তিত থাকে)
          </h3>

          <div className="space-y-2.5">
            {(
              [
                { key: 'soundEnabled', label: 'সাউন্ড ইফেক্ট' },
                { key: 'diceAnimation', label: 'ছক্কার অ্যানিমেশন' },
                { key: 'tokenAnimation', label: 'ঘুঁটির অ্যানিমেশন' },
                { key: 'effectsEnabled', label: 'বিজয় ও ক্যাপচার ইফেক্ট' },
                { key: 'reducedMotion', label: 'কম মোশন (Reduced Motion)' }
              ] as const
            ).map((opt) => (
              <label
                key={opt.key}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs font-semibold text-[#18211E] cursor-pointer"
              >
                <span>{opt.label}</span>
                <input
                  type="checkbox"
                  checked={settings[opt.key]}
                  onChange={(e) => updateSettings({ [opt.key]: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            ))}

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <label className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs space-y-1">
                <span className="text-slate-300 font-semibold">ক্লাসিক টার্ন টাইমার (সেকেন্ড)</span>
                <input
                  type="number"
                  min={15}
                  max={120}
                  value={settings.turnTimerClassic}
                  onChange={(e) => updateSettings({ turnTimerClassic: Math.max(15, Math.min(120, Number(e.target.value) || 45)) })}
                  className="w-full rounded-xl bg-[#F8F7F3] border border-white/15 px-3 py-2 text-[#18211E]"
                />
              </label>
              <label className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs space-y-1">
                <span className="text-slate-300 font-semibold">দ্রুত মোড টার্ন টাইমার (সেকেন্ড)</span>
                <input
                  type="number"
                  min={10}
                  max={60}
                  value={settings.turnTimerQuick}
                  onChange={(e) => updateSettings({ turnTimerQuick: Math.max(10, Math.min(60, Number(e.target.value) || 20)) })}
                  className="w-full rounded-xl bg-[#F8F7F3] border border-white/15 px-3 py-2 text-[#18211E]"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

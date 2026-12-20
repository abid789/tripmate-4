import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ActivityItem,
  AppNotification,
  AuditEntry,
  BudgetTarget,
  ChecklistItem,
  Expense,
  ExpenseAttachment,
  FinancialSummary,
  GalleryPhoto,
  GroupPoll,
  ItineraryEvent,
  MapStop,
  Member,
  MemberId,
  NotificationCategory,
  PageId,
  QueuedOperation,
  SettlementRecord,
  SharedLocation,
  SharedNote,
  SyncState,
  TripRoom,
  TripState
} from '../types/tripmate';
import {
  computeExpenseJourneyDetail,
  computeFinancialSummary,
  sortExpensesChronologically,
  upsertSingleMemberContribution
} from '../lib/finance';
import { createId, generateInviteCode, getTourDateISO } from '../lib/format';
import { bnMemberName } from '../lib/i18nBn';
import { loadNotificationPrefs, showNativeNotification } from '../lib/notifications';
import { createInitialTripState, DEFAULT_TRIP_ID } from '../data/seedData';
import { getFirebaseServices, isFirebaseConfigured, signOutFirebase } from '../services/firebase';
import { ensureSupabaseSession, isSupabaseConfigured } from '../services/supabase';
import {
  executeSupabaseOperation,
  fetchSupabaseTripState,
  joinOrCreateSupabaseTrip,
  seedMissingSupabaseEntities,
  subscribeToSupabaseTrip
} from '../services/supabaseRepo';
import {
  createOrSeedCloudTrip,
  executeCloudOperation,
  joinCloudTripByInviteCode,
  subscribeToCloudTrip
} from '../services/firestoreRepo';
import {
  createSyncChannel,
  deleteQueueOperation,
  getMeta,
  loadQueueFromIDB,
  loadTripStateFromIDB,
  putQueueOperation,
  saveTripStateToIDB,
  setMeta,
  type SyncBroadcastMessage
} from '../services/localDb';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

interface TripContextValue {
  state: TripState;
  summary: FinancialSummary;
  journeyExpenses: Expense[];
  selectedExpenseId: string | null;
  openExpenseDetail: (expenseId: string) => void;
  submitMemberContribution: (
    expenseId: string,
    targetMemberId: MemberId,
    amountPoisha: number,
    options?: { allowAdminOverride?: boolean }
  ) => Promise<void>;
  activeMemberId: MemberId;
  activeMember: Member;
  setActiveMemberId: (id: MemberId) => void;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  selectedMemberView: MemberId;
  setSelectedMemberView: (id: MemberId) => void;
  editingExpense: Expense | null;
  isExpenseModalOpen: boolean;
  openAddExpenseModal: (prefill?: Partial<Expense>) => void;
  openEditExpenseModal: (expense: Expense) => void;
  closeExpenseModal: () => void;
  expenseModalPrefill: Partial<Expense> | null;
  isOnline: boolean;
  syncMode: 'cloud' | 'local';
  isCloudConfigured: boolean;
  authUser: User | null;
  lastSyncedAt: string | null;
  pendingQueue: QueuedOperation[];
  isSyncing: boolean;
  cloudError: string | null;
  hasEnteredApp: boolean;
  enterApp: (target?: PageId) => void;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  // Data actions
  upsertExpense: (expense: Expense, auditSummary?: string) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  upsertSettlement: (record: SettlementRecord, auditSummary?: string) => Promise<void>;
  upsertItineraryEvent: (event: ItineraryEvent) => Promise<void>;
  updateTripSettings: (patch: Partial<TripRoom>) => Promise<void>;
  updateTourMonthYear: (year: number, month: number) => Promise<void>;
  updateBudgetTargets: (targets: BudgetTarget[]) => Promise<void>;
  updateMapStop: (stop: MapStop) => Promise<void>;
  upsertNote: (note: SharedNote) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  upsertChecklistItem: (item: ChecklistItem) => Promise<void>;
  deleteChecklistItem: (itemId: string) => Promise<void>;
  upsertGalleryPhoto: (photo: GalleryPhoto) => Promise<void>;
  deleteGalleryPhoto: (photoId: string) => Promise<void>;
  toggleGalleryReaction: (photoId: string, emoji: string) => Promise<void>;
  upsertAttachment: (att: ExpenseAttachment) => Promise<void>;
  deleteAttachment: (attId: string) => Promise<void>;
  upsertPoll: (poll: GroupPoll) => Promise<void>;
  castPollVote: (pollId: string, optionId: string) => Promise<void>;
  deletePoll: (pollId: string) => Promise<void>;
  upsertLocation: (loc: SharedLocation) => Promise<void>;
  stopSharingLocation: (memberId?: MemberId) => Promise<void>;
  sendReminderNotification: (targetMemberId: MemberId, expenseId: string, expenseTitle: string) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  retrySyncQueue: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  importTripStateJson: (rawJson: string) => Promise<void>;
  createCloudTripRoom: (roomName?: string) => Promise<void>;
  joinTripRoomByCode: (code: string, memberId: MemberId) => Promise<void>;
  signOutUser: () => Promise<void>;
  getMemberName: (id: MemberId) => string;
  getMember: (id: MemberId) => Member;
}

const TripContext = createContext<TripContextValue | null>(null);

export function TripProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<TripState>(() => createInitialTripState());
  const [hydrated, setHydrated] = useState(false);
  const [activeMemberId, setActiveMemberIdState] = useState<MemberId>('abid');
  const [activePage, setActivePage] = useState<PageId>('splash');
  const [selectedMemberView, setSelectedMemberView] = useState<MemberId>('abid');
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>('plan-d1-hanif');
  const [hasEnteredApp, setHasEnteredApp] = useState(false);

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expenseModalPrefill, setExpenseModalPrefill] = useState<Partial<Expense> | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [pendingQueue, setPendingQueue] = useState<QueuedOperation[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [activeTripId, setActiveTripId] = useState<string>(DEFAULT_TRIP_ID);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const tabSenderIdRef = useRef(createId('tab'));
  const channelRef = useRef<BroadcastChannel | null>(null);
  const [supabaseReady, setSupabaseReady] = useState(false);
  const useSupabase = isSupabaseConfigured;
  const syncMode: 'cloud' | 'local' = (useSupabase && supabaseReady) || (isFirebaseConfigured && authUser) ? 'cloud' : 'local';

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = createId('toast');
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // 1. Hydrate from IndexedDB on startup (NOT localStorage as primary DB!)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const storedTripId = (await getMeta<string>('activeTripId')) ?? DEFAULT_TRIP_ID;
        const storedMember = (await getMeta<MemberId>('activeMemberId')) ?? 'abid';
        const storedEntered = (await getMeta<boolean>('hasEnteredApp')) ?? false;
        const saved = await loadTripStateFromIDB(storedTripId);
        const queue = await loadQueueFromIDB();

        if (!active) return;

        setActiveTripId(storedTripId);
        setActiveMemberIdState(storedMember);
        setSelectedMemberView(storedMember);
        setPendingQueue(queue);

        if (saved) {
          // Non-destructive hydration: preserve all existing saved data & default new optional slices cleanly
          setState({
            ...saved,
            attachments: saved.attachments ?? [],
            polls: saved.polls ?? [],
            locations: saved.locations ?? [],
            notifications: saved.notifications ?? []
          });
        } else {
          const seed = createInitialTripState();
          setState(seed);
          await saveTripStateToIDB(seed);
        }

        if (storedEntered) {
          setHasEnteredApp(true);
          setActivePage('home');
        }
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        console.error('Failed to hydrate IndexedDB:', err);
      } finally {
        if (active) setHydrated(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // 2. Listen for browser online / offline events
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      pushToast({ title: 'ইন্টারনেট ফিরে এসেছে', description: 'বাকি থাকা পরিবর্তনগুলো সিঙ্ক করা হচ্ছে।', tone: 'success' });
    };
    const onOffline = () => {
      setIsOnline(false);
      pushToast({ title: 'আপনি অফলাইনে আছেন', description: 'হিসাব ফোনে সেভ থাকবে, নেট আসতেই অটো সিঙ্ক হবে।', tone: 'warning' });
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [pushToast]);

  // 3. Multi-tab BroadcastChannel live sync for Local Sandbox testing across 4 sessions
  useEffect(() => {
    const ch = createSyncChannel();
    channelRef.current = ch;
    if (!ch) return;

    ch.onmessage = (event: MessageEvent<SyncBroadcastMessage>) => {
      const msg = event.data;
      if (!msg || msg.senderId === tabSenderIdRef.current) return;
      if (msg.type === 'STATE_UPDATED' && msg.tripId === activeTripId && syncMode === 'local') {
        setState(msg.state);
        setLastSyncedAt(msg.timestamp);
      }
    };

    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, [activeTripId, syncMode]);

  // 4. Optional Firebase Auth listener
  useEffect(() => {
    const svc = getFirebaseServices();
    if (!svc) return;
    return onAuthStateChanged(svc.auth, (user) => {
      setAuthUser(user);
    });
  }, []);

  // 4b. Auto-connect Supabase Free Real-Time Cloud Sync (zero-password anonymous JWT + RLS)
  useEffect(() => {
    if (!useSupabase || !hydrated) return;
    let cancelled = false;
    let unsub: (() => void) | null = null;

    (async () => {
      try {
        const user = await ensureSupabaseSession();
        if (!user || cancelled) return;

        // Allow URL deep-link ?room=CODE or default room TM4-COXS
        const urlRoom = new URLSearchParams(window.location.search).get('room') || new URLSearchParams(window.location.search).get('join');
        const inviteCode = (urlRoom || state.trip.inviteCode || 'TM4-COXS').trim().toUpperCase();

        const { tripId } = await joinOrCreateSupabaseTrip(inviteCode, activeMemberId, state, user.id);
        if (cancelled) return;

        setActiveTripId(tripId);
        await setMeta('activeTripId', tripId);

        const remoteState = await fetchSupabaseTripState(tripId);
        if (cancelled) return;
        if (remoteState?.trip) {
          // If the remote room has no expenses yet (first real device connecting), upload local state seamlessly!
          if (!remoteState.expenses || remoteState.expenses.length === 0) {
            await seedMissingSupabaseEntities(tripId, state, activeMemberId).catch(() => {});
          }
          setState((prev) => ({
            ...prev,
            trip: remoteState.trip!,
            members: remoteState.members && remoteState.members.length > 0 ? remoteState.members : prev.members,
            expenses: remoteState.expenses && remoteState.expenses.length > 0 ? remoteState.expenses : prev.expenses,
            settlements: remoteState.settlements ?? prev.settlements,
            itinerary: remoteState.itinerary && remoteState.itinerary.length > 0 ? remoteState.itinerary : prev.itinerary,
            activities: remoteState.activities ?? prev.activities,
            auditLog: remoteState.auditLog ?? prev.auditLog,
            notes: remoteState.notes && remoteState.notes.length > 0 ? remoteState.notes : prev.notes,
            checklist: remoteState.checklist && remoteState.checklist.length > 0 ? remoteState.checklist : prev.checklist,
            gallery: remoteState.gallery && remoteState.gallery.length > 0 ? remoteState.gallery : prev.gallery,
            attachments: remoteState.attachments ?? prev.attachments ?? [],
            polls: remoteState.polls ?? prev.polls ?? [],
            locations: remoteState.locations ?? prev.locations ?? [],
            notifications: remoteState.notifications ?? prev.notifications ?? []
          }));
          setLastSyncedAt(new Date().toISOString());
        }

        unsub = subscribeToSupabaseTrip(tripId, {
          onTripUpdate: (trip) => {
            setState((prev) => ({ ...prev, trip }));
            setLastSyncedAt(new Date().toISOString());
          },
          onEntityChange: (event, entityType, entityId, payload) => {
            setLastSyncedAt(new Date().toISOString());
            setState((prev) => {
              const mergeList = <T extends { id: string }>(list: T[]): T[] => {
                if (event === 'DELETE') return list.filter((i) => i.id !== entityId);
                const item = payload as T;
                const exists = list.some((i) => i.id === entityId);
                return exists ? list.map((i) => (i.id === entityId ? item : i)) : [item, ...list];
              };
              switch (entityType) {
                case 'member': return { ...prev, members: mergeList(prev.members) };
                case 'expense': return { ...prev, expenses: mergeList(prev.expenses) };
                case 'settlement': return { ...prev, settlements: mergeList(prev.settlements) };
                case 'itinerary': return { ...prev, itinerary: mergeList(prev.itinerary) };
                case 'activity':
                  return {
                    ...prev,
                    activities: mergeList(prev.activities).sort((a, b) => b.timestamp.localeCompare(a.timestamp))
                  };
                case 'audit':
                  return {
                    ...prev,
                    auditLog: mergeList(prev.auditLog).sort((a, b) => b.timestamp.localeCompare(a.timestamp))
                  };
                case 'note':
                  return {
                    ...prev,
                    notes: mergeList(prev.notes).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))
                  };
                case 'checklist': return { ...prev, checklist: mergeList(prev.checklist) };
                case 'gallery':
                  return {
                    ...prev,
                    gallery: mergeList(prev.gallery).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  };
                case 'attachment':
                  return {
                    ...prev,
                    attachments: mergeList(prev.attachments ?? [])
                  };
                case 'poll':
                  return {
                    ...prev,
                    polls: mergeList(prev.polls ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  };
                case 'location':
                  return {
                    ...prev,
                    locations: mergeList(prev.locations ?? [])
                  };
                case 'notification': {
                  if (event !== 'DELETE' && payload) {
                    const incoming = payload as AppNotification;
                    const alreadyExists = (prev.notifications ?? []).some(
                      (n) => n.id === incoming.id || (Boolean(incoming.eventId) && n.eventId === incoming.eventId)
                    );
                    if (!alreadyExists && incoming.createdBy !== activeMemberId) {
                      const prefs = loadNotificationPrefs(activeMemberId);
                      const cat = incoming.category ?? 'reminder';
                      if (prefs.categories[cat]) {
                        pushToast({ title: incoming.title, description: incoming.body, tone: 'info' });
                        if (prefs.browserAlertsEnabled) {
                          void showNativeNotification(incoming);
                        }
                      }
                    }
                  }
                  return {
                    ...prev,
                    notifications: mergeList(prev.notifications ?? [])
                      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                      .slice(0, 60)
                  };
                }
                default: return prev;
              }
            });
          }
        });

        setSupabaseReady(true);
        setCloudError(null);
      } catch (err) {
        console.error('Supabase live sync error:', err);
        setCloudError(err instanceof Error ? err.message : 'Cloud sync connection failed');
      }
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [useSupabase, hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  // 5. Real-time Firestore subscription when signed in & configured
  useEffect(() => {
    if (useSupabase || syncMode !== 'cloud' || !activeTripId) return;
    setCloudError(null);

    const unsub = subscribeToCloudTrip(activeTripId, {
      onTrip: (trip) => setState((prev) => ({ ...prev, trip })),
      onMembers: (members) => {
        if (members.length > 0) setState((prev) => ({ ...prev, members }));
      },
      onExpenses: (expenses) =>
        setState((prev) => ({
          ...prev,
          expenses: [...expenses].sort((a, b) => a.dayNumber - b.dayNumber || a.createdAt.localeCompare(b.createdAt))
        })),
      onSettlements: (settlements) => setState((prev) => ({ ...prev, settlements })),
      onItinerary: (itinerary) => {
        if (itinerary.length > 0) {
          setState((prev) => ({
            ...prev,
            itinerary: [...itinerary].sort((a, b) => a.dayNumber - b.dayNumber || a.startTime.localeCompare(b.startTime))
          }));
        }
      },
      onActivities: (activities) => setState((prev) => ({ ...prev, activities })),
      onAuditLog: (auditLog) => setState((prev) => ({ ...prev, auditLog })),
      onNotes: (notes) => setState((prev) => ({ ...prev, notes })),
      onChecklist: (checklist) => setState((prev) => ({ ...prev, checklist })),
      onGallery: (gallery) => setState((prev) => ({ ...prev, gallery })),
      onSyncMeta: (fromCache, hasPending) => {
        if (!fromCache && !hasPending) {
          setLastSyncedAt(new Date().toISOString());
        }
      },
      onError: (err) => {
        console.error('Firestore subscription error:', err);
        if (String(err.message).toLowerCase().includes('permission')) {
          setCloudError('Sign in and join this trip room with your invite code to sync.');
        } else {
          setCloudError(err.message);
        }
      }
    });

    return () => unsub();
  }, [syncMode, activeTripId]);

  // Persist local IndexedDB cache whenever state changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveTripStateToIDB(state).catch(() => {});
  }, [state, hydrated]);

  // Replay pending offline queue when online & in cloud mode
  const flushQueue = useCallback(async () => {
    if (!isOnline || syncMode !== 'cloud' || isSyncing) return;
    const queue = await loadQueueFromIDB();
    if (queue.length === 0) {
      setPendingQueue([]);
      return;
    }

    setIsSyncing(true);
    let syncedCount = 0;
    let failedCount = 0;

    for (const op of queue) {
      try {
        if (useSupabase) {
          await executeSupabaseOperation(activeTripId, op, activeMemberId);
        } else {
          await executeCloudOperation(activeTripId, op);
        }
        await deleteQueueOperation(op.id);
        syncedCount++;
      } catch (err) {
        failedCount++;
        const updatedOp: QueuedOperation = {
          ...op,
          status: 'failed',
          attempts: op.attempts + 1,
          lastError: err instanceof Error ? err.message : 'Sync failed'
        };
        await putQueueOperation(updatedOp);
      }
    }

    const remaining = await loadQueueFromIDB();
    setPendingQueue(remaining);
    setIsSyncing(false);

    if (syncedCount > 0) {
      setLastSyncedAt(new Date().toISOString());
      pushToast({
        title: `Synchronized ${syncedCount} change${syncedCount > 1 ? 's' : ''}`,
        description: 'All devices are up to date.',
        tone: 'success'
      });
    }
    if (failedCount > 0) {
      pushToast({
        title: `${failedCount} change${failedCount > 1 ? 's' : ''} need attention`,
        description: 'Check Settings → Offline Queue to retry.',
        tone: 'error'
      });
    }
  }, [activeTripId, isOnline, isSyncing, pushToast, syncMode]);

  useEffect(() => {
    if (isOnline && syncMode === 'cloud' && pendingQueue.length > 0) {
      flushQueue();
    }
  }, [isOnline, syncMode, pendingQueue.length, flushQueue]);

  // Broadcast helper for local multi-tab real-time sync
  const broadcastLocalState = useCallback((next: TripState) => {
    const now = new Date().toISOString();
    setLastSyncedAt(now);
    saveTripStateToIDB(next).catch(() => {});
    channelRef.current?.postMessage({
      type: 'STATE_UPDATED',
      tripId: next.trip.id,
      senderId: tabSenderIdRef.current,
      timestamp: now,
      state: next
    } satisfies SyncBroadcastMessage);
  }, []);

  // Commit operation (writes optimistically + persists to IndexedDB + queues/syncs to cloud)
  const commitOperation = useCallback(
    async (op: Omit<QueuedOperation, 'status' | 'attempts' | 'createdAt'>, nextStateUpdater: (prev: TripState) => TripState) => {
      const fullOp: QueuedOperation = {
        ...op,
        status: 'pending',
        attempts: 0,
        createdAt: new Date().toISOString()
      };

      setState((prev) => {
        const next = nextStateUpdater(prev);
        if (syncMode === 'local') {
          broadcastLocalState(next);
        }
        return next;
      });

      if (syncMode === 'cloud') {
        if (!isOnline) {
          await putQueueOperation(fullOp);
          setPendingQueue(await loadQueueFromIDB());
          return;
        }
        try {
          if (useSupabase) {
            await executeSupabaseOperation(activeTripId, fullOp, activeMemberId);
          } else {
            await executeCloudOperation(activeTripId, fullOp);
          }
          setLastSyncedAt(new Date().toISOString());
        } catch (err) {
          await putQueueOperation({
            ...fullOp,
            status: 'failed',
            attempts: 1,
            lastError: err instanceof Error ? err.message : 'Write failed'
          });
          setPendingQueue(await loadQueueFromIDB());
          pushToast({ title: 'Saved offline', description: 'Will retry sync when connection stabilizes.', tone: 'warning' });
        }
      } else if (!isOnline) {
        // Track offline local queue visibly so users can test offline UX cleanly even in Local Sandbox!
        await putQueueOperation(fullOp);
        setPendingQueue(await loadQueueFromIDB());
      }
    },
    [activeTripId, broadcastLocalState, isOnline, pushToast, syncMode]
  );

  // When back online in local mode, flush visual queue cleanly (data already in IDB)
  useEffect(() => {
    if (isOnline && syncMode === 'local' && pendingQueue.length > 0) {
      (async () => {
        const q = await loadQueueFromIDB();
        for (const op of q) {
          await deleteQueueOperation(op.id);
        }
        setPendingQueue([]);
        setLastSyncedAt(new Date().toISOString());
        if (q.length > 0) {
          pushToast({
            title: `Offline queue synced (${q.length})`,
            description: 'Local IndexedDB & open tabs updated with zero duplicates.',
            tone: 'success'
          });
        }
      })();
    }
  }, [isOnline, pendingQueue.length, pushToast, syncMode]);

  const setActiveMemberId = useCallback((id: MemberId) => {
    setActiveMemberIdState(id);
    setSelectedMemberView(id);
    setMeta('activeMemberId', id).catch(() => {});
  }, []);

  const enterApp = useCallback((target: PageId = 'home') => {
    setHasEnteredApp(true);
    setActivePage(target);
    setMeta('hasEnteredApp', true).catch(() => {});
  }, []);

  const appendActivityAndAudit = useCallback(
    (
      action: string,
      detail: string,
      entityType: ActivityItem['entityType'],
      entityId?: string,
      amountPoisha?: number,
      audit?: { entityType: AuditEntry['entityType']; action: AuditEntry['action']; summary: string; previousValue?: string; newValue?: string }
    ) => {
      const now = new Date().toISOString();
      const act: ActivityItem = {
        id: createId('act'),
        tripId: activeTripId,
        operationId: createId('op-act'),
        memberId: activeMemberId,
        action,
        detail,
        entityType,
        entityId,
        amountPoisha,
        timestamp: now
      };
      const aud: AuditEntry | null = audit
        ? {
            id: createId('aud'),
            tripId: activeTripId,
            memberId: activeMemberId,
            entityType: audit.entityType,
            entityId: entityId ?? '',
            action: audit.action,
            summary: audit.summary,
            previousValue: audit.previousValue,
            newValue: audit.newValue,
            timestamp: now
          }
        : null;
      return { act, aud };
    },
    [activeMemberId, activeTripId]
  );

  const writeSideLog = useCallback(
    async (op: QueuedOperation) => {
      if (syncMode !== 'cloud' || !isOnline) return;
      if (useSupabase) {
        await executeSupabaseOperation(activeTripId, op, activeMemberId).catch(() => {});
      } else {
        await executeCloudOperation(activeTripId, op).catch(() => {});
      }
    },
    [activeMemberId, activeTripId, isOnline, syncMode, useSupabase]
  );

  // Event-driven notification emitter (strictly post-save, idempotent, self-suppressed)
  const emitEventNotification = useCallback(
    async (input: {
      category: NotificationCategory;
      eventId: string;
      title: string;
      body: string;
      targetPage: PageId;
      targetExpenseId?: string;
    }) => {
      if ((state.notifications ?? []).some((n) => n.eventId === input.eventId)) return;
      const now = new Date().toISOString();
      const notif: AppNotification = {
        id: createId('notif'),
        tripId: activeTripId,
        category: input.category,
        eventId: input.eventId,
        title: input.title,
        body: input.body,
        targetPage: input.targetPage,
        targetExpenseId: input.targetExpenseId,
        createdBy: activeMemberId,
        readBy: [activeMemberId],
        createdAt: now
      };
      await commitOperation(
        { id: createId('op-notif'), type: 'upsert_notification', payload: notif },
        (prev) => ({ ...prev, notifications: [notif, ...(prev.notifications ?? [])].slice(0, 60) })
      );
    },
    [activeMemberId, activeTripId, commitOperation, state.notifications]
  );

  // --- CRUD Actions ---
  const upsertExpense = useCallback(
    async (expense: Expense, auditSummary?: string) => {
      const exists = state.expenses.find((e) => e.id === expense.id);
      const syncState: SyncState = syncMode === 'cloud' ? (isOnline ? 'synced' : 'pending') : isOnline ? 'local' : 'pending';
      const now = new Date().toISOString();
      const saved: Expense = {
        ...expense,
        tripId: activeTripId,
        operationId: expense.operationId || createId('op-exp'),
        updatedBy: activeMemberId,
        updatedAt: now,
        syncState
      };

      const { act, aud } = appendActivityAndAudit(
        exists ? `Updated "${saved.title}"` : `Added "${saved.title}"`,
        `${saved.status === 'confirmed' ? 'Confirmed actual' : 'Planned'} · ${saved.isShared ? 'Shared ÷4' : 'Personal'}`,
        'expense',
        saved.id,
        saved.groupTotalPoisha,
        {
          entityType: 'expense',
          action: exists ? 'updated' : 'created',
          summary: auditSummary ?? `${exists ? 'Updated' : 'Created'} ${saved.title} (${saved.status})`,
          previousValue: exists ? `${exists.groupTotalPoisha / 100} BDT (${exists.status})` : undefined,
          newValue: `${saved.groupTotalPoisha / 100} BDT (${saved.status})`
        }
      );

      await commitOperation(
        { id: saved.operationId, type: 'upsert_expense', payload: saved },
        (prev) => ({
          ...prev,
          expenses: exists
            ? prev.expenses.map((e) => (e.id === saved.id ? saved : e))
            : [...prev.expenses, saved],
          activities: [act, ...prev.activities],
          auditLog: aud ? [aud, ...prev.auditLog] : prev.auditLog
        })
      );

      if (syncMode === 'cloud' && isOnline) {
        await writeSideLog({ id: act.id, type: 'add_activity', payload: act, status: 'pending', attempts: 0, createdAt: now });
        if (aud) await writeSideLog({ id: aud.id, type: 'add_audit', payload: aud, status: 'pending', attempts: 0, createdAt: now });
      }

      // Event-driven notification (strictly post-save, idempotent, self-suppressed)
      const isContribUpdate = Boolean(auditSummary?.includes('submitted') || auditSummary?.includes('updated'));
      await emitEventNotification({
        category: isContribUpdate ? 'contribution' : 'expense',
        eventId: `exp-${saved.operationId}`,
        title: exists
          ? `${bnMemberName(activeMemberId)} "${saved.title}" আপডেট করেছেন`
          : `${bnMemberName(activeMemberId)} নতুন খরচ যোগ করেছেন`,
        body: auditSummary
          ? auditSummary
          : `${saved.title} — ৳${(saved.groupTotalPoisha / 100).toLocaleString('en-IN')}`,
        targetPage: saved.isShared ? 'expense-detail' : 'expenses',
        targetExpenseId: saved.isShared ? saved.id : undefined
      });

      pushToast({
        title: exists ? 'খরচ আপডেট হয়েছে' : 'খরচ সেভ হয়েছে',
        description: !isOnline ? 'অফলাইনে জমা হয়েছে — নেট এলেই সিঙ্ক হবে।' : saved.title,
        tone: !isOnline ? 'warning' : 'success'
      });
    },
    [activeMemberId, activeTripId, appendActivityAndAudit, commitOperation, emitEventNotification, isOnline, pushToast, state.expenses, syncMode, writeSideLog]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      const target = state.expenses.find((e) => e.id === expenseId);
      if (!target) return;
      const now = new Date().toISOString();
      const { act, aud } = appendActivityAndAudit(
        `Deleted "${target.title}"`,
        `Removed ${target.status} expense record`,
        'expense',
        expenseId,
        target.groupTotalPoisha,
        {
          entityType: 'expense',
          action: 'deleted',
          summary: `Deleted expense "${target.title}" (${target.groupTotalPoisha / 100} BDT)`,
          previousValue: `${target.groupTotalPoisha / 100} BDT (${target.status})`
        }
      );

      await commitOperation(
        { id: createId('op-del-exp'), type: 'delete_expense', payload: { id: expenseId } },
        (prev) => ({
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== expenseId),
          activities: [act, ...prev.activities],
          auditLog: aud ? [aud, ...prev.auditLog] : prev.auditLog
        })
      );

      if (syncMode === 'cloud' && isOnline) {
        await writeSideLog({ id: act.id, type: 'add_activity', payload: act, status: 'pending', attempts: 0, createdAt: now });
        if (aud) await writeSideLog({ id: aud.id, type: 'add_audit', payload: aud, status: 'pending', attempts: 0, createdAt: now });
      }

      await emitEventNotification({
        category: 'expense',
        eventId: `del-exp-${expenseId}-${now.slice(0, 16)}`,
        title: `${bnMemberName(activeMemberId)} একটি খরচ মুছে ফেলেছেন`,
        body: `${target.title} — ৳${(target.groupTotalPoisha / 100).toLocaleString('en-IN')}`,
        targetPage: 'expenses'
      });

      pushToast({ title: 'Expense deleted', description: target.title, tone: 'info' });
    },
    [activeMemberId, activeTripId, appendActivityAndAudit, commitOperation, emitEventNotification, isOnline, pushToast, state.expenses, syncMode, writeSideLog]
  );

  const upsertSettlement = useCallback(
    async (record: SettlementRecord, auditSummary?: string) => {
      const exists = state.settlements.some((s) => s.id === record.id);
      const now = new Date().toISOString();
      const saved: SettlementRecord = {
        ...record,
        tripId: activeTripId,
        operationId: record.operationId || createId('op-set'),
        updatedAt: now,
        syncState: syncMode === 'cloud' ? (isOnline ? 'synced' : 'pending') : isOnline ? 'local' : 'pending'
      };
      const payerName = state.members.find((m) => m.id === saved.payerId)?.name ?? saved.payerId;
      const receiverName = state.members.find((m) => m.id === saved.receiverId)?.name ?? saved.receiverId;

      const { act, aud } = appendActivityAndAudit(
        saved.status === 'confirmed'
          ? `Confirmed settlement: ${payerName} → ${receiverName}`
          : `Marked transfer paid: ${payerName} → ${receiverName}`,
        `Settlement status: ${saved.status} (NOT added to expense total)`,
        'settlement',
        saved.id,
        saved.amountPoisha,
        {
          entityType: 'settlement',
          action: saved.status === 'confirmed' ? 'confirmed' : 'paid',
          summary: auditSummary ?? `${payerName} → ${receiverName} (${saved.amountPoisha / 100} BDT): ${saved.status}`
        }
      );

      await commitOperation(
        { id: saved.operationId, type: 'upsert_settlement', payload: saved },
        (prev) => ({
          ...prev,
          settlements: exists
            ? prev.settlements.map((s) => (s.id === saved.id ? saved : s))
            : [saved, ...prev.settlements],
          activities: [act, ...prev.activities],
          auditLog: aud ? [aud, ...prev.auditLog] : prev.auditLog
        })
      );

      if (syncMode === 'cloud' && isOnline) {
        await writeSideLog({ id: act.id, type: 'add_activity', payload: act, status: 'pending', attempts: 0, createdAt: now });
        if (aud) await writeSideLog({ id: aud.id, type: 'add_audit', payload: aud, status: 'pending', attempts: 0, createdAt: now });
      }

      await emitEventNotification({
        category: 'settlement',
        eventId: `set-${saved.operationId}-${saved.status}`,
        title:
          saved.status === 'confirmed'
            ? `${bnMemberName(activeMemberId)} পেমেন্ট প্রাপ্তি নিশ্চিত করেছেন`
            : saved.status === 'disputed'
            ? `${bnMemberName(activeMemberId)} একটি নিষ্পত্তিতে আপত্তি জানিয়েছেন`
            : `${bnMemberName(activeMemberId)} পেমেন্ট রিপোর্ট করেছেন`,
        body: `${bnMemberName(saved.payerId, payerName)} → ${bnMemberName(saved.receiverId, receiverName)}: ৳${(saved.amountPoisha / 100).toLocaleString('en-IN')}`,
        targetPage: 'settlement'
      });

      pushToast({
        title: saved.status === 'confirmed' ? 'Settlement confirmed' : 'Transfer marked paid',
        description: `${payerName} → ${receiverName}`,
        tone: 'success'
      });
    },
    [activeMemberId, activeTripId, appendActivityAndAudit, commitOperation, emitEventNotification, isOnline, pushToast, state.members, state.settlements, syncMode, writeSideLog]
  );

  const upsertItineraryEvent = useCallback(
    async (event: ItineraryEvent) => {
      const saved = { ...event, tripId: activeTripId, updatedAt: new Date().toISOString() };
      const exists = state.itinerary.some((e) => e.id === saved.id);
      const { act } = appendActivityAndAudit(
        exists ? `Edited itinerary: ${saved.title}` : `Added itinerary: ${saved.title}`,
        `Day ${saved.dayNumber} · ${saved.startTime}`,
        'itinerary',
        saved.id
      );

      await commitOperation(
        { id: createId('op-itin'), type: 'upsert_itinerary', payload: saved },
        (prev) => ({
          ...prev,
          itinerary: exists
            ? prev.itinerary.map((e) => (e.id === saved.id ? saved : e))
            : [...prev.itinerary, saved],
          activities: [act, ...prev.activities]
        })
      );
      await emitEventNotification({
        category: 'itinerary',
        eventId: `itin-${saved.id}-${saved.updatedAt.slice(0, 16)}`,
        title: exists
          ? `${bnMemberName(activeMemberId)} ভ্রমণসূচি আপডেট করেছেন`
          : `${bnMemberName(activeMemberId)} ভ্রমণসূচিতে নতুন ধাপ যোগ করেছেন`,
        body: `${saved.title} (দিন ${saved.dayNumber} · ${saved.startTime})`,
        targetPage: 'itinerary'
      });
      pushToast({ title: 'Itinerary updated', description: saved.title, tone: 'success' });
    },
    [activeMemberId, activeTripId, appendActivityAndAudit, commitOperation, emitEventNotification, pushToast, state.itinerary]
  );

  const updateTripSettings = useCallback(
    async (patch: Partial<TripRoom>) => {
      await commitOperation(
        { id: createId('op-trip'), type: 'update_trip', payload: patch },
        (prev) => ({ ...prev, trip: { ...prev.trip, ...patch, updatedAt: new Date().toISOString() } })
      );
    },
    [commitOperation]
  );

  const updateTourMonthYear = useCallback(
    async (year: number, month: number) => {
      await commitOperation(
        { id: createId('op-dates'), type: 'update_trip', payload: { tourYear: year, tourMonth: month } },
        (prev) => ({
          ...prev,
          trip: { ...prev.trip, tourYear: year, tourMonth: month, updatedAt: new Date().toISOString() },
          expenses: prev.expenses.map((e) => ({
            ...e,
            date: getTourDateISO(year, month, e.dayNumber)
          }))
        })
      );
      pushToast({ title: 'Tour month & year updated', description: `Dates updated to 21st–25th of ${month}/${year}`, tone: 'success' });
    },
    [commitOperation, pushToast]
  );

  const updateBudgetTargets = useCallback(
    async (targets: BudgetTarget[]) => {
      await updateTripSettings({ budgetTargets: targets });
      pushToast({ title: 'Budget targets updated', tone: 'success' });
    },
    [pushToast, updateTripSettings]
  );

  const updateMapStop = useCallback(
    async (stop: MapStop) => {
      const nextStops = state.trip.mapStops.map((s) => (s.id === stop.id ? stop : s));
      await updateTripSettings({ mapStops: nextStops });
      pushToast({ title: 'Map pin updated', description: `${stop.name} (${stop.coordStatus})`, tone: 'success' });
    },
    [pushToast, state.trip.mapStops, updateTripSettings]
  );

  const upsertNote = useCallback(
    async (note: SharedNote) => {
      const saved = { ...note, tripId: activeTripId, updatedAt: new Date().toISOString() };
      const exists = state.notes.some((n) => n.id === saved.id);
      await commitOperation(
        { id: createId('op-note'), type: 'upsert_note', payload: saved },
        (prev) => ({
          ...prev,
          notes: exists ? prev.notes.map((n) => (n.id === saved.id ? saved : n)) : [saved, ...prev.notes]
        })
      );
      pushToast({ title: exists ? 'Note updated' : 'Note added', description: saved.title, tone: 'success' });
    },
    [activeTripId, commitOperation, pushToast, state.notes]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      await commitOperation(
        { id: createId('op-del-note'), type: 'delete_note', payload: { id: noteId } },
        (prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== noteId) })
      );
    },
    [commitOperation]
  );

  const upsertChecklistItem = useCallback(
    async (item: ChecklistItem) => {
      const saved = { ...item, tripId: activeTripId, updatedBy: activeMemberId, updatedAt: new Date().toISOString() };
      const exists = state.checklist.some((c) => c.id === saved.id);
      await commitOperation(
        { id: createId('op-chk'), type: 'upsert_checklist', payload: saved },
        (prev) => ({
          ...prev,
          checklist: exists ? prev.checklist.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...prev.checklist]
        })
      );
    },
    [activeMemberId, activeTripId, commitOperation, state.checklist]
  );

  const deleteChecklistItem = useCallback(
    async (itemId: string) => {
      await commitOperation(
        { id: createId('op-del-chk'), type: 'delete_checklist', payload: { id: itemId } },
        (prev) => ({ ...prev, checklist: prev.checklist.filter((c) => c.id !== itemId) })
      );
    },
    [commitOperation]
  );

  const upsertGalleryPhoto = useCallback(
    async (photo: GalleryPhoto) => {
      const saved = { ...photo, tripId: activeTripId };
      await commitOperation(
        { id: createId('op-gal'), type: 'upsert_photo', payload: saved },
        (prev) => ({ ...prev, gallery: [saved, ...prev.gallery] })
      );
      pushToast({ title: 'Photo added to gallery', description: saved.title, tone: 'success' });
    },
    [activeTripId, commitOperation, pushToast]
  );

  const deleteGalleryPhoto = useCallback(
    async (photoId: string) => {
      await commitOperation(
        { id: createId('op-del-gal'), type: 'delete_photo', payload: { id: photoId } },
        (prev) => ({ ...prev, gallery: prev.gallery.filter((p) => p.id !== photoId) })
      );
    },
    [commitOperation]
  );

  const toggleGalleryReaction = useCallback(
    async (photoId: string, emoji: string) => {
      const target = state.gallery.find((p) => p.id === photoId);
      if (!target) return;
      const nextReactions = { ...(target.reactions ?? {}) };
      if (nextReactions[activeMemberId] === emoji) {
        delete nextReactions[activeMemberId];
      } else {
        nextReactions[activeMemberId] = emoji;
      }
      const saved: GalleryPhoto = { ...target, reactions: nextReactions };
      await commitOperation(
        { id: createId('op-react'), type: 'upsert_photo', payload: saved },
        (prev) => ({ ...prev, gallery: prev.gallery.map((p) => (p.id === photoId ? saved : p)) })
      );
    },
    [activeMemberId, commitOperation, state.gallery]
  );

  const upsertAttachment = useCallback(
    async (att: ExpenseAttachment) => {
      const saved: ExpenseAttachment = { ...att, tripId: activeTripId, uploadedBy: att.uploadedBy || activeMemberId };
      const exists = (state.attachments ?? []).some((a) => a.id === saved.id);
      const { act } = appendActivityAndAudit(
        exists ? 'রসিদ তথ্য আপডেট করেছেন' : 'নতুন রসিদ/টিকিট যুক্ত করেছেন',
        saved.fileName,
        'expense',
        saved.expenseId
      );
      await commitOperation(
        { id: createId('op-att'), type: 'upsert_attachment', payload: saved },
        (prev) => ({
          ...prev,
          attachments: exists
            ? (prev.attachments ?? []).map((a) => (a.id === saved.id ? saved : a))
            : [saved, ...(prev.attachments ?? [])],
          activities: [act, ...prev.activities]
        })
      );
      await writeSideLog({ id: act.id, type: 'add_activity', payload: act, status: 'pending', attempts: 0, createdAt: act.timestamp });
      pushToast({ title: 'রসিদ/ফাইল সংযুক্ত হয়েছে', description: saved.fileName, tone: 'success' });
    },
    [activeMemberId, activeTripId, appendActivityAndAudit, commitOperation, pushToast, state.attachments, writeSideLog]
  );

  const deleteAttachment = useCallback(
    async (attId: string) => {
      await commitOperation(
        { id: createId('op-del-att'), type: 'delete_attachment', payload: { id: attId } },
        (prev) => ({ ...prev, attachments: (prev.attachments ?? []).filter((a) => a.id !== attId) })
      );
      pushToast({ title: 'রসিদ মুছে ফেলা হয়েছে', tone: 'info' });
    },
    [commitOperation, pushToast]
  );

  const upsertPoll = useCallback(
    async (poll: GroupPoll) => {
      const now = new Date().toISOString();
      const saved: GroupPoll = { ...poll, tripId: activeTripId, updatedAt: now };
      const exists = (state.polls ?? []).some((p) => p.id === saved.id);
      const { act } = appendActivityAndAudit(
        exists ? 'পোল আপডেট করেছেন' : 'নতুন ভোট/পোল তৈরি করেছেন',
        saved.title,
        'trip',
        saved.id
      );
      await commitOperation(
        { id: createId('op-poll'), type: 'upsert_poll', payload: saved },
        (prev) => ({
          ...prev,
          polls: exists
            ? (prev.polls ?? []).map((p) => (p.id === saved.id ? saved : p))
            : [saved, ...(prev.polls ?? [])],
          activities: [act, ...prev.activities]
        })
      );
      await writeSideLog({ id: act.id, type: 'add_activity', payload: act, status: 'pending', attempts: 0, createdAt: now });
      await emitEventNotification({
        category: 'poll',
        eventId: `poll-${saved.id}-${saved.closed ? 'closed' : exists ? 'upd' : 'new'}`,
        title: saved.closed
          ? `পোলের ফলাফল প্রকাশিত: ${saved.title}`
          : exists
          ? `${bnMemberName(activeMemberId)} পোল আপডেট করেছেন`
          : `${bnMemberName(activeMemberId)} নতুন পোল তৈরি করেছেন`,
        body: saved.title,
        targetPage: 'polls'
      });
      pushToast({ title: exists ? 'পোল আপডেট হয়েছে' : 'পোল তৈরি হয়েছে', description: saved.title, tone: 'success' });
    },
    [activeMemberId, activeTripId, appendActivityAndAudit, commitOperation, emitEventNotification, pushToast, state.polls, writeSideLog]
  );

  const castPollVote = useCallback(
    async (pollId: string, optionId: string) => {
      const target = (state.polls ?? []).find((p) => p.id === pollId);
      if (!target || target.closed) return;
      // Strict one vote per member (replaces member's own previous choice, never duplicates!)
      const nextVotes = { ...target.votes, [activeMemberId]: optionId };
      const saved: GroupPoll = { ...target, votes: nextVotes, updatedAt: new Date().toISOString() };
      await commitOperation(
        { id: createId('op-vote'), type: 'upsert_poll', payload: saved },
        (prev) => ({ ...prev, polls: (prev.polls ?? []).map((p) => (p.id === pollId ? saved : p)) })
      );
      pushToast({ title: 'তোমার ভোট জমা হয়েছে!', description: target.title, tone: 'success' });
    },
    [activeMemberId, commitOperation, pushToast, state.polls]
  );

  const deletePoll = useCallback(
    async (pollId: string) => {
      await commitOperation(
        { id: createId('op-del-poll'), type: 'delete_poll', payload: { id: pollId } },
        (prev) => ({ ...prev, polls: (prev.polls ?? []).filter((p) => p.id !== pollId) })
      );
    },
    [commitOperation]
  );

  const upsertLocation = useCallback(
    async (loc: SharedLocation) => {
      const saved: SharedLocation = { ...loc, id: loc.memberId, tripId: activeTripId, updatedAt: new Date().toISOString() };
      await commitOperation(
        { id: createId('op-loc'), type: 'upsert_location', payload: saved },
        (prev) => {
          const exists = (prev.locations ?? []).some((l) => l.memberId === saved.memberId);
          return {
            ...prev,
            locations: exists
              ? (prev.locations ?? []).map((l) => (l.memberId === saved.memberId ? saved : l))
              : [...(prev.locations ?? []), saved]
          };
        }
      );
    },
    [activeTripId, commitOperation]
  );

  const stopSharingLocation = useCallback(
    async (memberId: MemberId = activeMemberId) => {
      // Immediately deletes live location row — NO history retained!
      await commitOperation(
        { id: createId('op-del-loc'), type: 'delete_location', payload: { id: memberId } },
        (prev) => ({ ...prev, locations: (prev.locations ?? []).filter((l) => l.memberId !== memberId) })
      );
      pushToast({ title: 'লোকেশন শেয়ারিং বন্ধ হয়েছে', description: 'তোমার লোকেশন মুছে ফেলা হয়েছে।', tone: 'info' });
    },
    [activeMemberId, commitOperation, pushToast]
  );

  const sendReminderNotification = useCallback(
    async (targetMemberId: MemberId, expenseId: string, expenseTitle: string) => {
      const now = new Date().toISOString();
      const targetName = bnMemberName(targetMemberId);
      const notif: AppNotification = {
        id: createId('notif'),
        tripId: activeTripId,
        category: 'reminder',
        eventId: `rem-${targetMemberId}-${expenseId}-${now.slice(0, 13)}`,
        title: `${targetName}-এর হিসাব বাকি`,
        body: `"${expenseTitle}" খরচের জমা এখনো দেওয়া হয়নি।`,
        targetPage: 'expense-detail',
        targetExpenseId: expenseId,
        createdBy: activeMemberId,
        readBy: [activeMemberId],
        createdAt: now
      };
      await commitOperation(
        { id: createId('op-notif'), type: 'upsert_notification', payload: notif },
        (prev) => ({ ...prev, notifications: [notif, ...(prev.notifications ?? [])].slice(0, 60) })
      );
      pushToast({ title: `${targetName}-কে রিমাইন্ডার পাঠানো হয়েছে`, description: expenseTitle, tone: 'success' });
    },
    [activeMemberId, activeTripId, commitOperation, pushToast]
  );

  const markNotificationRead = useCallback(
    async (notifId: string) => {
      const target = (state.notifications ?? []).find((n) => n.id === notifId);
      if (!target || target.readBy.includes(activeMemberId)) return;
      const updated: AppNotification = {
        ...target,
        readBy: [...target.readBy, activeMemberId]
      };
      await commitOperation(
        { id: createId('op-notif-read'), type: 'upsert_notification', payload: updated },
        (prev) => ({
          ...prev,
          notifications: (prev.notifications ?? []).map((n) => (n.id === notifId ? updated : n))
        })
      );
    },
    [activeMemberId, commitOperation, state.notifications]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const unread = (state.notifications ?? []).filter((n) => !n.readBy.includes(activeMemberId));
    if (unread.length === 0) return;
    setState((prev) => ({
      ...prev,
      notifications: (prev.notifications ?? []).map((n) =>
        n.readBy.includes(activeMemberId) ? n : { ...n, readBy: [...n.readBy, activeMemberId] }
      )
    }));
    // Persist each read update cleanly in background
    for (const n of unread) {
      const updated: AppNotification = { ...n, readBy: [...n.readBy, activeMemberId] };
      void writeSideLog({
        id: createId('op-nread'),
        type: 'upsert_notification',
        payload: updated,
        status: 'pending',
        attempts: 0,
        createdAt: new Date().toISOString()
      });
    }
  }, [activeMemberId, state.notifications, writeSideLog]);

  const resetDemoData = useCallback(async () => {
    const fresh = createInitialTripState(state.trip.tourYear, state.trip.tourMonth, state.trip.inviteCode);
    setState(fresh);
    await saveTripStateToIDB(fresh);
    broadcastLocalState(fresh);
    pushToast({ title: 'Reset to initial ৳34,500 planned trip', description: 'All planned expenses restored, zero payments confirmed.', tone: 'info' });
  }, [broadcastLocalState, pushToast, state.trip.inviteCode, state.trip.tourMonth, state.trip.tourYear]);

  const importTripStateJson = useCallback(
    async (rawJson: string) => {
      const parsed = JSON.parse(rawJson) as TripState;
      if (!parsed?.trip?.id || !Array.isArray(parsed.expenses) || !Array.isArray(parsed.members)) {
        throw new Error('Invalid TRIPMATE 4 backup file.');
      }
      setState(parsed);
      await saveTripStateToIDB(parsed);
      broadcastLocalState(parsed);
      pushToast({ title: 'Trip backup imported!', description: `${parsed.expenses.length} expenses loaded.`, tone: 'success' });
    },
    [broadcastLocalState, pushToast]
  );

  const createCloudTripRoom = useCallback(
    async (roomName?: string) => {
      if (!authUser) throw new Error('Please sign in first to create a private cloud trip room.');
      const newCode = generateInviteCode();
      const newTripId = createId('tm4');
      const fresh = createInitialTripState(state.trip.tourYear, state.trip.tourMonth, newCode);
      fresh.trip.id = newTripId;
      if (roomName?.trim()) fresh.trip.name = roomName.trim();
      fresh.trip.memberUids = [authUser.uid];
      fresh.expenses = fresh.expenses.map((e) => ({ ...e, tripId: newTripId }));
      fresh.itinerary = fresh.itinerary.map((i) => ({ ...i, tripId: newTripId }));
      fresh.notes = fresh.notes.map((n) => ({ ...n, tripId: newTripId }));
      fresh.checklist = fresh.checklist.map((c) => ({ ...c, tripId: newTripId }));
      fresh.gallery = fresh.gallery.map((g) => ({ ...g, tripId: newTripId }));
      fresh.activities = fresh.activities.map((a) => ({ ...a, tripId: newTripId }));
      await createOrSeedCloudTrip(fresh, authUser.uid);
      setActiveTripId(newTripId);
      setState(fresh);
      await setMeta('activeTripId', newTripId);
      pushToast({ title: 'Cloud trip room created!', description: `Invite code: ${newCode}`, tone: 'success' });
    },
    [authUser, pushToast, state.trip.tourMonth, state.trip.tourYear]
  );

  const joinTripRoomByCode = useCallback(
    async (code: string, memberId: MemberId) => {
      const normalized = code.trim().toUpperCase();
      if (isFirebaseConfigured && authUser) {
        const joinedId = await joinCloudTripByInviteCode(normalized, authUser.uid, memberId);
        setActiveTripId(joinedId);
        await setMeta('activeTripId', joinedId);
        setActiveMemberId(memberId);
        enterApp('home');
        pushToast({ title: 'Joined private cloud trip!', description: `Signed in as ${memberId}`, tone: 'success' });
        return;
      }
      if (normalized !== state.trip.inviteCode.toUpperCase() && normalized !== 'TM4-COXS') {
        throw new Error(`In Local Mode, use room code ${state.trip.inviteCode} (or configure Firebase for cross-device rooms).`);
      }
      setActiveMemberId(memberId);
      enterApp('home');
      pushToast({ title: `Entered as ${state.members.find((m) => m.id === memberId)?.name}`, description: 'Local Mode (multi-tab sync active).', tone: 'info' });
    },
    [authUser, enterApp, pushToast, setActiveMemberId, state.members, state.trip.inviteCode]
  );

  const signOutUser = useCallback(async () => {
    await signOutFirebase();
    setAuthUser(null);
    pushToast({ title: 'Signed out', tone: 'info' });
  }, [pushToast]);

  const openAddExpenseModal = useCallback((prefill?: Partial<Expense>) => {
    setEditingExpense(null);
    setExpenseModalPrefill(prefill ?? null);
    setIsExpenseModalOpen(true);
  }, []);

  const openEditExpenseModal = useCallback((expense: Expense) => {
    setEditingExpense(expense);
    setExpenseModalPrefill(null);
    setIsExpenseModalOpen(true);
  }, []);

  const closeExpenseModal = useCallback(() => {
    setIsExpenseModalOpen(false);
    setEditingExpense(null);
    setExpenseModalPrefill(null);
  }, []);

  const summary = useMemo(
    () => computeFinancialSummary(state.expenses, state.settlements),
    [state.expenses, state.settlements]
  );

  const journeyExpenses = useMemo(
    () => sortExpensesChronologically(state.expenses.filter((e) => e.isShared)),
    [state.expenses]
  );

  const openExpenseDetail = useCallback((expenseId: string) => {
    setSelectedExpenseId(expenseId);
    setActivePage('expense-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  /**
   * Independent per-member contribution save for the Step-by-Step Guided Journey.
   * STRICT:
   * - Normal members can ONLY submit/edit their own contribution (prevents accidental cross-submission).
   * - Only organizer (Abid) with explicit allowAdminOverride can fix another member's entry.
   * - Missing entries remain 'waiting'; explicit ৳0 is saved as 'submitted' (0 poisha).
   * - Expense becomes 'confirmed' ONLY when all 4 submitted AND sum === groupTotalPoisha.
   */
  const submitMemberContribution = useCallback(
    async (
      expenseId: string,
      targetMemberId: MemberId,
      amountPoisha: number,
      options?: { allowAdminOverride?: boolean }
    ) => {
      const targetExp = state.expenses.find((e) => e.id === expenseId);
      if (!targetExp) throw new Error('Expense not found.');

      const isSelf = targetMemberId === activeMemberId;
      const isOrganizer = activeMemberId === 'abid';
      if (!isSelf && !(isOrganizer && options?.allowAdminOverride)) {
        throw new Error('You can only submit or edit your own contribution.');
      }

      const now = new Date().toISOString();
      const nextContributions = upsertSingleMemberContribution(targetExp, targetMemberId, amountPoisha, now);
      const preview = computeExpenseJourneyDetail({ ...targetExp, contributions: nextContributions });

      const nextStatus: Expense['status'] = preview.isFinalized ? 'confirmed' : 'planned';
      const updatedExpense: Expense = {
        ...targetExp,
        operationId: createId('op-contrib'),
        contributions: nextContributions,
        status: nextStatus,
        updatedBy: activeMemberId,
        updatedAt: now
      };

      const targetName = state.members.find((m) => m.id === targetMemberId)?.name ?? targetMemberId;
      const bdtText = `৳${(Math.max(0, Math.round(amountPoisha)) / 100).toLocaleString('en-IN')}`;
      const wasUpdate = targetExp.contributions.some(
        (c) => c.memberId === targetMemberId && c.paymentStatus === 'paid'
      );

      await upsertExpense(
        updatedExpense,
        `${targetName} ${wasUpdate ? 'updated' : 'submitted'} ${bdtText} for ${targetExp.title} (${preview.submittedCount}/4 submitted${preview.isFinalized ? ', VERIFIED ✓' : ''})`
      );
    },
    [activeMemberId, state.expenses, state.members, upsertExpense]
  );

  const activeMember = useMemo(
    () => state.members.find((m) => m.id === activeMemberId) ?? state.members[0],
    [activeMemberId, state.members]
  );

  const getMember = useCallback(
    (id: MemberId) => state.members.find((m) => m.id === id) ?? state.members[0],
    [state.members]
  );

  const getMemberName = useCallback(
    (id: MemberId) => bnMemberName(id, getMember(id).name),
    [getMember]
  );

  const value: TripContextValue = {
    state,
    summary,
    journeyExpenses,
    selectedExpenseId,
    openExpenseDetail,
    submitMemberContribution,
    activeMemberId,
    activeMember,
    setActiveMemberId,
    activePage,
    setActivePage,
    selectedMemberView,
    setSelectedMemberView,
    editingExpense,
    isExpenseModalOpen,
    openAddExpenseModal,
    openEditExpenseModal,
    closeExpenseModal,
    expenseModalPrefill,
    isOnline,
    syncMode,
    isCloudConfigured: isSupabaseConfigured || isFirebaseConfigured,
    authUser,
    lastSyncedAt,
    pendingQueue,
    isSyncing,
    cloudError,
    hasEnteredApp,
    enterApp,
    toasts,
    pushToast,
    dismissToast,
    upsertExpense,
    deleteExpense,
    upsertSettlement,
    upsertItineraryEvent,
    updateTripSettings,
    updateTourMonthYear,
    updateBudgetTargets,
    updateMapStop,
    upsertNote,
    deleteNote,
    upsertChecklistItem,
    deleteChecklistItem,
    upsertGalleryPhoto,
    deleteGalleryPhoto,
    toggleGalleryReaction,
    upsertAttachment,
    deleteAttachment,
    upsertPoll,
    castPollVote,
    deletePoll,
    upsertLocation,
    stopSharingLocation,
    sendReminderNotification,
    markNotificationRead,
    markAllNotificationsRead,
    retrySyncQueue: flushQueue,
    resetDemoData,
    importTripStateJson,
    createCloudTripRoom,
    joinTripRoomByCode,
    signOutUser,
    getMemberName,
    getMember
  };

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrip() {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTrip must be used within TripProvider');
  return ctx;
}

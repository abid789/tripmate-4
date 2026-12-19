import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  arrayUnion,
  type Unsubscribe
} from 'firebase/firestore';
import { getFirebaseServices } from './firebase';
import type {
  ActivityItem,
  AuditEntry,
  ChecklistItem,
  Expense,
  GalleryPhoto,
  ItineraryEvent,
  Member,
  QueuedOperation,
  SettlementRecord,
  SharedNote,
  TripRoom,
  TripState
} from '../types/tripmate';

function requireDb() {
  const svc = getFirebaseServices();
  if (!svc) throw new Error('Firebase not configured');
  return svc.db;
}

/** Seed a brand new private trip room and invite lookup doc in Firestore. */
export async function createOrSeedCloudTrip(state: TripState, creatorUid: string): Promise<void> {
  const db = requireDb();
  const tripId = state.trip.id;
  const tripRef = doc(db, 'trips', tripId);

  const cloudTrip: TripRoom = {
    ...state.trip,
    memberUids: Array.from(new Set([...state.trip.memberUids, creatorUid])),
    updatedAt: new Date().toISOString()
  };

  await setDoc(tripRef, cloudTrip, { merge: true });

  // Create invite lookup doc so authenticated friends can resolve tripId from inviteCode
  await setDoc(
    doc(db, 'invites', cloudTrip.inviteCode.toUpperCase()),
    {
      tripId,
      active: true,
      createdAt: cloudTrip.createdAt
    },
    { merge: true }
  );

  // Seed subcollections in parallel batches
  const writes: Promise<void>[] = [];
  for (const m of state.members) {
    writes.push(setDoc(doc(db, 'trips', tripId, 'members', m.id), m, { merge: true }));
  }
  for (const e of state.expenses) {
    writes.push(setDoc(doc(db, 'trips', tripId, 'expenses', e.id), e, { merge: true }));
  }
  for (const evt of state.itinerary) {
    writes.push(setDoc(doc(db, 'trips', tripId, 'itinerary', evt.id), evt, { merge: true }));
  }
  for (const act of state.activities) {
    writes.push(setDoc(doc(db, 'trips', tripId, 'activities', act.id), act, { merge: true }));
  }
  for (const n of state.notes) {
    writes.push(setDoc(doc(db, 'trips', tripId, 'notes', n.id), n, { merge: true }));
  }
  for (const c of state.checklist) {
    writes.push(setDoc(doc(db, 'trips', tripId, 'checklist', c.id), c, { merge: true }));
  }
  for (const g of state.gallery) {
    writes.push(setDoc(doc(db, 'trips', tripId, 'gallery', g.id), g, { merge: true }));
  }

  await Promise.all(writes);
}

/** Resolve tripId from an invite code and authorize current signed-in user (max 4 members). */
export async function joinCloudTripByInviteCode(
  inviteCode: string,
  userUid: string,
  claimMemberId?: string
): Promise<string> {
  const db = requireDb();
  const normalized = inviteCode.trim().toUpperCase();
  const inviteSnap = await getDoc(doc(db, 'invites', normalized));
  if (!inviteSnap.exists()) {
    throw new Error('Invite code not found. Double-check the code or create a new room.');
  }
  const inviteData = inviteSnap.data() as { tripId: string; active?: boolean };
  if (inviteData.active === false) {
    throw new Error('This invitation code is no longer active.');
  }
  const tripId = inviteData.tripId;
  const now = new Date().toISOString();
  const tripRef = doc(db, 'trips', tripId);
  const receiptRef = doc(db, 'trips', tripId, 'joinReceipts', userUid);

  // Atomic batch matches hardened firestore.rules self-join contract
  const batch = writeBatch(db);
  batch.set(receiptRef, {
    uid: userUid,
    tripId,
    inviteCode: normalized,
    joinedAt: now
  });
  batch.update(tripRef, {
    memberUids: arrayUnion(userUid),
    updatedAt: now
  });
  await batch.commit();

  if (claimMemberId) {
    await updateDoc(doc(db, 'trips', tripId, 'members', claimMemberId), {
      authUid: userUid,
      online: true
    }).catch(() => {});
  }

  return tripId;
}

/** Check if a trip doc already exists in cloud. */
export async function checkCloudTripExists(tripId: string): Promise<boolean> {
  const db = requireDb();
  const snap = await getDoc(doc(db, 'trips', tripId));
  return snap.exists();
}

/** Subscribe to ALL real-time slices of a private trip room using Firestore onSnapshot. */
export function subscribeToCloudTrip(
  tripId: string,
  handlers: {
    onTrip: (trip: TripRoom) => void;
    onMembers: (members: Member[]) => void;
    onExpenses: (expenses: Expense[]) => void;
    onSettlements: (settlements: SettlementRecord[]) => void;
    onItinerary: (events: ItineraryEvent[]) => void;
    onActivities: (activities: ActivityItem[]) => void;
    onAuditLog: (entries: AuditEntry[]) => void;
    onNotes: (notes: SharedNote[]) => void;
    onChecklist: (items: ChecklistItem[]) => void;
    onGallery: (photos: GalleryPhoto[]) => void;
    onSyncMeta?: (fromCache: boolean, hasPendingWrites: boolean) => void;
    onError: (err: Error) => void;
  }
): Unsubscribe {
  const db = requireDb();
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'trips', tripId),
      { includeMetadataChanges: true },
      (snap) => {
        handlers.onSyncMeta?.(snap.metadata.fromCache, snap.metadata.hasPendingWrites);
        if (snap.exists()) {
          handlers.onTrip(snap.data() as TripRoom);
        }
      },
      (err) => handlers.onError(err)
    )
  );

  const sub = <T>(name: string, cb: (items: T[]) => void) => {
    unsubs.push(
      onSnapshot(
        collection(db, 'trips', tripId, name),
        { includeMetadataChanges: true },
        (snap) => {
          handlers.onSyncMeta?.(snap.metadata.fromCache, snap.metadata.hasPendingWrites);
          const list = snap.docs.map((d) => d.data() as T);
          cb(list);
        },
        (err) => handlers.onError(err)
      )
    );
  };

  sub<Member>('members', handlers.onMembers);
  sub<Expense>('expenses', handlers.onExpenses);
  sub<SettlementRecord>('settlements', handlers.onSettlements);
  sub<ItineraryEvent>('itinerary', handlers.onItinerary);
  sub<ActivityItem>('activities', (items) =>
    handlers.onActivities([...items].sort((a, b) => b.timestamp.localeCompare(a.timestamp)))
  );
  sub<AuditEntry>('auditLog', (items) =>
    handlers.onAuditLog([...items].sort((a, b) => b.timestamp.localeCompare(a.timestamp)))
  );
  sub<SharedNote>('notes', (items) =>
    handlers.onNotes([...items].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)))
  );
  sub<ChecklistItem>('checklist', handlers.onChecklist);
  sub<GalleryPhoto>('gallery', (items) =>
    handlers.onGallery([...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  );

  return () => {
    for (const u of unsubs) u();
  };
}

/**
 * Execute an idempotent queued operation against Firestore.
 * Document IDs are deterministic (expense.id / op.id) so retries NEVER create duplicate records.
 */
export async function executeCloudOperation(tripId: string, op: QueuedOperation): Promise<void> {
  const db = requireDb();

  switch (op.type) {
    case 'upsert_expense': {
      const exp = op.payload as Expense;
      await setDoc(doc(db, 'trips', tripId, 'expenses', exp.id), { ...exp, syncState: 'synced' }, { merge: true });
      break;
    }
    case 'delete_expense': {
      const { id } = op.payload as { id: string };
      await deleteDoc(doc(db, 'trips', tripId, 'expenses', id));
      break;
    }
    case 'upsert_settlement': {
      const s = op.payload as SettlementRecord;
      await setDoc(doc(db, 'trips', tripId, 'settlements', s.id), { ...s, syncState: 'synced' }, { merge: true });
      break;
    }
    case 'upsert_itinerary': {
      const evt = op.payload as ItineraryEvent;
      await setDoc(doc(db, 'trips', tripId, 'itinerary', evt.id), evt, { merge: true });
      break;
    }
    case 'update_trip': {
      const patch = op.payload as Partial<TripRoom>;
      await updateDoc(doc(db, 'trips', tripId), { ...patch, updatedAt: new Date().toISOString() });
      break;
    }
    case 'upsert_note': {
      const note = op.payload as SharedNote;
      await setDoc(doc(db, 'trips', tripId, 'notes', note.id), note, { merge: true });
      break;
    }
    case 'delete_note': {
      const { id } = op.payload as { id: string };
      await deleteDoc(doc(db, 'trips', tripId, 'notes', id));
      break;
    }
    case 'upsert_checklist': {
      const item = op.payload as ChecklistItem;
      await setDoc(doc(db, 'trips', tripId, 'checklist', item.id), item, { merge: true });
      break;
    }
    case 'delete_checklist': {
      const { id } = op.payload as { id: string };
      await deleteDoc(doc(db, 'trips', tripId, 'checklist', id));
      break;
    }
    case 'upsert_photo': {
      const photo = op.payload as GalleryPhoto;
      await setDoc(doc(db, 'trips', tripId, 'gallery', photo.id), photo, { merge: true });
      break;
    }
    case 'delete_photo': {
      const { id } = op.payload as { id: string };
      await deleteDoc(doc(db, 'trips', tripId, 'gallery', id));
      break;
    }
    case 'add_activity': {
      const act = op.payload as ActivityItem;
      await setDoc(doc(db, 'trips', tripId, 'activities', act.id), act);
      break;
    }
    case 'add_audit': {
      const entry = op.payload as AuditEntry;
      await setDoc(doc(db, 'trips', tripId, 'auditLog', entry.id), entry);
      break;
    }
  }
}

export async function listMemberCloudTrips(uid: string): Promise<string[]> {
  const db = requireDb();
  // Note: Firestore rules restrict listing all trips, so this works only if a user profile stores tripIds
  const profileSnap = await getDocs(collection(db, 'users', uid, 'memberships')).catch(() => null);
  if (!profileSnap) return [];
  return profileSnap.docs.map((d) => d.id);
}

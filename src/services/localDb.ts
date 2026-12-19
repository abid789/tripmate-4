import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { QueuedOperation, TripState } from '../types/tripmate';

interface TripMateDB extends DBSchema {
  tripState: {
    key: string;
    value: TripState;
  };
  queue: {
    key: string;
    value: QueuedOperation;
  };
  meta: {
    key: string;
    value: string | boolean | number | null;
  };
}

const DB_NAME = 'tripmate4-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<TripMateDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<TripMateDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('tripState')) {
          db.createObjectStore('tripState');
        }
        if (!db.objectStoreNames.contains('queue')) {
          db.createObjectStore('queue', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      }
    });
  }
  return dbPromise;
}

export async function loadTripStateFromIDB(tripId: string): Promise<TripState | undefined> {
  const db = await getDb();
  return db.get('tripState', tripId);
}

export async function saveTripStateToIDB(state: TripState): Promise<void> {
  const db = await getDb();
  await db.put('tripState', state, state.trip.id);
}

export async function loadQueueFromIDB(): Promise<QueuedOperation[]> {
  const db = await getDb();
  const all = await db.getAll('queue');
  return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function putQueueOperation(op: QueuedOperation): Promise<void> {
  const db = await getDb();
  await db.put('queue', op);
}

export async function deleteQueueOperation(opId: string): Promise<void> {
  const db = await getDb();
  await db.delete('queue', opId);
}

export async function clearQueueIDB(): Promise<void> {
  const db = await getDb();
  await db.clear('queue');
}

export async function getMeta<T = string>(key: string): Promise<T | undefined> {
  const db = await getDb();
  return (await db.get('meta', key)) as T | undefined;
}

export async function setMeta(key: string, value: string | boolean | number | null): Promise<void> {
  const db = await getDb();
  await db.put('meta', value, key);
}

/**
 * Multi-tab real-time broadcast bus for Local Sandbox Mode.
 * Allows opening 4 separate browser tabs (Abid, Fardin, Neha, Mimma) on the same device
 * and seeing updates propagate live with zero refresh!
 */
export const SYNC_CHANNEL_NAME = 'tripmate4-live-sync';

export type SyncBroadcastMessage =
  | { type: 'STATE_UPDATED'; tripId: string; senderId: string; timestamp: string; state: TripState }
  | { type: 'PRESENCE_PING'; tripId: string; senderId: string; memberId: string; timestamp: string };

export function createSyncChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return null;
  try {
    return new BroadcastChannel(SYNC_CHANNEL_NAME);
  } catch {
    return null;
  }
}

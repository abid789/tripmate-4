import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseClient } from './supabase';
import type {
  ActivityItem,
  AppNotification,
  AuditEntry,
  ChecklistItem,
  Expense,
  ExpenseAttachment,
  GalleryPhoto,
  GroupPoll,
  ItineraryEvent,
  Member,
  MemberId,
  QueuedOperation,
  SettlementRecord,
  SharedLocation,
  SharedNote,
  TripRoom,
  TripState
} from '../types/tripmate';

type EntityType =
  | 'expense'
  | 'settlement'
  | 'itinerary'
  | 'activity'
  | 'audit'
  | 'note'
  | 'checklist'
  | 'gallery'
  | 'member'
  | 'poll'
  | 'attachment'
  | 'location'
  | 'notification';

interface EntityRow {
  trip_id: string;
  entity_type: EntityType;
  entity_id: string;
  payload: unknown;
  operation_id: string;
  updated_by_member: string | null;
  updated_at: string;
}

function requireClient() {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase is not configured');
  return sb;
}

/**
 * Join an existing shared trip room by invite code, OR if it does not exist yet
 * in Supabase, create & seed it atomically with the initial ৳34,500 planned trip.
 */
export async function joinOrCreateSupabaseTrip(
  inviteCode: string,
  memberId: MemberId,
  seedState: TripState,
  userUid: string
): Promise<{ tripId: string; created: boolean }> {
  const sb = requireClient();
  const normalized = inviteCode.trim().toUpperCase();

  // 1. Try joining existing room first via SECURITY DEFINER RPC
  const { data: joinedId, error: joinErr } = await sb.rpc('tm4_join_trip_with_code', {
    p_invite_code: normalized,
    p_member_id: memberId
  });

  if (!joinErr && joinedId) {
    return { tripId: String(joinedId), created: false };
  }

  // If error is NOT "Invite code not found", surface it (e.g. room full / auth error)
  if (joinErr && !String(joinErr.message).toLowerCase().includes('not found')) {
    throw joinErr;
  }

  // 2. Room doesn't exist yet — create & seed it!
  const tripId = seedState.trip.id;
  const now = new Date().toISOString();
  const tripPayload: TripRoom = {
    ...seedState.trip,
    inviteCode: normalized,
    updatedAt: now
  };

  const { error: tripInsertErr } = await sb.from('tm4_trips').insert({
    id: tripId,
    name: tripPayload.name,
    invite_code: normalized,
    payload: tripPayload,
    created_by_uid: userUid,
    updated_at: now
  });

  if (tripInsertErr) {
    // Handle tiny race condition where two friends opened simultaneously
    if (tripInsertErr.code === '23505') {
      const { data: retryId, error: retryErr } = await sb.rpc('tm4_join_trip_with_code', {
        p_invite_code: normalized,
        p_member_id: memberId
      });
      if (retryErr) throw retryErr;
      return { tripId: String(retryId), created: false };
    }
    throw tripInsertErr;
  }

  // Authorize creator via SECURITY DEFINER RPC (never hits RLS chicken-and-egg)
  const { error: memErr } = await sb.rpc('tm4_join_trip_with_code', {
    p_invite_code: normalized,
    p_member_id: memberId
  });
  if (memErr) throw memErr;

  await seedMissingSupabaseEntities(tripId, seedState, memberId);
  return { tripId, created: true };
}

/** Upsert all trip entities into Supabase (used on room creation or when remote entities are empty). */
export async function seedMissingSupabaseEntities(
  tripId: string,
  seedState: TripState,
  memberId: MemberId
): Promise<void> {
  const sb = requireClient();

  const rows: Omit<EntityRow, 'updated_at'>[] = [
    ...seedState.members.map((m) => ({
      trip_id: tripId,
      entity_type: 'member' as const,
      entity_id: m.id,
      payload: m,
      operation_id: `seed-mem-${m.id}`,
      updated_by_member: memberId
    })),
    ...seedState.expenses.map((e) => ({
      trip_id: tripId,
      entity_type: 'expense' as const,
      entity_id: e.id,
      payload: e,
      operation_id: e.operationId || `seed-exp-${e.id}`,
      updated_by_member: e.createdBy
    })),
    ...seedState.settlements.map((s) => ({
      trip_id: tripId,
      entity_type: 'settlement' as const,
      entity_id: s.id,
      payload: s,
      operation_id: s.operationId || `seed-set-${s.id}`,
      updated_by_member: memberId
    })),
    ...seedState.itinerary.map((i) => ({
      trip_id: tripId,
      entity_type: 'itinerary' as const,
      entity_id: i.id,
      payload: i,
      operation_id: `seed-itin-${i.id}`,
      updated_by_member: memberId
    })),
    ...seedState.activities.map((a) => ({
      trip_id: tripId,
      entity_type: 'activity' as const,
      entity_id: a.id,
      payload: a,
      operation_id: a.operationId || `seed-act-${a.id}`,
      updated_by_member: a.memberId
    })),
    ...seedState.notes.map((n) => ({
      trip_id: tripId,
      entity_type: 'note' as const,
      entity_id: n.id,
      payload: n,
      operation_id: `seed-note-${n.id}`,
      updated_by_member: n.createdBy
    })),
    ...seedState.checklist.map((c) => ({
      trip_id: tripId,
      entity_type: 'checklist' as const,
      entity_id: c.id,
      payload: c,
      operation_id: `seed-chk-${c.id}`,
      updated_by_member: c.updatedBy
    })),
    ...seedState.gallery.map((g) => ({
      trip_id: tripId,
      entity_type: 'gallery' as const,
      entity_id: g.id,
      payload: g,
      operation_id: `seed-gal-${g.id}`,
      updated_by_member: g.uploadedBy
    }))
  ];

  const { error: seedErr } = await sb.from('tm4_entities').upsert(rows, {
    onConflict: 'trip_id,entity_type,entity_id'
  });
  if (seedErr) throw seedErr;
}

/** Load the complete current snapshot of a trip from Supabase Postgres. */
export async function fetchSupabaseTripState(tripId: string): Promise<Partial<TripState> | null> {
  const sb = requireClient();

  const { data: tripRow, error: tripErr } = await sb
    .from('tm4_trips')
    .select('payload')
    .eq('id', tripId)
    .single();
  if (tripErr || !tripRow) return null;

  const { data: rows, error: entErr } = await sb
    .from('tm4_entities')
    .select('entity_type, entity_id, payload')
    .eq('trip_id', tripId);
  if (entErr) throw entErr;

  const result: Partial<TripState> = {
    trip: tripRow.payload as TripRoom,
    members: [],
    expenses: [],
    settlements: [],
    itinerary: [],
    activities: [],
    auditLog: [],
    notes: [],
    checklist: [],
    gallery: [],
    attachments: [],
    polls: [],
    locations: [],
    notifications: []
  };

  for (const r of (rows ?? []) as Array<{ entity_type: EntityType; payload: unknown }>) {
    switch (r.entity_type) {
      case 'member': result.members!.push(r.payload as Member); break;
      case 'expense': result.expenses!.push(r.payload as Expense); break;
      case 'settlement': result.settlements!.push(r.payload as SettlementRecord); break;
      case 'itinerary': result.itinerary!.push(r.payload as ItineraryEvent); break;
      case 'activity': result.activities!.push(r.payload as ActivityItem); break;
      case 'audit': result.auditLog!.push(r.payload as AuditEntry); break;
      case 'note': result.notes!.push(r.payload as SharedNote); break;
      case 'checklist': result.checklist!.push(r.payload as ChecklistItem); break;
      case 'gallery': result.gallery!.push(r.payload as GalleryPhoto); break;
      case 'attachment': result.attachments!.push(r.payload as ExpenseAttachment); break;
      case 'poll': result.polls!.push(r.payload as GroupPoll); break;
      case 'location': result.locations!.push(r.payload as SharedLocation); break;
      case 'notification': result.notifications!.push(r.payload as AppNotification); break;
    }
  }

  result.activities!.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  result.auditLog!.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  result.notes!.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  result.gallery!.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  result.itinerary!.sort((a, b) => a.dayNumber - b.dayNumber || a.startTime.localeCompare(b.startTime));
  result.polls!.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  result.notifications!.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return result;
}

/** Subscribe to real-time Postgres changes across all 4 phones. */
export function subscribeToSupabaseTrip(
  tripId: string,
  callbacks: {
    onTripUpdate: (trip: TripRoom) => void;
    onEntityChange: (event: 'INSERT' | 'UPDATE' | 'DELETE', entityType: EntityType, entityId: string, payload: unknown) => void;
    onStatus?: (status: string) => void;
  }
): () => void {
  const sb = requireClient();

  const channel: RealtimeChannel = sb
    .channel(`tm4-room-${tripId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'tm4_trips', filter: `id=eq.${tripId}` },
      (change) => {
        const rec = change.new as { payload?: TripRoom } | undefined;
        if (rec?.payload) {
          callbacks.onTripUpdate(rec.payload);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'tm4_entities', filter: `trip_id=eq.${tripId}` },
      (change) => {
        if (change.eventType === 'DELETE') {
          const oldRec = change.old as { entity_type?: EntityType; entity_id?: string };
          if (oldRec?.entity_type && oldRec?.entity_id) {
            callbacks.onEntityChange('DELETE', oldRec.entity_type, oldRec.entity_id, null);
          }
        } else {
          const newRec = change.new as EntityRow;
          if (newRec?.entity_type && newRec?.entity_id) {
            callbacks.onEntityChange(change.eventType, newRec.entity_type, newRec.entity_id, newRec.payload);
          }
        }
      }
    )
    .subscribe((status) => {
      callbacks.onStatus?.(status);
    });

  return () => {
    sb.removeChannel(channel);
  };
}

/** Execute an idempotent queued write against Supabase Postgres. */
export async function executeSupabaseOperation(
  tripId: string,
  op: QueuedOperation,
  activeMemberId: MemberId
): Promise<void> {
  const sb = requireClient();
  const now = new Date().toISOString();

  const upsertEntity = async (entityType: EntityType, entityId: string, payload: unknown) => {
    const { error } = await sb.from('tm4_entities').upsert(
      {
        trip_id: tripId,
        entity_type: entityType,
        entity_id: entityId,
        payload,
        operation_id: op.id,
        updated_by_member: activeMemberId,
        updated_at: now
      },
      { onConflict: 'trip_id,entity_type,entity_id' }
    );
    if (error) throw error;
  };

  const deleteEntity = async (entityType: EntityType, entityId: string) => {
    const { error } = await sb
      .from('tm4_entities')
      .delete()
      .eq('trip_id', tripId)
      .eq('entity_type', entityType)
      .eq('entity_id', entityId);
    if (error) throw error;
  };

  switch (op.type) {
    case 'upsert_expense': {
      const exp = op.payload as Expense;
      await upsertEntity('expense', exp.id, { ...exp, syncState: 'synced' });
      break;
    }
    case 'delete_expense':
      await deleteEntity('expense', (op.payload as { id: string }).id);
      break;
    case 'upsert_settlement': {
      const s = op.payload as SettlementRecord;
      await upsertEntity('settlement', s.id, { ...s, syncState: 'synced' });
      break;
    }
    case 'upsert_itinerary': {
      const evt = op.payload as ItineraryEvent;
      await upsertEntity('itinerary', evt.id, evt);
      break;
    }
    case 'update_trip': {
      const patch = op.payload as Partial<TripRoom>;
      const { data: current } = await sb.from('tm4_trips').select('payload').eq('id', tripId).single();
      const merged = { ...(current?.payload as TripRoom), ...patch, updatedAt: now };
      const { error } = await sb
        .from('tm4_trips')
        .update({ name: merged.name, payload: merged, updated_at: now })
        .eq('id', tripId);
      if (error) throw error;
      break;
    }
    case 'upsert_note': {
      const note = op.payload as SharedNote;
      await upsertEntity('note', note.id, note);
      break;
    }
    case 'delete_note':
      await deleteEntity('note', (op.payload as { id: string }).id);
      break;
    case 'upsert_checklist': {
      const item = op.payload as ChecklistItem;
      await upsertEntity('checklist', item.id, item);
      break;
    }
    case 'delete_checklist':
      await deleteEntity('checklist', (op.payload as { id: string }).id);
      break;
    case 'upsert_photo': {
      const photo = op.payload as GalleryPhoto;
      await upsertEntity('gallery', photo.id, photo);
      break;
    }
    case 'delete_photo':
      await deleteEntity('gallery', (op.payload as { id: string }).id);
      break;
    case 'upsert_attachment': {
      const att = op.payload as ExpenseAttachment;
      await upsertEntity('attachment', att.id, att);
      break;
    }
    case 'delete_attachment':
      await deleteEntity('attachment', (op.payload as { id: string }).id);
      break;
    case 'upsert_poll': {
      const poll = op.payload as GroupPoll;
      await upsertEntity('poll', poll.id, poll);
      break;
    }
    case 'delete_poll':
      await deleteEntity('poll', (op.payload as { id: string }).id);
      break;
    case 'upsert_location': {
      const loc = op.payload as SharedLocation;
      await upsertEntity('location', loc.id, loc);
      break;
    }
    case 'delete_location':
      await deleteEntity('location', (op.payload as { id: string }).id);
      break;
    case 'upsert_notification': {
      const notif = op.payload as AppNotification;
      await upsertEntity('notification', notif.id, notif);
      break;
    }
    case 'add_activity': {
      const act = op.payload as ActivityItem;
      await upsertEntity('activity', act.id, act);
      break;
    }
    case 'add_audit': {
      const entry = op.payload as AuditEntry;
      await upsertEntity('audit', entry.id, entry);
      break;
    }
  }
}

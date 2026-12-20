export type MemberId = 'abid' | 'fardin' | 'neha' | 'mimma';

export type PageId =
  | 'splash'
  | 'join'
  | 'home'
  | 'expense-detail'
  | 'progress'
  | 'map'
  | 'itinerary'
  | 'expenses'
  | 'members'
  | 'settlement'
  | 'budget'
  | 'activity'
  | 'notes'
  | 'checklist'
  | 'gallery'
  | 'polls'
  | 'weather'
  | 'ludo'
  | 'settings';

export type SmartChecklistStatus =
  | 'not_started'
  | 'waiting'
  | 'partially_submitted'
  | 'all_submitted'
  | 'needs_verification'
  | 'completed';

export type MemberContributionStatus = 'waiting' | 'submitted' | 'updated' | 'verified';

export type ExpenseJourneyStatus =
  | 'waiting'
  | 'in_progress'
  | 'needs_attention_underpaid'
  | 'needs_attention_overpaid'
  | 'verified';

export interface MemberExpenseEntry {
  memberId: MemberId;
  status: MemberContributionStatus;
  amountPoisha: number | null; // null = no response yet (NEVER conflated with ৳0!)
  equalSharePoisha: number;
  roundingAdjustmentPoisha: number;
  balancePoisha: number | null; // null until finalized (all 4 submitted & sum === total)
  recordedAt: string | null;
}

export interface ExpenseJourneyDetail {
  expenseId: string;
  orderNumber: number;
  groupTotalPoisha: number;
  equalSharePoisha: number;
  submittedCount: number;
  submittedSumPoisha: number;
  remainingPoisha: number; // positive = unpaid remaining, negative = excess overpaid
  isAllSubmitted: boolean;
  isExactMatch: boolean;
  isOverpaid: boolean;
  isUnderpaid: boolean;
  isFinalized: boolean;
  overallStatus: ExpenseJourneyStatus;
  memberEntries: MemberExpenseEntry[];
  suggestedTransfers: SuggestedTransfer[]; // EMPTY unless isFinalized === true
}

export type ExpenseCategory =
  | 'Transportation'
  | 'Hotel and Resort'
  | 'Food'
  | 'Shopping'
  | 'Activities'
  | 'Tickets'
  | 'Personal'
  | 'Miscellaneous';

export type AmountBasis = 'group_total' | 'per_person';

export type ExpenseStatus = 'planned' | 'confirmed';

export type PaymentMethod = 'Cash' | 'bKash' | 'Nagad' | 'Card' | 'Bank' | 'Other';

export type SyncState = 'local' | 'pending' | 'synced' | 'failed';

export type SettlementStatus =
  | 'suggested'
  | 'awaiting_payment'
  | 'pending'
  | 'paid'
  | 'awaiting_confirmation'
  | 'confirmed'
  | 'disputed';

export interface Member {
  id: MemberId;
  name: string;
  initials: string;
  avatarColor: string;
  gradient: string;
  tagline: string;
  role: 'organizer' | 'member';
  authUid?: string | null;
  email?: string | null;
  online?: boolean;
  joinedAt: string;
}

export interface Contribution {
  id: string;
  memberId: MemberId;
  amountPoisha: number; // integer poisha (1 BDT = 100 poisha)
  paymentStatus: 'paid' | 'pending';
  recordedAt: string;
}

export interface Expense {
  id: string;
  tripId: string;
  operationId: string; // idempotency key for offline queue deduplication
  title: string;
  inputAmountPoisha: number; // raw amount entered (either group total or per-person)
  amountBasis: AmountBasis;
  groupTotalPoisha: number; // derived: per_person ? input * 4 : input
  currency: 'BDT';
  date: string; // YYYY-MM-DD derived from tourMonth/tourYear + dayNumber
  dayNumber: number; // 1..5
  category: ExpenseCategory;
  paymentMethod: PaymentMethod;
  status: ExpenseStatus;
  isShared: boolean; // false for Personal expenses excluded from settlement
  contributions: Contribution[];
  location: string;
  notes: string;
  includedNote?: string;
  itineraryEventId?: string;
  createdBy: MemberId;
  updatedBy: MemberId;
  createdAt: string;
  updatedAt: string;
  syncState?: SyncState;
}

export interface SettlementRecord {
  id: string;
  tripId: string;
  operationId: string;
  payerId: MemberId;
  receiverId: MemberId;
  amountPoisha: number;
  status: SettlementStatus;
  method?: PaymentMethod;
  note?: string; // e.g., "[expense:plan-d1-hanif]" for per-expense settlement tracking
  markedPaidBy?: MemberId;
  markedPaidAt?: string;
  confirmedBy?: MemberId;
  confirmedAt?: string;
  createdAt: string;
  updatedAt: string;
  syncState?: SyncState;
}

export type ItineraryIconType =
  | 'bus-night'
  | 'bus-return'
  | 'mountain'
  | 'resort'
  | 'beach-resort'
  | 'auto'
  | 'hotel'
  | 'meal'
  | 'breakfast'
  | 'checkout'
  | 'explore'
  | 'beach'
  | 'pin';

export interface ItineraryEvent {
  id: string;
  tripId: string;
  dayNumber: number; // 1..5
  dayOfMonth: number; // 21..25
  title: string;
  subtitle: string;
  startTime: string;
  endTime?: string;
  location: string;
  description: string;
  icon: ItineraryIconType;
  transportMode?: 'bus' | 'auto' | 'none';
  accommodation?: string;
  mealInfo?: string;
  includedZeroCost?: boolean;
  plannedAmountPoisha?: number;
  linkedExpenseId?: string;
  importantNote?: string;
  imageUrl?: string;
  updatedAt: string;
}

export interface MapStop {
  id: string;
  order: number;
  name: string;
  shortLabel: string;
  dayNumber: number;
  type: 'city' | 'mountain' | 'resort' | 'hotel' | 'beach';
  lat: number;
  lng: number;
  coordStatus: 'verified' | 'approximate' | 'custom';
  coordSourceNote: string;
  transportToHere?: 'bus' | 'auto' | 'start';
  transportLabel?: string;
  description: string;
  imageUrl?: string;
  linkedEventIds: string[];
  linkedExpenseIds: string[];
}

export interface ActivityItem {
  id: string;
  tripId: string;
  operationId: string;
  memberId: MemberId;
  action: string;
  detail: string;
  entityType: 'expense' | 'settlement' | 'itinerary' | 'trip' | 'note' | 'checklist' | 'gallery' | 'member';
  entityId?: string;
  amountPoisha?: number;
  timestamp: string;
}

export interface AuditEntry {
  id: string;
  tripId: string;
  memberId: MemberId;
  entityType: 'expense' | 'settlement' | 'itinerary' | 'budget';
  entityId: string;
  action: 'created' | 'updated' | 'deleted' | 'confirmed' | 'paid';
  summary: string;
  previousValue?: string;
  newValue?: string;
  timestamp: string;
}

export interface SharedNote {
  id: string;
  tripId: string;
  title: string;
  content: string;
  category: 'General' | 'Tickets' | 'Stay' | 'Food' | 'Contacts' | 'Safety';
  pinned: boolean;
  createdBy: MemberId;
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  tripId: string;
  title: string;
  category: 'Documents' | 'Clothing' | 'Tech' | 'Health' | 'Beach' | 'Group Gear';
  assignedTo: MemberId | 'all';
  completed: boolean;
  updatedBy: MemberId;
  updatedAt: string;
}

export interface GalleryPhoto {
  id: string;
  tripId: string;
  title: string;
  caption: string;
  dayNumber: number;
  location: string;
  url: string;
  mediaType?: 'image' | 'video';
  reactions?: Partial<Record<MemberId, string>>; // one emoji reaction per member
  uploadedBy: MemberId;
  isBundled?: boolean;
  createdAt: string;
}

export interface ExpenseAttachment {
  id: string;
  tripId: string;
  expenseId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string; // compressed image/PDF data URL within free-tier quota
  docType: 'receipt' | 'ticket' | 'hotel' | 'other';
  ocrSummary?: {
    merchant?: string;
    amountText?: string;
    dateText?: string;
    receiptNumber?: string;
    verifiedBy?: MemberId;
    verifiedAt?: string;
  };
  uploadedBy: MemberId;
  createdAt: string;
}

export interface PollOption {
  id: string;
  label: string;
}

export interface GroupPoll {
  id: string;
  tripId: string;
  title: string;
  category: 'general' | 'food' | 'sightseeing' | 'activity' | 'expense_approval';
  options: PollOption[];
  votes: Partial<Record<MemberId, string>>; // strict one vote per member: memberId -> optionId
  deadline?: string;
  linkedExpenseId?: string;
  approvalStatus?: 'open' | 'approved' | 'rejected';
  closed?: boolean;
  createdBy: MemberId;
  createdAt: string;
  updatedAt: string;
}

export interface SharedLocation {
  id: string; // matches memberId (one active live point per member — NO history stored!)
  tripId: string;
  memberId: MemberId;
  lat: number;
  lng: number;
  accuracyMeters?: number;
  status: 'active' | 'paused';
  updatedAt: string;
}

export type NotificationCategory =
  | 'expense'
  | 'contribution'
  | 'settlement'
  | 'itinerary'
  | 'poll'
  | 'reminder';

export interface AppNotification {
  id: string;
  tripId: string;
  title: string;
  body: string;
  category?: NotificationCategory;
  eventId?: string; // idempotency key to prevent duplicate notifications
  targetPage: PageId;
  targetExpenseId?: string;
  createdBy: MemberId;
  readBy: MemberId[];
  createdAt: string;
}

export interface BudgetTarget {
  category: ExpenseCategory;
  plannedAmountPoisha: number;
}

export interface TripRoom {
  id: string;
  name: string;
  tagline: string;
  tourYear: number;
  tourMonth: number; // 1..12
  startDay: number; // 21
  endDay: number; // 25
  currency: 'BDT';
  inviteCode: string;
  budgetAlertPercent: number; // e.g., 85%
  createdBy: MemberId;
  createdAt: string;
  updatedAt: string;
  memberUids: string[];
  budgetTargets: BudgetTarget[];
  mapStops: MapStop[];
}

export interface QueuedOperation {
  id: string; // matches operationId
  type:
    | 'upsert_expense'
    | 'delete_expense'
    | 'upsert_settlement'
    | 'upsert_itinerary'
    | 'update_trip'
    | 'upsert_note'
    | 'delete_note'
    | 'upsert_checklist'
    | 'delete_checklist'
    | 'upsert_photo'
    | 'delete_photo'
    | 'upsert_attachment'
    | 'delete_attachment'
    | 'upsert_poll'
    | 'delete_poll'
    | 'upsert_location'
    | 'delete_location'
    | 'upsert_notification'
    | 'add_activity'
    | 'add_audit';
  payload: unknown;
  status: 'pending' | 'syncing' | 'failed';
  attempts: number;
  lastError?: string;
  createdAt: string;
}

export interface MemberBalance {
  memberId: MemberId;
  totalPaidPoisha: number; // actual confirmed shared contributions
  personalPaidPoisha: number; // personal expenses excluded from group settlement
  equalSharePoisha: number; // share of confirmed shared expenses
  roundingAdjustmentPoisha: number; // +1 poisha adjustments received deterministically
  rawNetBalancePoisha: number; // paid - share (before settlement transfers)
  settlementPaidOutPoisha: number; // confirmed transfers sent by member
  settlementReceivedPoisha: number; // confirmed transfers received by member
  netBalancePoisha: number; // remaining net balance after confirmed settlements
}

export interface SuggestedTransfer {
  id: string;
  payerId: MemberId;
  receiverId: MemberId;
  amountPoisha: number;
}

export interface FinancialSummary {
  totalPlannedPoisha: number;
  plannedPerPersonPoisha: number;
  totalConfirmedSharedPoisha: number;
  confirmedSharedPerPersonPoisha: number;
  totalPersonalPoisha: number;
  totalActualContributionsPoisha: number;
  remainingPlannedBudgetPoisha: number;
  totalRoundingRemainderPoisha: number;
  memberBalances: MemberBalance[];
  rawSuggestedTransfers: SuggestedTransfer[];
  remainingSuggestedTransfers: SuggestedTransfer[];
  balanceChecksumPoisha: number; // must ALWAYS be 0
  rawChecksumPoisha: number; // must ALWAYS be 0
  byCategory: Record<ExpenseCategory, { plannedPoisha: number; actualPoisha: number }>;
  byDay: Record<number, { plannedPoisha: number; actualPoisha: number }>;
}

export interface TripState {
  trip: TripRoom;
  members: Member[];
  expenses: Expense[];
  settlements: SettlementRecord[];
  itinerary: ItineraryEvent[];
  activities: ActivityItem[];
  auditLog: AuditEntry[];
  notes: SharedNote[];
  checklist: ChecklistItem[];
  gallery: GalleryPhoto[];
  attachments: ExpenseAttachment[];
  polls: GroupPoll[];
  locations: SharedLocation[];
  notifications: AppNotification[];
}

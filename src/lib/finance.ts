import {
  Contribution,
  Expense,
  ExpenseCategory,
  ExpenseJourneyDetail,
  ExpenseJourneyStatus,
  FinancialSummary,
  MemberBalance,
  MemberContributionStatus,
  MemberExpenseEntry,
  MemberId,
  SettlementRecord,
  SmartChecklistStatus,
  SuggestedTransfer
} from '../types/tripmate';

/** Canonical exact 13-step chronological tour expense journey order. */
export const JOURNEY_EXPENSE_IDS: readonly string[] = [
  'plan-d1-hanif',
  'plan-d2-resort',
  'plan-d2-food',
  'plan-d3-transport',
  'plan-d3-package',
  'plan-d4-auto',
  'plan-d4-hotel',
  'plan-d4-lunch',
  'plan-d4-dinner',
  'plan-d5-lunch',
  'plan-d5-auto',
  'plan-d5-dinner',
  'plan-d5-sleeper'
] as const;

/** Canonical deterministic member order for equal splits & remainder allocation. */
export const CANONICAL_MEMBER_IDS: readonly MemberId[] = [
  'abid',
  'fardin',
  'neha',
  'mimma'
] as const;

export const MEMBER_COUNT = 4;

export const ALL_CATEGORIES: readonly ExpenseCategory[] = [
  'Transportation',
  'Hotel and Resort',
  'Food',
  'Shopping',
  'Activities',
  'Tickets',
  'Personal',
  'Miscellaneous'
] as const;

/** Convert BDT (number or numeric string) safely into integer poisha (1 BDT = 100 poisha). */
export function bdtToPoisha(bdt: number | string): number {
  const num = typeof bdt === 'string' ? Number.parseFloat(bdt.replace(/,/g, '')) : bdt;
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

/** Convert integer poisha back to BDT numeric value. */
export function poishaToBdt(poisha: number): number {
  return Math.round(poisha) / 100;
}

/** Derive group total in poisha from entered amount and amount basis. */
export function computeGroupTotalPoisha(
  inputAmountPoisha: number,
  amountBasis: 'group_total' | 'per_person',
  memberCount: number = MEMBER_COUNT
): number {
  const safe = Math.max(0, Math.round(inputAmountPoisha));
  return amountBasis === 'per_person' ? safe * memberCount : safe;
}

/**
 * Deterministic equal split across 4 members using integer poisha.
 * Remainder (0..3 poisha) is assigned +1 poisha each to the first `remainder` members
 * in canonical order (abid -> fardin -> neha -> mimma).
 * Guarantee: sum(shares) === totalPoisha EXACTLY.
 */
export function splitEquallyPoisha(
  totalPoisha: number,
  memberIds: readonly MemberId[] = CANONICAL_MEMBER_IDS
): { shares: Record<MemberId, number>; adjustments: Record<MemberId, number>; remainder: number } {
  const count = memberIds.length;
  const safeTotal = Math.round(totalPoisha);
  const base = Math.trunc(safeTotal / count);
  const remainder = safeTotal - base * count;

  const shares = {} as Record<MemberId, number>;
  const adjustments = {} as Record<MemberId, number>;

  for (let i = 0; i < count; i++) {
    const id = memberIds[i];
    const adj = remainder > 0 && i < remainder ? 1 : remainder < 0 && i < Math.abs(remainder) ? -1 : 0;
    shares[id] = base + adj;
    adjustments[id] = adj;
  }

  return { shares, adjustments, remainder };
}

/** Sum confirmed/paid contributions on an expense. */
export function sumPaidContributionsPoisha(contributions: Contribution[]): number {
  return contributions
    .filter((c) => c.paymentStatus === 'paid')
    .reduce((acc, c) => acc + Math.round(c.amountPoisha), 0);
}

/** Sum all contributions (regardless of pending/paid status). */
export function sumAllContributionsPoisha(contributions: Contribution[]): number {
  return contributions.reduce((acc, c) => acc + Math.round(c.amountPoisha), 0);
}

/**
 * Minimum-transfer settlement engine (greedy max-creditor / max-debtor matching).
 * Guarantees at most N-1 transfers (<= 3 transfers for 4 friends) and exact zero residue.
 */
export function calculateMinTransfers(
  balances: Array<{ memberId: MemberId; netBalancePoisha: number }>
): SuggestedTransfer[] {
  const debtors = balances
    .filter((b) => Math.round(b.netBalancePoisha) < 0)
    .map((b) => ({ memberId: b.memberId, amount: Math.abs(Math.round(b.netBalancePoisha)) }))
    .sort((a, b) => b.amount - a.amount || CANONICAL_MEMBER_IDS.indexOf(a.memberId) - CANONICAL_MEMBER_IDS.indexOf(b.memberId));

  const creditors = balances
    .filter((b) => Math.round(b.netBalancePoisha) > 0)
    .map((b) => ({ memberId: b.memberId, amount: Math.round(b.netBalancePoisha) }))
    .sort((a, b) => b.amount - a.amount || CANONICAL_MEMBER_IDS.indexOf(a.memberId) - CANONICAL_MEMBER_IDS.indexOf(b.memberId));

  const transfers: SuggestedTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    if (transferAmount > 0) {
      transfers.push({
        id: `${debtor.memberId}->${creditor.memberId}-${transferAmount}`,
        payerId: debtor.memberId,
        receiverId: creditor.memberId,
        amountPoisha: transferAmount
      });
    }

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return transfers;
}

/**
 * Full group financial engine.
 * Rules strictly enforced:
 * 1. Planned expenses NEVER affect settlement balances or actual totals.
 * 2. Personal (isShared === false) expenses NEVER affect equal group settlement.
 * 3. Settlement transfers are NEVER added to shared expense totals.
 * 4. All calculations run in integer poisha; balanceChecksumPoisha is always 0.
 */
export function computeFinancialSummary(
  expenses: Expense[],
  settlements: SettlementRecord[],
  memberIds: readonly MemberId[] = CANONICAL_MEMBER_IDS
): FinancialSummary {
  const byCategory = {} as Record<ExpenseCategory, { plannedPoisha: number; actualPoisha: number }>;
  for (const cat of ALL_CATEGORIES) {
    byCategory[cat] = { plannedPoisha: 0, actualPoisha: 0 };
  }

  const byDay: Record<number, { plannedPoisha: number; actualPoisha: number }> = {
    1: { plannedPoisha: 0, actualPoisha: 0 },
    2: { plannedPoisha: 0, actualPoisha: 0 },
    3: { plannedPoisha: 0, actualPoisha: 0 },
    4: { plannedPoisha: 0, actualPoisha: 0 },
    5: { plannedPoisha: 0, actualPoisha: 0 }
  };

  let totalPlannedPoisha = 0;
  let totalConfirmedSharedPoisha = 0;
  let totalPersonalPoisha = 0;
  let totalActualContributionsPoisha = 0;
  let totalRoundingRemainderPoisha = 0;

  const balanceMap = new Map<MemberId, MemberBalance>();
  for (const id of memberIds) {
    balanceMap.set(id, {
      memberId: id,
      totalPaidPoisha: 0,
      personalPaidPoisha: 0,
      equalSharePoisha: 0,
      roundingAdjustmentPoisha: 0,
      rawNetBalancePoisha: 0,
      settlementPaidOutPoisha: 0,
      settlementReceivedPoisha: 0,
      netBalancePoisha: 0
    });
  }

  for (const exp of expenses) {
    const groupTotal = Math.round(exp.groupTotalPoisha);
    const dayKey = exp.dayNumber >= 1 && exp.dayNumber <= 5 ? exp.dayNumber : 1;

    if (!byCategory[exp.category]) {
      byCategory[exp.category] = { plannedPoisha: 0, actualPoisha: 0 };
    }
    if (!byDay[dayKey]) {
      byDay[dayKey] = { plannedPoisha: 0, actualPoisha: 0 };
    }

    if (exp.status === 'planned') {
      if (exp.isShared) {
        totalPlannedPoisha += groupTotal;
        byCategory[exp.category].plannedPoisha += groupTotal;
        byDay[dayKey].plannedPoisha += groupTotal;
      }
      // STRICT: Planned expenses never affect actual balances or settlement
      continue;
    }

    // Confirmed expense
    if (!exp.isShared) {
      totalPersonalPoisha += groupTotal;
      byCategory[exp.category].actualPoisha += groupTotal;
      for (const c of exp.contributions) {
        if (c.paymentStatus === 'paid') {
          const mb = balanceMap.get(c.memberId);
          if (mb) mb.personalPaidPoisha += Math.round(c.amountPoisha);
        }
      }
      continue;
    }

    // Confirmed shared expense — compute paid contributions sum to protect against double-counting / partial entry
    const paidSum = sumPaidContributionsPoisha(exp.contributions);
    const effectiveSharedTotal = groupTotal;

    totalConfirmedSharedPoisha += effectiveSharedTotal;
    totalActualContributionsPoisha += paidSum;
    byCategory[exp.category].actualPoisha += effectiveSharedTotal;
    byDay[dayKey].actualPoisha += effectiveSharedTotal;

    // Split the actual paid pool equally so the invariant sum(netBalance) === 0 holds strictly
    // even if a user logs a partial payment before remaining payers record their share.
    const { shares, adjustments, remainder } = splitEquallyPoisha(paidSum, memberIds);
    totalRoundingRemainderPoisha += remainder;

    for (const id of memberIds) {
      const mb = balanceMap.get(id)!;
      mb.equalSharePoisha += shares[id];
      mb.roundingAdjustmentPoisha += adjustments[id];
    }

    for (const c of exp.contributions) {
      if (c.paymentStatus === 'paid') {
        const mb = balanceMap.get(c.memberId);
        if (mb) {
          mb.totalPaidPoisha += Math.round(c.amountPoisha);
        }
      }
    }
  }

  // Apply ONLY confirmed settlement transfers (never adds to shared expense totals!)
  for (const s of settlements) {
    if (s.status !== 'confirmed') continue;
    const amt = Math.round(s.amountPoisha);
    const payer = balanceMap.get(s.payerId);
    const receiver = balanceMap.get(s.receiverId);
    if (payer) payer.settlementPaidOutPoisha += amt;
    if (receiver) receiver.settlementReceivedPoisha += amt;
  }

  const memberBalances: MemberBalance[] = memberIds.map((id) => {
    const mb = balanceMap.get(id)!;
    mb.rawNetBalancePoisha = mb.totalPaidPoisha - mb.equalSharePoisha;
    mb.netBalancePoisha =
      mb.rawNetBalancePoisha + mb.settlementPaidOutPoisha - mb.settlementReceivedPoisha;
    return mb;
  });

  const rawChecksumPoisha = memberBalances.reduce((acc, b) => acc + b.rawNetBalancePoisha, 0);
  const balanceChecksumPoisha = memberBalances.reduce((acc, b) => acc + b.netBalancePoisha, 0);

  const rawSuggestedTransfers = calculateMinTransfers(
    memberBalances.map((b) => ({ memberId: b.memberId, netBalancePoisha: b.rawNetBalancePoisha }))
  );

  const remainingSuggestedTransfers = calculateMinTransfers(
    memberBalances.map((b) => ({ memberId: b.memberId, netBalancePoisha: b.netBalancePoisha }))
  );

  const { shares: plannedShares } = splitEquallyPoisha(totalPlannedPoisha, memberIds);
  const { shares: confirmedShares } = splitEquallyPoisha(totalConfirmedSharedPoisha, memberIds);

  return {
    totalPlannedPoisha,
    plannedPerPersonPoisha: plannedShares[memberIds[0]] ?? 0,
    totalConfirmedSharedPoisha,
    confirmedSharedPerPersonPoisha: confirmedShares[memberIds[0]] ?? 0,
    totalPersonalPoisha,
    totalActualContributionsPoisha,
    remainingPlannedBudgetPoisha: totalPlannedPoisha - totalConfirmedSharedPoisha,
    totalRoundingRemainderPoisha,
    memberBalances,
    rawSuggestedTransfers,
    remainingSuggestedTransfers,
    balanceChecksumPoisha,
    rawChecksumPoisha,
    byCategory,
    byDay
  };
}

/** Validate that contributions match group total (detects double-counting or shortfall). */
export function validateContributions(
  groupTotalPoisha: number,
  contributions: Contribution[]
): { sumPoisha: number; diffPoisha: number; isExact: boolean; isOver: boolean; isUnder: boolean } {
  const sumPoisha = sumPaidContributionsPoisha(contributions);
  const diffPoisha = sumPoisha - Math.round(groupTotalPoisha);
  return {
    sumPoisha,
    diffPoisha,
    isExact: diffPoisha === 0,
    isOver: diffPoisha > 0,
    isUnder: diffPoisha < 0
  };
}

/** Sort expenses in the exact 1..13 guided journey order (extra custom expenses appended by day). */
export function sortExpensesChronologically(expenses: Expense[]): Expense[] {
  return [...expenses].sort((a, b) => {
    const idxA = JOURNEY_EXPENSE_IDS.indexOf(a.id);
    const idxB = JOURNEY_EXPENSE_IDS.indexOf(b.id);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.dayNumber - b.dayNumber || a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * Retrieve a single member's submission record on an expense.
 * STRICT: distinguishes missing response ('waiting', null) vs explicit ৳0 ('submitted', 0).
 */
export function getMemberContributionEntry(
  expense: Expense,
  memberId: MemberId
): { status: Exclude<MemberContributionStatus, 'verified'>; amountPoisha: number | null; recordedAt: string | null } {
  // Keep latest entry per member to prevent double-counting if duplicate rows ever exist
  const matches = expense.contributions.filter(
    (c) => c.memberId === memberId && c.paymentStatus === 'paid'
  );
  if (matches.length === 0) {
    return { status: 'waiting', amountPoisha: null, recordedAt: null };
  }
  const latest = matches.reduce((best, cur) =>
    (cur.recordedAt || '').localeCompare(best.recordedAt || '') >= 0 ? cur : best
  );
  const isUpdated = latest.id.startsWith('upd-');
  return {
    status: isUpdated ? 'updated' : 'submitted',
    amountPoisha: Math.max(0, Math.round(latest.amountPoisha)),
    recordedAt: latest.recordedAt || null
  };
}

/**
 * Replace ONLY the target member's contribution in an expense (duplicate-proof).
 * Preserves the exact 5-key Firestore schema: id, memberId, amountPoisha, paymentStatus, recordedAt.
 * If the member previously submitted, marks id prefix with `upd-` so the UI shows "Updated".
 */
export function upsertSingleMemberContribution(
  expense: Expense,
  memberId: MemberId,
  amountPoisha: number,
  nowIso: string = new Date().toISOString()
): Contribution[] {
  const hadPrevious = expense.contributions.some(
    (c) => c.memberId === memberId && c.paymentStatus === 'paid'
  );
  const others = expense.contributions.filter((c) => c.memberId !== memberId);
  const updated: Contribution = {
    id: `${hadPrevious ? 'upd' : 'sub'}-${memberId}`,
    memberId,
    amountPoisha: Math.max(0, Math.round(amountPoisha)),
    paymentStatus: 'paid',
    recordedAt: nowIso
  };
  return [...others, updated].sort(
    (a, b) => CANONICAL_MEMBER_IDS.indexOf(a.memberId) - CANONICAL_MEMBER_IDS.indexOf(b.memberId)
  );
}

/**
 * Per-expense automatic calculation & settlement engine.
 * STRICT RULES:
 * 1. Missing responses are NEVER treated as ৳0.
 * 2. Settlement is ONLY finalized when ALL 4 members have submitted AND sum === groupTotalPoisha.
 * 3. Overpaid or underpaid totals surface "needs attention" warnings with zero invalid transfers.
 */
export function computeExpenseJourneyDetail(
  expense: Expense,
  orderNumber: number = 1,
  memberIds: readonly MemberId[] = CANONICAL_MEMBER_IDS
): ExpenseJourneyDetail {
  const groupTotalPoisha = Math.max(0, Math.round(expense.groupTotalPoisha));
  const { shares, adjustments } = splitEquallyPoisha(groupTotalPoisha, memberIds);

  let submittedCount = 0;
  let submittedSumPoisha = 0;

  const rawEntries = memberIds.map((memberId) => {
    const info = getMemberContributionEntry(expense, memberId);
    if (info.status !== 'waiting' && info.amountPoisha !== null) {
      submittedCount++;
      submittedSumPoisha += info.amountPoisha;
    }
    return { memberId, ...info };
  });

  const remainingPoisha = groupTotalPoisha - submittedSumPoisha;
  const isAllSubmitted = submittedCount === memberIds.length;
  const isExactMatch = submittedSumPoisha === groupTotalPoisha;
  const isOverpaid = submittedSumPoisha > groupTotalPoisha;
  const isUnderpaid = submittedSumPoisha < groupTotalPoisha;
  const isFinalized = isAllSubmitted && isExactMatch;

  let overallStatus: ExpenseJourneyStatus;
  if (isFinalized) {
    overallStatus = 'verified';
  } else if (isOverpaid) {
    overallStatus = 'needs_attention_overpaid';
  } else if (isAllSubmitted && isUnderpaid) {
    overallStatus = 'needs_attention_underpaid';
  } else if (submittedCount > 0) {
    overallStatus = 'in_progress';
  } else {
    overallStatus = 'waiting';
  }

  const memberEntries: MemberExpenseEntry[] = rawEntries.map((entry) => ({
    memberId: entry.memberId,
    status: isFinalized ? 'verified' : entry.status,
    amountPoisha: entry.amountPoisha,
    equalSharePoisha: shares[entry.memberId],
    roundingAdjustmentPoisha: adjustments[entry.memberId],
    balancePoisha:
      isFinalized && entry.amountPoisha !== null
        ? entry.amountPoisha - shares[entry.memberId]
        : null,
    recordedAt: entry.recordedAt
  }));

  const suggestedTransfers = isFinalized
    ? calculateMinTransfers(
        memberEntries.map((e) => ({
          memberId: e.memberId,
          netBalancePoisha: e.balancePoisha ?? 0
        }))
      )
    : [];

  return {
    expenseId: expense.id,
    orderNumber,
    groupTotalPoisha,
    equalSharePoisha: shares[memberIds[0]] ?? 0,
    submittedCount,
    submittedSumPoisha,
    remainingPoisha,
    isAllSubmitted,
    isExactMatch,
    isOverpaid,
    isUnderpaid,
    isFinalized,
    overallStatus,
    memberEntries,
    suggestedTransfers
  };
}

/** Group completion progress summary across all shared journey expenses (e.g. Abid: 13/13). */
export function computeMemberSubmissionProgress(
  expenses: Expense[],
  memberIds: readonly MemberId[] = CANONICAL_MEMBER_IDS
): Record<MemberId, { submitted: number; total: number; pendingIds: string[] }> {
  const shared = sortExpensesChronologically(expenses.filter((e) => e.isShared));
  const result = {} as Record<MemberId, { submitted: number; total: number; pendingIds: string[] }>;

  for (const id of memberIds) {
    const pendingIds: string[] = [];
    let submitted = 0;
    for (const exp of shared) {
      const entry = getMemberContributionEntry(exp, id);
      if (entry.status !== 'waiting') {
        submitted++;
      } else {
        pendingIds.push(exp.id);
      }
    }
    result[id] = { submitted, total: shared.length, pendingIds };
  }

  return result;
}

export interface LiveRefundPreview {
  memberId: MemberId;
  paidPoisha: number;
  equalSharePoisha: number;
  deltaPoisha: number; // positive = will get back, negative = owes, 0 = settled
  isPreview: boolean; // true if not all 4 submitted/exact yet
  isFinalized: boolean;
  /** Exact people to collect from (if delta > 0) or pay to (if delta < 0) */
  counterparties: Array<{
    memberId: MemberId;
    amountPoisha: number;
    memberStatus: 'waiting' | 'submitted' | 'updated' | 'verified';
  }>;
}

/**
 * Compute side-by-side "how much I get back / owe and from whom" for a specific member on an expense.
 * - Never mutates any stored data or finalizes premature settlements.
 * - When finalized (4/4 exact), returns the exact verified min-transfer counterparties (isPreview: false).
 * - When still incomplete, computes a transparent live estimate (isPreview: true) so a member who
 *   paid extra immediately sees who needs to cover the equal ÷4 share.
 */
export function computeLiveRefundPreview(
  expense: Expense,
  memberId: MemberId,
  overrideMyPaidPoisha?: number | null,
  memberIds: readonly MemberId[] = CANONICAL_MEMBER_IDS
): LiveRefundPreview | null {
  const effectiveContributions =
    overrideMyPaidPoisha !== undefined && overrideMyPaidPoisha !== null
      ? upsertSingleMemberContribution(expense, memberId, overrideMyPaidPoisha, new Date().toISOString())
      : expense.contributions;

  const detail = computeExpenseJourneyDetail({ ...expense, contributions: effectiveContributions }, 1, memberIds);
  const myEntry = detail.memberEntries.find((m) => m.memberId === memberId);
  if (!myEntry || myEntry.amountPoisha === null) return null;

  const paidPoisha = myEntry.amountPoisha;
  const equalSharePoisha = myEntry.equalSharePoisha;
  const deltaPoisha = paidPoisha - equalSharePoisha;

  if (deltaPoisha === 0) {
    return {
      memberId,
      paidPoisha,
      equalSharePoisha,
      deltaPoisha: 0,
      isPreview: !detail.isFinalized,
      isFinalized: detail.isFinalized,
      counterparties: []
    };
  }

  // Case 1: Finalized (all 4 submitted & sum === groupTotal) -> exact min-transfers
  if (detail.isFinalized) {
    const list = detail.suggestedTransfers
      .filter((t) => (deltaPoisha > 0 ? t.receiverId === memberId : t.payerId === memberId))
      .map((t) => ({
        memberId: deltaPoisha > 0 ? t.payerId : t.receiverId,
        amountPoisha: t.amountPoisha,
        memberStatus: 'verified' as const
      }));
    return {
      memberId,
      paidPoisha,
      equalSharePoisha,
      deltaPoisha,
      isPreview: false,
      isFinalized: true,
      counterparties: list
    };
  }

  // Case 2: Incomplete live preview — treat each member's current gap against their equal ÷4 share
  // (waiting members count as ৳0 *only for this clearly labeled preview* so the payer sees who owes ÷4!)
  const balances = detail.memberEntries.map((entry) => ({
    memberId: entry.memberId,
    netBalancePoisha: (entry.amountPoisha ?? 0) - entry.equalSharePoisha
  }));

  // If the user paid extra (`deltaPoisha > 0`), match their receivable against others who have paid less than share
  const statusMap = new Map(detail.memberEntries.map((e) => [e.memberId, e.status]));

  if (deltaPoisha > 0) {
    let remainingToCollect = deltaPoisha;
    const counterparties: LiveRefundPreview['counterparties'] = [];

    // Prioritize confirmed underpayers first, then waiting members in canonical order
    const candidates = balances
      .filter((b) => b.memberId !== memberId && b.netBalancePoisha < 0)
      .sort((a, b) => {
        const aWait = statusMap.get(a.memberId) === 'waiting' ? 1 : 0;
        const bWait = statusMap.get(b.memberId) === 'waiting' ? 1 : 0;
        if (aWait !== bWait) return aWait - bWait;
        return a.netBalancePoisha - b.netBalancePoisha;
      });

    for (const cand of candidates) {
      if (remainingToCollect <= 0) break;
      const take = Math.min(remainingToCollect, Math.abs(cand.netBalancePoisha));
      if (take > 0) {
        counterparties.push({
          memberId: cand.memberId,
          amountPoisha: take,
          memberStatus: statusMap.get(cand.memberId) ?? 'waiting'
        });
        remainingToCollect -= take;
      }
    }

    return {
      memberId,
      paidPoisha,
      equalSharePoisha,
      deltaPoisha,
      isPreview: true,
      isFinalized: false,
      counterparties
    };
  }

  // User paid less than equal share (`deltaPoisha < 0`) -> show who has overpaid so far
  let remainingToPay = Math.abs(deltaPoisha);
  const counterparties: LiveRefundPreview['counterparties'] = [];
  const creditors = balances
    .filter((b) => b.memberId !== memberId && b.netBalancePoisha > 0)
    .sort((a, b) => b.netBalancePoisha - a.netBalancePoisha);

  for (const cred of creditors) {
    if (remainingToPay <= 0) break;
    const pay = Math.min(remainingToPay, cred.netBalancePoisha);
    if (pay > 0) {
      counterparties.push({
        memberId: cred.memberId,
        amountPoisha: pay,
        memberStatus: statusMap.get(cred.memberId) ?? 'submitted'
      });
      remainingToPay -= pay;
    }
  }

  return {
    memberId,
    paidPoisha,
    equalSharePoisha,
    deltaPoisha,
    isPreview: true,
    isFinalized: false,
    counterparties
  };
}

/** Map expense journey detail to the 6 Smart Expense Checklist states (Feature 1). */
export function getSmartChecklistStatus(detail: ExpenseJourneyDetail): SmartChecklistStatus {
  if (detail.isFinalized) return 'completed';
  if (detail.isOverpaid || (detail.isAllSubmitted && detail.isUnderpaid)) {
    return 'needs_verification';
  }
  if (detail.isAllSubmitted) return 'all_submitted';
  if (detail.submittedCount > 0) return 'partially_submitted';
  return 'not_started';
}

export interface WhosNextItem {
  expenseId: string;
  orderNumber: number;
  expenseTitle: string;
  waitingMemberIds: MemberId[];
  submittedCount: number;
  updatedAt: string;
  overallStatus: ExpenseJourneyStatus;
}

/** Identify pending expenses and which members have NOT submitted yet (Feature 3). */
export function getWhosNextQueue(expenses: Expense[]): WhosNextItem[] {
  const ordered = sortExpensesChronologically(expenses.filter((e) => e.isShared));
  const queue: WhosNextItem[] = [];
  ordered.forEach((exp, idx) => {
    const detail = computeExpenseJourneyDetail(exp, idx + 1);
    const waitingMemberIds = detail.memberEntries
      .filter((e) => e.status === 'waiting')
      .map((e) => e.memberId);
    if (waitingMemberIds.length > 0 || !detail.isFinalized) {
      queue.push({
        expenseId: exp.id,
        orderNumber: idx + 1,
        expenseTitle: exp.title,
        waitingMemberIds,
        submittedCount: detail.submittedCount,
        updatedAt: exp.updatedAt || exp.createdAt,
        overallStatus: detail.overallStatus
      });
    }
  });
  return queue;
}

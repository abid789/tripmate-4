import { describe, expect, it } from 'vitest';
import {
  bdtToPoisha,
  calculateMinTransfers,
  computeExpenseJourneyDetail,
  computeFinancialSummary,
  computeGroupTotalPoisha,
  computeLiveRefundPreview,
  computeMemberSubmissionProgress,
  getSmartChecklistStatus,
  getWhosNextQueue,
  JOURNEY_EXPENSE_IDS,
  sortExpensesChronologically,
  splitEquallyPoisha,
  upsertSingleMemberContribution,
  validateContributions
} from './finance';
import { INITIAL_PLANNED_EXPENSES } from '../data/seedData';
import type { Expense, SettlementRecord } from '../types/tripmate';

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'exp-1',
    tripId: 'trip-1',
    operationId: 'op-1',
    title: 'Test Expense',
    inputAmountPoisha: bdtToPoisha(2000),
    amountBasis: 'group_total',
    groupTotalPoisha: bdtToPoisha(2000),
    currency: 'BDT',
    date: '2026-12-21',
    dayNumber: 1,
    category: 'Transportation',
    paymentMethod: 'Cash',
    status: 'confirmed',
    isShared: true,
    contributions: [],
    location: 'Dhaka',
    notes: '',
    createdBy: 'abid',
    updatedBy: 'abid',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    ...overrides
  };
}

describe('TRIPMATE 4 Financial Engine', () => {
  it('verifies the initial planned budget equals exactly ৳34,500 (৳8,625 per person)', () => {
    const summary = computeFinancialSummary(INITIAL_PLANNED_EXPENSES, []);
    expect(summary.totalPlannedPoisha).toBe(bdtToPoisha(34500));
    expect(summary.plannedPerPersonPoisha).toBe(bdtToPoisha(8625));
    // Planned expenses MUST NOT affect actual totals or settlement balances
    expect(summary.totalConfirmedSharedPoisha).toBe(0);
    expect(summary.totalActualContributionsPoisha).toBe(0);
    expect(summary.remainingSuggestedTransfers).toHaveLength(0);
    expect(summary.balanceChecksumPoisha).toBe(0);
    for (const mb of summary.memberBalances) {
      expect(mb.netBalancePoisha).toBe(0);
      expect(mb.totalPaidPoisha).toBe(0);
      expect(mb.equalSharePoisha).toBe(0);
    }
  });

  it('passes the required ৳2,000 multi-payer calculation test exactly', () => {
    const exp = makeExpense({
      groupTotalPoisha: bdtToPoisha(2000),
      inputAmountPoisha: bdtToPoisha(2000),
      contributions: [
        { id: 'c1', memberId: 'abid', amountPoisha: bdtToPoisha(1150), paymentStatus: 'paid', recordedAt: '' },
        { id: 'c2', memberId: 'fardin', amountPoisha: bdtToPoisha(500), paymentStatus: 'paid', recordedAt: '' },
        { id: 'c3', memberId: 'neha', amountPoisha: bdtToPoisha(350), paymentStatus: 'paid', recordedAt: '' },
        { id: 'c4', memberId: 'mimma', amountPoisha: bdtToPoisha(0), paymentStatus: 'paid', recordedAt: '' }
      ]
    });

    const summary = computeFinancialSummary([exp], []);
    const byId = Object.fromEntries(summary.memberBalances.map((m) => [m.memberId, m]));

    expect(byId.abid.totalPaidPoisha).toBe(bdtToPoisha(1150));
    expect(byId.abid.equalSharePoisha).toBe(bdtToPoisha(500));
    expect(byId.abid.netBalancePoisha).toBe(bdtToPoisha(650));

    expect(byId.fardin.totalPaidPoisha).toBe(bdtToPoisha(500));
    expect(byId.fardin.equalSharePoisha).toBe(bdtToPoisha(500));
    expect(byId.fardin.netBalancePoisha).toBe(0);

    expect(byId.neha.totalPaidPoisha).toBe(bdtToPoisha(350));
    expect(byId.neha.equalSharePoisha).toBe(bdtToPoisha(500));
    expect(byId.neha.netBalancePoisha).toBe(bdtToPoisha(-150));

    expect(byId.mimma.totalPaidPoisha).toBe(0);
    expect(byId.mimma.equalSharePoisha).toBe(bdtToPoisha(500));
    expect(byId.mimma.netBalancePoisha).toBe(bdtToPoisha(-500));

    expect(summary.balanceChecksumPoisha).toBe(0);
    expect(summary.rawSuggestedTransfers).toEqual([
      { id: 'mimma->abid-50000', payerId: 'mimma', receiverId: 'abid', amountPoisha: bdtToPoisha(500) },
      { id: 'neha->abid-15000', payerId: 'neha', receiverId: 'abid', amountPoisha: bdtToPoisha(150) }
    ]);
  });

  it('handles per-person vs group-total amount basis correctly', () => {
    expect(computeGroupTotalPoisha(bdtToPoisha(200), 'group_total')).toBe(bdtToPoisha(200));
    expect(computeGroupTotalPoisha(bdtToPoisha(200), 'per_person')).toBe(bdtToPoisha(800));
    // Day 5 reserved auto must be ৳1,000 group total, NOT ৳4,000
    const auto = INITIAL_PLANNED_EXPENSES.find((e) => e.id === 'plan-d5-auto');
    expect(auto?.amountBasis).toBe('group_total');
    expect(auto?.groupTotalPoisha).toBe(bdtToPoisha(1000));
  });

  it('handles deterministic poisha rounding so sum of balances ALWAYS equals zero', () => {
    const { shares, adjustments, remainder } = splitEquallyPoisha(10003); // ৳100.03 / 4 = 2500.75 poisha
    expect(remainder).toBe(3);
    expect(shares.abid).toBe(2501);
    expect(shares.fardin).toBe(2501);
    expect(shares.neha).toBe(2501);
    expect(shares.mimma).toBe(2500);
    expect(adjustments.abid).toBe(1);
    expect(adjustments.mimma).toBe(0);
    expect(shares.abid + shares.fardin + shares.neha + shares.mimma).toBe(10003);

    const oddExp = makeExpense({
      groupTotalPoisha: 10003,
      contributions: [
        { id: 'c1', memberId: 'mimma', amountPoisha: 10003, paymentStatus: 'paid', recordedAt: '' }
      ]
    });
    const summary = computeFinancialSummary([oddExp], []);
    expect(summary.balanceChecksumPoisha).toBe(0);
    expect(summary.totalRoundingRemainderPoisha).toBe(3);
  });

  it('excludes personal expenses from equal group settlement', () => {
    const personalExp = makeExpense({
      id: 'exp-personal',
      category: 'Personal',
      isShared: false,
      groupTotalPoisha: bdtToPoisha(950),
      contributions: [
        { id: 'c1', memberId: 'abid', amountPoisha: bdtToPoisha(950), paymentStatus: 'paid', recordedAt: '' }
      ]
    });
    const summary = computeFinancialSummary([personalExp], []);
    expect(summary.totalConfirmedSharedPoisha).toBe(0);
    expect(summary.totalPersonalPoisha).toBe(bdtToPoisha(950));
    expect(summary.remainingSuggestedTransfers).toHaveLength(0);
    const abid = summary.memberBalances.find((m) => m.memberId === 'abid')!;
    expect(abid.personalPaidPoisha).toBe(bdtToPoisha(950));
    expect(abid.netBalancePoisha).toBe(0);
  });

  it('never adds confirmed settlement transfers to shared expense total and reduces owed balances accurately', () => {
    const exp = makeExpense({
      groupTotalPoisha: bdtToPoisha(2000),
      contributions: [
        { id: 'c1', memberId: 'abid', amountPoisha: bdtToPoisha(1150), paymentStatus: 'paid', recordedAt: '' },
        { id: 'c2', memberId: 'fardin', amountPoisha: bdtToPoisha(500), paymentStatus: 'paid', recordedAt: '' },
        { id: 'c3', memberId: 'neha', amountPoisha: bdtToPoisha(350), paymentStatus: 'paid', recordedAt: '' }
      ]
    });
    const settlement: SettlementRecord = {
      id: 'set-1',
      tripId: 'trip-1',
      operationId: 'op-set-1',
      payerId: 'mimma',
      receiverId: 'abid',
      amountPoisha: bdtToPoisha(500),
      status: 'confirmed',
      createdAt: '',
      updatedAt: ''
    };
    const summary = computeFinancialSummary([exp], [settlement]);
    expect(summary.totalConfirmedSharedPoisha).toBe(bdtToPoisha(2000)); // unchanged!
    expect(summary.balanceChecksumPoisha).toBe(0);
    expect(summary.remainingSuggestedTransfers).toEqual([
      { id: 'neha->abid-15000', payerId: 'neha', receiverId: 'abid', amountPoisha: bdtToPoisha(150) }
    ]);
  });

  it('detects over-payment and under-payment to prevent double counting', () => {
    const checkOver = validateContributions(bdtToPoisha(1000), [
      { id: '1', memberId: 'abid', amountPoisha: bdtToPoisha(700), paymentStatus: 'paid', recordedAt: '' },
      { id: '2', memberId: 'fardin', amountPoisha: bdtToPoisha(500), paymentStatus: 'paid', recordedAt: '' }
    ]);
    expect(checkOver.isOver).toBe(true);
    expect(checkOver.diffPoisha).toBe(bdtToPoisha(200));

    const checkExact = validateContributions(bdtToPoisha(1000), [
      { id: '1', memberId: 'abid', amountPoisha: bdtToPoisha(600), paymentStatus: 'paid', recordedAt: '' },
      { id: '2', memberId: 'fardin', amountPoisha: bdtToPoisha(400), paymentStatus: 'paid', recordedAt: '' }
    ]);
    expect(checkExact.isExact).toBe(true);
  });

  it('minimizes transfers to at most N-1 for complex balances', () => {
    const transfers = calculateMinTransfers([
      { memberId: 'abid', netBalancePoisha: bdtToPoisha(700) },
      { memberId: 'fardin', netBalancePoisha: bdtToPoisha(300) },
      { memberId: 'neha', netBalancePoisha: bdtToPoisha(-400) },
      { memberId: 'mimma', netBalancePoisha: bdtToPoisha(-600) }
    ]);
    expect(transfers.length).toBeLessThanOrEqual(3);
    const totalMoved = transfers.reduce((s, t) => s + t.amountPoisha, 0);
    expect(totalMoved).toBe(bdtToPoisha(1000));
  });

  // --- New Guided Journey Step-by-Step Tests ---
  it('orders the 13 seeded tour expenses in the exact chronological journey sequence', () => {
    const shuffled = [...INITIAL_PLANNED_EXPENSES].reverse();
    const sorted = sortExpensesChronologically(shuffled);
    expect(sorted.map((e) => e.id)).toEqual([...JOURNEY_EXPENSE_IDS]);
  });

  it('passes the ৳4,600 Dhaka to Merinja Bus per-expense settlement test', () => {
    const bus = makeExpense({
      id: 'plan-d1-hanif',
      title: 'Dhaka to Merinja Hanif Bus',
      groupTotalPoisha: bdtToPoisha(4600),
      inputAmountPoisha: bdtToPoisha(1150),
      amountBasis: 'per_person',
      contributions: [
        { id: 'sub-abid', memberId: 'abid', amountPoisha: bdtToPoisha(1500), paymentStatus: 'paid', recordedAt: '2026-12-21T01:00:00Z' },
        { id: 'sub-fardin', memberId: 'fardin', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: '2026-12-21T01:01:00Z' },
        { id: 'sub-neha', memberId: 'neha', amountPoisha: bdtToPoisha(1100), paymentStatus: 'paid', recordedAt: '2026-12-21T01:02:00Z' },
        { id: 'sub-mimma', memberId: 'mimma', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: '2026-12-21T01:03:00Z' }
      ]
    });
    const detail = computeExpenseJourneyDetail(bus, 1);
    expect(detail.isFinalized).toBe(true);
    expect(detail.overallStatus).toBe('verified');
    expect(detail.equalSharePoisha).toBe(bdtToPoisha(1150));

    const byId = Object.fromEntries(detail.memberEntries.map((m) => [m.memberId, m]));
    expect(byId.abid.balancePoisha).toBe(bdtToPoisha(350));
    expect(byId.fardin.balancePoisha).toBe(bdtToPoisha(-150));
    expect(byId.neha.balancePoisha).toBe(bdtToPoisha(-50));
    expect(byId.mimma.balancePoisha).toBe(bdtToPoisha(-150));

    expect(detail.suggestedTransfers).toEqual([
      { id: 'fardin->abid-15000', payerId: 'fardin', receiverId: 'abid', amountPoisha: bdtToPoisha(150) },
      { id: 'mimma->abid-15000', payerId: 'mimma', receiverId: 'abid', amountPoisha: bdtToPoisha(150) },
      { id: 'neha->abid-5000', payerId: 'neha', receiverId: 'abid', amountPoisha: bdtToPoisha(50) }
    ]);
  });

  it('distinguishes missing (waiting) vs explicit submitted ৳0 and blocks premature settlement', () => {
    const bus = makeExpense({
      groupTotalPoisha: bdtToPoisha(4600),
      contributions: [
        { id: 'sub-abid', memberId: 'abid', amountPoisha: bdtToPoisha(4600), paymentStatus: 'paid', recordedAt: '2026-12-21T01:00:00Z' },
        { id: 'sub-fardin', memberId: 'fardin', amountPoisha: 0, paymentStatus: 'paid', recordedAt: '2026-12-21T01:01:00Z' }
      ]
    });
    const detail = computeExpenseJourneyDetail(bus, 1);
    const byId = Object.fromEntries(detail.memberEntries.map((m) => [m.memberId, m]));

    expect(byId.abid.status).toBe('submitted');
    expect(byId.abid.amountPoisha).toBe(bdtToPoisha(4600));
    expect(byId.fardin.status).toBe('submitted');
    expect(byId.fardin.amountPoisha).toBe(0); // explicit ৳0!
    expect(byId.neha.status).toBe('waiting');
    expect(byId.neha.amountPoisha).toBeNull(); // NOT conflated with 0!
    expect(byId.mimma.status).toBe('waiting');
    expect(byId.mimma.amountPoisha).toBeNull();

    expect(detail.submittedCount).toBe(2);
    expect(detail.isFinalized).toBe(false);
    expect(detail.suggestedTransfers).toHaveLength(0); // NO premature settlement!
  });

  it('flags underpayment and overpayment with needs_attention and zero invalid transfers', () => {
    const under = makeExpense({
      groupTotalPoisha: bdtToPoisha(4600),
      contributions: [
        { id: 'sub-abid', memberId: 'abid', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' },
        { id: 'sub-fardin', memberId: 'fardin', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' },
        { id: 'sub-neha', memberId: 'neha', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' },
        { id: 'sub-mimma', memberId: 'mimma', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' }
      ]
    });
    const underDetail = computeExpenseJourneyDetail(under, 1);
    expect(underDetail.overallStatus).toBe('needs_attention_underpaid');
    expect(underDetail.remainingPoisha).toBe(bdtToPoisha(600));
    expect(underDetail.suggestedTransfers).toHaveLength(0);

    const over = makeExpense({
      groupTotalPoisha: bdtToPoisha(4600),
      contributions: [
        { id: 'sub-abid', memberId: 'abid', amountPoisha: bdtToPoisha(2000), paymentStatus: 'paid', recordedAt: 't1' },
        { id: 'sub-fardin', memberId: 'fardin', amountPoisha: bdtToPoisha(3000), paymentStatus: 'paid', recordedAt: 't1' }
      ]
    });
    const overDetail = computeExpenseJourneyDetail(over, 1);
    expect(overDetail.overallStatus).toBe('needs_attention_overpaid');
    expect(overDetail.remainingPoisha).toBe(bdtToPoisha(-400));
    expect(overDetail.suggestedTransfers).toHaveLength(0);
  });

  it('prevents duplicate contributions when a member edits their submission and tracks progress accurately', () => {
    let exp = makeExpense({ id: 'plan-d1-hanif', groupTotalPoisha: bdtToPoisha(4600), contributions: [] });
    exp = { ...exp, contributions: upsertSingleMemberContribution(exp, 'abid', bdtToPoisha(1200), '2026-12-21T01:00:00Z') };
    exp = { ...exp, contributions: upsertSingleMemberContribution(exp, 'abid', bdtToPoisha(1500), '2026-12-21T02:00:00Z') };

    expect(exp.contributions).toHaveLength(1);
    expect(exp.contributions[0].amountPoisha).toBe(bdtToPoisha(1500));
    expect(exp.contributions[0].id.startsWith('upd-')).toBe(true);

    const detail = computeExpenseJourneyDetail(exp, 1);
    expect(detail.memberEntries[0].status).toBe('updated');

    const progress = computeMemberSubmissionProgress([exp, INITIAL_PLANNED_EXPENSES[1]]);
    expect(progress.abid.submitted).toBe(1);
    expect(progress.abid.total).toBe(2);
    expect(progress.fardin.submitted).toBe(0);
  });

  it('computes live refund preview & exact finalized counterparties when paying extra', () => {
    // Preview when Abid pays full ৳4,600 while others are waiting
    const singlePaid = makeExpense({
      id: 'plan-d1-hanif',
      groupTotalPoisha: bdtToPoisha(4600),
      contributions: [
        { id: 'sub-abid', memberId: 'abid', amountPoisha: bdtToPoisha(4600), paymentStatus: 'paid', recordedAt: 't1' }
      ]
    });
    const preview = computeLiveRefundPreview(singlePaid, 'abid')!;
    expect(preview.isPreview).toBe(true);
    expect(preview.deltaPoisha).toBe(bdtToPoisha(3450));
    expect(preview.counterparties.map((c) => [c.memberId, c.amountPoisha])).toEqual([
      ['fardin', bdtToPoisha(1150)],
      ['neha', bdtToPoisha(1150)],
      ['mimma', bdtToPoisha(1150)]
    ]);

    // Finalized when all 4 submit exact ৳4,600
    const allPaid = makeExpense({
      id: 'plan-d1-hanif',
      groupTotalPoisha: bdtToPoisha(4600),
      contributions: [
        { id: 'sub-abid', memberId: 'abid', amountPoisha: bdtToPoisha(1500), paymentStatus: 'paid', recordedAt: 't1' },
        { id: 'sub-fardin', memberId: 'fardin', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' },
        { id: 'sub-neha', memberId: 'neha', amountPoisha: bdtToPoisha(1100), paymentStatus: 'paid', recordedAt: 't1' },
        { id: 'sub-mimma', memberId: 'mimma', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' }
      ]
    });
    const exactAbid = computeLiveRefundPreview(allPaid, 'abid')!;
    expect(exactAbid.isPreview).toBe(false);
    expect(exactAbid.isFinalized).toBe(true);
    expect(exactAbid.deltaPoisha).toBe(bdtToPoisha(350));
    expect(exactAbid.counterparties.map((c) => [c.memberId, c.amountPoisha])).toEqual([
      ['fardin', bdtToPoisha(150)],
      ['mimma', bdtToPoisha(150)],
      ['neha', bdtToPoisha(50)]
    ]);

    const exactFardin = computeLiveRefundPreview(allPaid, 'fardin')!;
    expect(exactFardin.deltaPoisha).toBe(bdtToPoisha(-150));
    expect(exactFardin.counterparties.map((c) => [c.memberId, c.amountPoisha])).toEqual([
      ['abid', bdtToPoisha(150)]
    ]);
  });

  it('computes Smart Expense Checklist 6 states and Who is Next queue accurately', () => {
    const notStarted = computeExpenseJourneyDetail(INITIAL_PLANNED_EXPENSES[0], 1);
    expect(getSmartChecklistStatus(notStarted)).toBe('not_started');

    const partial = computeExpenseJourneyDetail(
      makeExpense({
        id: 'plan-d1-hanif',
        groupTotalPoisha: bdtToPoisha(4600),
        contributions: [
          { id: 'sub-abid', memberId: 'abid', amountPoisha: bdtToPoisha(1500), paymentStatus: 'paid', recordedAt: 't1' }
        ]
      }),
      1
    );
    expect(getSmartChecklistStatus(partial)).toBe('partially_submitted');

    const mismatch = computeExpenseJourneyDetail(
      makeExpense({
        id: 'plan-d1-hanif',
        groupTotalPoisha: bdtToPoisha(4600),
        contributions: [
          { id: 'sub-abid', memberId: 'abid', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' },
          { id: 'sub-fardin', memberId: 'fardin', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' },
          { id: 'sub-neha', memberId: 'neha', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' },
          { id: 'sub-mimma', memberId: 'mimma', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' }
        ]
      }),
      1
    );
    expect(getSmartChecklistStatus(mismatch)).toBe('needs_verification');

    const queue = getWhosNextQueue([
      makeExpense({
        id: 'plan-d1-hanif',
        title: 'Dhaka to Merinja Hanif Bus',
        groupTotalPoisha: bdtToPoisha(4600),
        contributions: [
          { id: 'sub-abid', memberId: 'abid', amountPoisha: bdtToPoisha(1500), paymentStatus: 'paid', recordedAt: 't1' },
          { id: 'sub-fardin', memberId: 'fardin', amountPoisha: bdtToPoisha(1000), paymentStatus: 'paid', recordedAt: 't1' }
        ]
      })
    ]);
    expect(queue[0].waitingMemberIds).toEqual(['neha', 'mimma']);
  });
});

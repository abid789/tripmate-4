import { describe, expect, it } from 'vitest';
import {
  bdtToPoisha,
  calculateMinTransfers,
  computeFinancialSummary,
  computeGroupTotalPoisha,
  splitEquallyPoisha,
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
});

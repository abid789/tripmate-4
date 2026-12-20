import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Expense, FinancialSummary, Member, TripRoom } from '../types/tripmate';
import { formatBDT, formatShortTourDate } from './format';
import { ALL_CATEGORIES, poishaToBdt } from './finance';

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportExpensesCSV(trip: TripRoom, expenses: Expense[], members: Member[]): void {
  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? id;
  const header = [
    'ID',
    'Title',
    'Day',
    'Date',
    'Category',
    'Status',
    'Shared',
    'Amount Basis',
    'Entered Amount (BDT)',
    'Group Total (BDT)',
    'Payment Method',
    'Payers / Contributions',
    'Location',
    'Notes',
    'Created By'
  ];

  const rows = expenses.map((e) => [
    e.id,
    e.title,
    `Day ${e.dayNumber}`,
    e.date,
    e.category,
    e.status,
    e.isShared ? 'Shared (÷4)' : 'Personal',
    e.amountBasis === 'per_person' ? 'Per Person' : 'Group Total',
    poishaToBdt(e.inputAmountPoisha).toFixed(2),
    poishaToBdt(e.groupTotalPoisha).toFixed(2),
    e.paymentMethod,
    e.contributions
      .filter((c) => c.amountPoisha > 0)
      .map((c) => `${memberName(c.memberId)}: ${poishaToBdt(c.amountPoisha).toFixed(2)} (${c.paymentStatus})`)
      .join(' | ') || 'None yet',
    e.location,
    e.notes,
    memberName(e.createdBy)
  ]);

  const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tripmate4-${trip.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-expenses.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTripReportPDF(
  trip: TripRoom,
  expenses: Expense[],
  members: Member[],
  summary: FinancialSummary
): void {
  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? id;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  // Header band
  doc.setFillColor(7, 12, 23);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 96, 'F');
  doc.setTextColor(34, 211, 238);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('TRIPMATE 4 · FINANCIAL REPORT', 40, 34);
  doc.setTextColor(248, 250, 252);
  doc.setFontSize(20);
  doc.text(trip.name, 40, 58);
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `${formatShortTourDate(trip.tourYear, trip.tourMonth, 1)} – ${formatShortTourDate(trip.tourYear, trip.tourMonth, 5)}  |  4 Travelers: ${members.map((m) => m.name).join(', ')}`,
    40,
    78
  );

  // KPI strip
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Executive Summary (BDT)', 40, 126);

  autoTable(doc, {
    startY: 136,
    theme: 'grid',
    headStyles: { fillColor: [13, 21, 38], textColor: [226, 232, 240] },
    styles: { fontSize: 9.5, cellPadding: 6 },
    head: [['Planned Budget', 'Planned / Person', 'Actual Confirmed', 'Remaining Budget', 'Personal (Excluded)']],
    body: [[
      formatBDT(summary.totalPlannedPoisha).replace('৳', 'BDT '),
      formatBDT(summary.plannedPerPersonPoisha).replace('৳', 'BDT '),
      formatBDT(summary.totalConfirmedSharedPoisha).replace('৳', 'BDT '),
      formatBDT(summary.remainingPlannedBudgetPoisha).replace('৳', 'BDT '),
      formatBDT(summary.totalPersonalPoisha).replace('৳', 'BDT ')
    ]]
  });

  // Member balances
  const afterKpi = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Member Contributions & Balances (Equal ÷4)', 40, afterKpi);

  autoTable(doc, {
    startY: afterKpi + 10,
    theme: 'striped',
    headStyles: { fillColor: [13, 21, 38], textColor: [226, 232, 240] },
    styles: { fontSize: 9, cellPadding: 5 },
    head: [['Member', 'Paid (Shared)', 'Equal Share', 'Rounding', 'Net (Before Settled)', 'Remaining Balance']],
    body: summary.memberBalances.map((mb) => [
      memberName(mb.memberId),
      formatBDT(mb.totalPaidPoisha).replace('৳', 'BDT '),
      formatBDT(mb.equalSharePoisha).replace('৳', 'BDT '),
      mb.roundingAdjustmentPoisha !== 0 ? `${mb.roundingAdjustmentPoisha > 0 ? '+' : ''}${mb.roundingAdjustmentPoisha}p` : '0p',
      formatBDT(mb.rawNetBalancePoisha, { signed: true }).replace('৳', 'BDT '),
      formatBDT(mb.netBalancePoisha, { signed: true }).replace('৳', 'BDT ')
    ])
  });

  // Suggested settlements
  const afterMembers = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Optimal Settlement Transfers', 40, afterMembers);

  autoTable(doc, {
    startY: afterMembers + 10,
    theme: 'grid',
    headStyles: { fillColor: [13, 21, 38], textColor: [226, 232, 240] },
    styles: { fontSize: 9, cellPadding: 5 },
    head: [['Payer', 'Receiver', 'Amount']],
    body:
      summary.remainingSuggestedTransfers.length > 0
        ? summary.remainingSuggestedTransfers.map((t) => [
            memberName(t.payerId),
            memberName(t.receiverId),
            formatBDT(t.amountPoisha).replace('৳', 'BDT ')
          ])
        : [['—', 'All settled (or no confirmed expenses yet)', 'BDT 0']]
  });

  // Day-wise & Category breakdown
  const afterSett = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Category Breakdown (Planned vs Actual)', 40, afterSett);

  autoTable(doc, {
    startY: afterSett + 10,
    theme: 'striped',
    headStyles: { fillColor: [13, 21, 38], textColor: [226, 232, 240] },
    styles: { fontSize: 9, cellPadding: 5 },
    head: [['Category', 'Planned', 'Actual Confirmed', 'Variance']],
    body: ALL_CATEGORIES.filter(
      (cat) => summary.byCategory[cat].plannedPoisha > 0 || summary.byCategory[cat].actualPoisha > 0
    ).map((cat) => {
      const { plannedPoisha, actualPoisha } = summary.byCategory[cat];
      return [
        cat,
        formatBDT(plannedPoisha).replace('৳', 'BDT '),
        formatBDT(actualPoisha).replace('৳', 'BDT '),
        formatBDT(plannedPoisha - actualPoisha, { signed: true }).replace('৳', 'BDT ')
      ];
    })
  });

  // Day-wise spending breakdown
  const afterCat = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Day-wise Spending (Planned vs Actual)', 40, afterCat);

  autoTable(doc, {
    startY: afterCat + 10,
    theme: 'grid',
    headStyles: { fillColor: [13, 21, 38], textColor: [226, 232, 240] },
    styles: { fontSize: 9, cellPadding: 5 },
    head: [['Day', 'Date', 'Planned Budget', 'Actual Confirmed']],
    body: [1, 2, 3, 4, 5].map((day) => [
      `Day ${day}`,
      formatShortTourDate(trip.tourYear, trip.tourMonth, day),
      formatBDT(summary.byDay[day]?.plannedPoisha ?? 0).replace('৳', 'BDT '),
      formatBDT(summary.byDay[day]?.actualPoisha ?? 0).replace('৳', 'BDT ')
    ])
  });

  // Detailed expense list on new page
  doc.addPage();
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('Detailed Expenses Ledger', 40, 44);

  autoTable(doc, {
    startY: 56,
    theme: 'striped',
    headStyles: { fillColor: [13, 21, 38], textColor: [226, 232, 240] },
    styles: { fontSize: 8, cellPadding: 4 },
    head: [['Day', 'Title', 'Category', 'Status', 'Basis', 'Group Total', 'Payers']],
    body: expenses.map((e) => [
      `D${e.dayNumber}`,
      e.title,
      e.category,
      e.status === 'confirmed' ? 'Actual' : 'Planned',
      e.isShared ? (e.amountBasis === 'per_person' ? 'Per Person' : 'Group') : 'Personal',
      formatBDT(e.groupTotalPoisha).replace('৳', 'BDT '),
      e.contributions
        .filter((c) => c.amountPoisha > 0)
        .map((c) => `${memberName(c.memberId)}:${poishaToBdt(c.amountPoisha)}`)
        .join(', ') || 'Unpaid'
    ])
  });

  doc.save(`tripmate4-${trip.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-report.pdf`);
}

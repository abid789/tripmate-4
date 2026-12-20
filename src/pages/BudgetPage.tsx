import React, { useState } from 'react';
import { AlertTriangle, Download, PieChart, Save } from 'lucide-react';
import { useTrip } from '../store/TripContext';
import { ALL_CATEGORIES, bdtToPoisha, poishaToBdt } from '../lib/finance';
import { exportTripReportPDF } from '../lib/export';
import { formatBDT } from '../lib/format';
import { bnCategory, bnDayOrdinal } from '../lib/i18nBn';
import { Badge } from '../components/ui/Badge';

export function BudgetPage() {
  const { state, summary, updateBudgetTargets, updateTripSettings } = useTrip();
  const [alertPct, setAlertPct] = useState(state.trip.budgetAlertPercent);
  const [editingTargets, setEditingTargets] = useState(false);
  const [targetDrafts, setTargetDrafts] = useState<Record<string, string>>({});

  const totalTargetPoisha = state.trip.budgetTargets.reduce((s, t) => s + t.plannedAmountPoisha, 0);
  const usedPct =
    summary.totalPlannedPoisha > 0
      ? Math.round((summary.totalConfirmedSharedPoisha / summary.totalPlannedPoisha) * 100)
      : 0;

  const startEdit = () => {
    const map: Record<string, string> = {};
    for (const cat of ALL_CATEGORIES) {
      const t = state.trip.budgetTargets.find((x) => x.category === cat);
      map[cat] = String(poishaToBdt(t?.plannedAmountPoisha ?? 0));
    }
    setTargetDrafts(map);
    setEditingTargets(true);
  };

  const saveTargets = async () => {
    await updateBudgetTargets(
      ALL_CATEGORIES.map((cat) => ({
        category: cat,
        plannedAmountPoisha: bdtToPoisha(targetDrafts[cat] || '0')
      }))
    );
    setEditingTargets(false);
  };

  return (
    <div className="space-y-5">
      <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              <PieChart className="h-5 w-5 text-cyan-300" />
              পরিকল্পিত বনাম আসল বাজেট
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              মোট পরিকল্পিত বাজেট ৳৩৪,৫০০ · জনপ্রতি ৳৮,৬২৫ (৪ জন)।
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportTripReportPDF(state.trip, state.expenses, state.members, summary)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-violet-300" />
              PDF রিপোর্ট
            </button>
            {!editingTargets ? (
              <button
                onClick={startEdit}
                className="gradient-accent-btn rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                বাজেট এডিট
              </button>
            ) : (
              <button
                onClick={saveTargets}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                সেভ
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-end justify-between text-xs">
            <div>
              <span className="text-slate-400">নিশ্চিত আসল খরচ: </span>
              <span className="tabular-nums-bdt text-base font-bold text-emerald-300">
                {formatBDT(summary.totalConfirmedSharedPoisha)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-400">পরিকল্পিত: </span>
              <span className="tabular-nums-bdt text-base font-bold text-white">
                {formatBDT(summary.totalPlannedPoisha)}
              </span>
            </div>
          </div>
          <div className="h-3.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                usedPct > 100
                  ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                  : usedPct >= state.trip.budgetAlertPercent
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                  : 'bg-gradient-to-r from-cyan-400 to-violet-500'
              }`}
              style={{ width: `${Math.min(usedPct, 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{usedPct}% ব্যবহৃত</span>
            <span>
              বাকি:{' '}
              <span className={`tabular-nums-bdt font-semibold ${summary.remainingPlannedBudgetPoisha < 0 ? 'text-rose-400' : 'text-cyan-300'}`}>
                {formatBDT(summary.remainingPlannedBudgetPoisha)}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <AlertTriangle className="h-4 w-4 text-amber-300" />
            <span>খরচ <strong className="text-white">{alertPct}%</strong> ছাড়ালে সতর্কবার্তা দেখাবে</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={50}
              max={100}
              step={5}
              value={alertPct}
              onChange={(e) => setAlertPct(Number(e.target.value))}
              onMouseUp={() => updateTripSettings({ budgetAlertPercent: alertPct })}
              onTouchEnd={() => updateTripSettings({ budgetAlertPercent: alertPct })}
              className="w-32 accent-cyan-400"
            />
            <span className="font-mono text-cyan-300 font-bold w-10 text-right">{alertPct}%</span>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {ALL_CATEGORIES.map((cat) => {
          const targetObj = state.trip.budgetTargets.find((t) => t.category === cat);
          const planned = targetObj?.plannedAmountPoisha || summary.byCategory[cat].plannedPoisha;
          const actual = summary.byCategory[cat].actualPoisha;
          const pct = planned > 0 ? Math.round((actual / planned) * 100) : actual > 0 ? 100 : 0;
          const over = actual > planned && planned > 0;

          return (
            <div key={cat} className="glass-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-sm font-bold text-white truncate">{bnCategory(cat)}</p>
                {over ? (
                  <Badge tone="rose">বেশি</Badge>
                ) : planned > 0 ? (
                  <Badge tone="cyan">{pct}%</Badge>
                ) : (
                  <Badge tone="slate">অতিরিক্ত</Badge>
                )}
              </div>

              {editingTargets ? (
                <div className="flex items-center gap-1.5 rounded-xl bg-white/[0.06] border border-white/15 px-3 py-1.5">
                  <span className="text-xs text-cyan-300">৳</span>
                  <input
                    type="number"
                    min="0"
                    value={targetDrafts[cat] ?? '0'}
                    onChange={(e) => setTargetDrafts((p) => ({ ...p, [cat]: e.target.value }))}
                    className="w-full bg-transparent text-sm tabular-nums-bdt text-white focus:outline-none"
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="tabular-nums-bdt text-lg font-bold text-white">{formatBDT(actual)}</p>
                  <p className="text-[11px] text-slate-400">
                    লক্ষ্য <span className="tabular-nums-bdt text-slate-200">{formatBDT(planned)}</span>
                  </p>
                </div>
              )}

              <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className={`h-full rounded-full ${over ? 'bg-rose-400' : 'bg-cyan-400'}`}
                  style={{ width: `${Math.min(pct, 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-display text-base font-bold text-white">দিনভিত্তিক হিসাব (২১শে–২৫শে)</h3>
          <span className="text-xs text-slate-400">
            মোট লক্ষ্য: <span className="tabular-nums-bdt text-white font-semibold">{formatBDT(totalTargetPoisha)}</span>
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead>
              <tr className="text-slate-400 border-b border-white/10 text-[11px]">
                <th className="py-2.5 pr-3">দিন</th>
                <th className="py-2.5 px-3 text-right">পরিকল্পিত</th>
                <th className="py-2.5 px-3 text-right">জনপ্রতি (÷৪)</th>
                <th className="py-2.5 px-3 text-right">আসল নিশ্চিত</th>
                <th className="py-2.5 pl-3 text-right">পার্থক্য</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {[1, 2, 3, 4, 5].map((d) => {
                const p = summary.byDay[d]?.plannedPoisha ?? 0;
                const a = summary.byDay[d]?.actualPoisha ?? 0;
                const v = p - a;
                return (
                  <tr key={d}>
                    <td className="py-3 pr-3 font-semibold text-white">দিন {d} ({bnDayOrdinal(20 + d)})</td>
                    <td className="py-3 px-3 text-right tabular-nums-bdt text-slate-200">{formatBDT(p)}</td>
                    <td className="py-3 px-3 text-right tabular-nums-bdt text-cyan-300">{formatBDT(Math.round(p / 4))}</td>
                    <td className="py-3 px-3 text-right tabular-nums-bdt text-emerald-300">{formatBDT(a)}</td>
                    <td className={`py-3 pl-3 text-right tabular-nums-bdt font-semibold ${v < 0 ? 'text-rose-400' : 'text-slate-300'}`}>
                      {formatBDT(v, { signed: true })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

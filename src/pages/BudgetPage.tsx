import React, { useState } from 'react';
import { AlertTriangle, Download, PieChart, Save } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useTrip } from '../store/TripContext';
import { ALL_CATEGORIES, bdtToPoisha, poishaToBdt } from '../lib/finance';
import { exportTripReportPDF } from '../lib/export';
import { formatBDT } from '../lib/format';
import { bnCategory, bnDayOrdinal, bnMemberName } from '../lib/i18nBn';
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

  // Read-only derived analytics data (never creates duplicate records)
  const dayChartData = [1, 2, 3, 4, 5].map((day) => ({
    name: `দিন ${day}`,
    পরিকল্পিত: Math.round(poishaToBdt(summary.byDay[day]?.plannedPoisha ?? 0)),
    আসল: Math.round(poishaToBdt(summary.byDay[day]?.actualPoisha ?? 0))
  }));

  const categoryChartData = ALL_CATEGORIES.filter(
    (cat) => summary.byCategory[cat].plannedPoisha > 0 || summary.byCategory[cat].actualPoisha > 0
  ).map((cat) => ({
    name: bnCategory(cat),
    পরিকল্পিত: Math.round(poishaToBdt(summary.byCategory[cat].plannedPoisha)),
    আসল: Math.round(poishaToBdt(summary.byCategory[cat].actualPoisha))
  }));

  const memberContribChartData = state.members.map((m) => {
    const rawSubmitted = state.expenses
      .filter((e) => e.isShared)
      .reduce(
        (sum, e) =>
          sum +
          e.contributions
            .filter((c) => c.memberId === m.id)
            .reduce((s, c) => s + c.amountPoisha, 0),
        0
      );
    const verified = summary.memberBalances.find((b) => b.memberId === m.id)?.totalPaidPoisha ?? 0;
    return {
      name: bnMemberName(m.id, m.name),
      'মোট জমা (অসম্পূর্ণসহ)': Math.round(poishaToBdt(rawSubmitted)),
      'যাচাইকৃত জমা': Math.round(poishaToBdt(verified))
    };
  });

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
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#18211E] flex items-center gap-2">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3.5 py-2 text-xs font-semibold text-[#18211E] cursor-pointer"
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
              <span className="tabular-nums-bdt text-base font-bold text-[#18211E]">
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

      {/* Smart Spending Analytics (Recharts, strictly read-only derived from existing records) */}
      <section className="grid lg:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3 border border-white/10">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-[#18211E]">দিন অনুযায়ী খরচ (পরিকল্পিত বনাম আসল)</h3>
            <p className="text-[11px] text-slate-400">নিশ্চিত আসল খরচ ছাড়া পরিকল্পিত বাজেট আসল হিসেবে ধরা হয় না।</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayChartData} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE2" />
                <XAxis dataKey="name" tick={{ fill: '#53605B', fontSize: 11 }} />
                <YAxis tick={{ fill: '#76827D', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E4E2DA', borderRadius: '10px', fontSize: '12px', color: '#18211E' }}
                  labelStyle={{ color: '#18211E', fontWeight: 600 }}
                  itemStyle={{ color: '#18211E' }}
                  formatter={(v: number) => `৳${v.toLocaleString('en-IN')}`}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} formatter={(val) => <span style={{ color: '#18211E', fontWeight: 500 }}>{val}</span>} />
                <Bar dataKey="পরিকল্পিত" fill="#C9C5B9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="আসল" fill="#143D32" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3 border border-white/10">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-[#18211E]">খাত অনুযায়ী খরচ</h3>
            <p className="text-[11px] text-slate-400">পরিকল্পিত বাজেট বনাম নিশ্চিত আসল ব্যয়</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE2" />
                <XAxis dataKey="name" interval={0} tick={{ fill: '#53605B', fontSize: 10 }} />
                <YAxis tick={{ fill: '#76827D', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E4E2DA', borderRadius: '10px', fontSize: '12px', color: '#18211E' }}
                  labelStyle={{ color: '#18211E', fontWeight: 600 }}
                  itemStyle={{ color: '#18211E' }}
                  formatter={(v: number) => `৳${v.toLocaleString('en-IN')}`}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} formatter={(val) => <span style={{ color: '#18211E', fontWeight: 500 }}>{val}</span>} />
                <Bar dataKey="পরিকল্পিত" fill="#D2CFC5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="আসল" fill="#2F4858" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3 border border-white/10 lg:col-span-2">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-[#18211E]">সদস্যভিত্তিক জমা তুলনা (যাচাইকৃত বনাম অসম্পূর্ণসহ)</h3>
            <p className="text-[11px] text-slate-400">৪ জনের জমা শেষ না হওয়া পর্যন্ত সেগুলো "অসম্পূর্ণসহ মোট জমা" হিসেবে আলাদা দেখানো হয়েছে।</p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={memberContribChartData} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE2" />
                <XAxis dataKey="name" tick={{ fill: '#53605B', fontSize: 11 }} />
                <YAxis tick={{ fill: '#76827D', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E4E2DA', borderRadius: '10px', fontSize: '12px', color: '#18211E' }}
                  labelStyle={{ color: '#18211E', fontWeight: 600 }}
                  itemStyle={{ color: '#18211E' }}
                  formatter={(v: number) => `৳${v.toLocaleString('en-IN')}`}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} formatter={(val) => <span style={{ color: '#18211E', fontWeight: 500 }}>{val}</span>} />
                <Bar dataKey="মোট জমা (অসম্পূর্ণসহ)" fill="#C6A969" radius={[4, 4, 0, 0]} />
                <Bar dataKey="যাচাইকৃত জমা" fill="#143D32" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] p-3.5 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <AlertTriangle className="h-4 w-4 text-amber-300" />
            <span>খরচ <strong className="text-[#18211E]">{alertPct}%</strong> ছাড়ালে সতর্কবার্তা দেখাবে</span>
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
                <p className="font-display text-sm font-bold text-[#18211E] truncate">{bnCategory(cat)}</p>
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
                    className="w-full bg-transparent text-sm tabular-nums-bdt text-[#18211E] focus:outline-none"
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="tabular-nums-bdt text-lg font-bold text-[#18211E]">{formatBDT(actual)}</p>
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
          <h3 className="font-display text-base font-bold text-[#18211E]">দিনভিত্তিক হিসাব (২১শে–২৫শে)</h3>
          <span className="text-xs text-slate-400">
            মোট লক্ষ্য: <span className="tabular-nums-bdt text-[#18211E] font-semibold">{formatBDT(totalTargetPoisha)}</span>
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
                    <td className="py-3 pr-3 font-semibold text-[#18211E]">দিন {d} ({bnDayOrdinal(20 + d)})</td>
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

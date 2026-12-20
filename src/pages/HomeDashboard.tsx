import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  MapPin,
  Plus,
  Receipt,
  Sparkles,
  TrendingUp,
  Users,
  Wallet
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useTrip } from '../store/TripContext';
import { ALL_CATEGORIES, poishaToBdt } from '../lib/finance';
import { formatBDT, formatRelativeTime, MONTH_NAMES, ordinalDay } from '../lib/format';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { InstallAppBanner } from '../components/InstallAppBanner';

const CATEGORY_COLORS: Record<string, string> = {
  Transportation: '#22D3EE',
  'Hotel and Resort': '#8B5CF6',
  Food: '#F59E0B',
  Shopping: '#EC4899',
  Activities: '#10B981',
  Tickets: '#3B82F6',
  Personal: '#F43F5E',
  Miscellaneous: '#94A3B8'
};

export function HomeDashboard() {
  const {
    state,
    summary,
    setActivePage,
    setSelectedMemberView,
    openAddExpenseModal,
    getMember,
    getMemberName
  } = useTrip();

  const monthLabel = MONTH_NAMES[(state.trip.tourMonth - 1 + 12) % 12];
  const spendRatio =
    summary.totalPlannedPoisha > 0
      ? Math.round((summary.totalConfirmedSharedPoisha / summary.totalPlannedPoisha) * 100)
      : 0;
  const isOverBudget = summary.totalConfirmedSharedPoisha > summary.totalPlannedPoisha;
  const isNearBudget = !isOverBudget && spendRatio >= state.trip.budgetAlertPercent;

  const memberChartData = useMemo(
    () =>
      summary.memberBalances.map((mb) => ({
        name: getMemberName(mb.memberId),
        Paid: poishaToBdt(mb.totalPaidPoisha),
        Share: poishaToBdt(mb.equalSharePoisha),
        Net: poishaToBdt(mb.netBalancePoisha),
        color: getMember(mb.memberId).avatarColor
      })),
    [getMember, getMemberName, summary.memberBalances]
  );

  const categoryChartData = useMemo(() => {
    const useActual = summary.totalConfirmedSharedPoisha > 0;
    return ALL_CATEGORIES.map((cat) => ({
      name: cat,
      value: poishaToBdt(useActual ? summary.byCategory[cat].actualPoisha : summary.byCategory[cat].plannedPoisha),
      planned: poishaToBdt(summary.byCategory[cat].plannedPoisha),
      actual: poishaToBdt(summary.byCategory[cat].actualPoisha),
      color: CATEGORY_COLORS[cat] ?? '#94A3B8'
    })).filter((item) => item.value > 0);
  }, [summary.byCategory, summary.totalConfirmedSharedPoisha]);

  const dayChartData = useMemo(
    () =>
      [1, 2, 3, 4, 5].map((d) => ({
        day: `Day ${d}`,
        date: ordinalDay(20 + d),
        Planned: poishaToBdt(summary.byDay[d]?.plannedPoisha ?? 0),
        Actual: poishaToBdt(summary.byDay[d]?.actualPoisha ?? 0)
      })),
    [summary.byDay]
  );

  return (
    <div className="space-y-6">
      <InstallAppBanner compact />

      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/12 shadow-2xl">
        <img
          src={`${import.meta.env.BASE_URL}images/beach-valley-resort.jpg`}
          alt="Marine Drive Beach Valley Resort"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070C17]/95 via-[#091529]/82 to-[#131135]/72" />

        <div className="relative p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="cyan">
                <Sparkles className="h-3 w-3" />
                21st–25th {monthLabel} {state.trip.tourYear}
              </Badge>
              <Badge tone="violet">Equal Split ÷4</Badge>
              {summary.totalConfirmedSharedPoisha === 0 && (
                <Badge tone="amber">Planned Only — ৳0 Paid Yet</Badge>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18211E]">
              {state.trip.name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {state.trip.tagline}. Initial budget of <span className="tabular-nums-bdt font-semibold text-[#18211E]">৳34,500</span> is seeded as planned expenses only — settlement balances update live once members confirm actual payments.
            </p>

            {/* Quick action pills */}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => openAddExpenseModal({ status: 'confirmed' })}
                className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Record Actual Expense
              </button>
              <button
                onClick={() => setActivePage('itinerary')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.08] hover:bg-white/[0.14] px-3.5 py-2 text-xs font-semibold text-[#18211E] cursor-pointer"
              >
                <CalendarDays className="h-3.5 w-3.5 text-cyan-300" />
                21–25 Itinerary
              </button>
              <button
                onClick={() => setActivePage('map')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.08] hover:bg-white/[0.14] px-3.5 py-2 text-xs font-semibold text-[#18211E] cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5 text-violet-300" />
                Route Map
              </button>
            </div>
          </div>

          {/* 4-member stack + room code */}
          <div className="flex lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0">
            <div className="flex -space-x-2.5">
              {state.members.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setSelectedMemberView(m.id);
                    setActivePage('members');
                  }}
                  className="transition hover:scale-110 hover:z-10 cursor-pointer"
                  title={`Open ${m.name}'s profile`}
                >
                  <Avatar member={m} size="md" showOnline />
                </button>
              ))}
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Trip Room Code</p>
              <p className="font-mono text-sm font-bold text-cyan-300">{state.trip.inviteCode}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Budget Alert */}
      {(isOverBudget || isNearBudget) && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs sm:text-sm ${
            isOverBudget
              ? 'border-rose-400/35 bg-rose-500/12 text-rose-200'
              : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              {isOverBudget
                ? `Budget exceeded by ${formatBDT(summary.totalConfirmedSharedPoisha - summary.totalPlannedPoisha)} (${spendRatio}% of planned ৳34,500).`
                : `Approaching planned budget: ${spendRatio}% used (${formatBDT(summary.remainingPlannedBudgetPoisha)} remaining).`}
            </span>
          </div>
          <button
            onClick={() => setActivePage('budget')}
            className="shrink-0 font-semibold underline underline-offset-4 cursor-pointer"
          >
            View Budget
          </button>
        </div>
      )}

      {/* KPI Metric Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {[
          {
            label: 'Total Planned Budget',
            value: formatBDT(summary.totalPlannedPoisha),
            sub: 'Initial 13 planned items',
            accent: 'text-[#18211E]',
            icon: Wallet,
            iconTone: 'bg-cyan-500/15 text-cyan-300'
          },
          {
            label: 'Planned Per Person',
            value: formatBDT(summary.plannedPerPersonPoisha),
            sub: 'Equal share (÷4 members)',
            accent: 'text-cyan-300',
            icon: Users,
            iconTone: 'bg-blue-500/15 text-blue-300'
          },
          {
            label: 'Actual Confirmed Spend',
            value: formatBDT(summary.totalConfirmedSharedPoisha),
            sub:
              summary.totalPersonalPoisha > 0
                ? `+ ${formatBDT(summary.totalPersonalPoisha)} personal (excl.)`
                : 'Shared confirmed expenses only',
            accent: 'text-emerald-300',
            icon: Receipt,
            iconTone: 'bg-emerald-500/15 text-emerald-300'
          },
          {
            label: 'Remaining Planned Budget',
            value: formatBDT(summary.remainingPlannedBudgetPoisha),
            sub: `${spendRatio}% of planned budget used`,
            accent: isOverBudget ? 'text-rose-300' : 'text-violet-300',
            icon: TrendingUp,
            iconTone: isOverBudget ? 'bg-rose-500/15 text-rose-300' : 'bg-violet-500/15 text-violet-300'
          },
          {
            label: 'Total Contributions Paid',
            value: formatBDT(summary.totalActualContributionsPoisha),
            sub: 'Recorded across all 4 friends',
            accent: 'text-[#18211E]',
            icon: CheckCircle2,
            iconTone: 'bg-teal-500/15 text-teal-300'
          },
          {
            label: 'Pending Transfers',
            value: `${summary.remainingSuggestedTransfers.length}`,
            sub:
              summary.remainingSuggestedTransfers.length > 0
                ? `${formatBDT(summary.remainingSuggestedTransfers.reduce((s, t) => s + t.amountPoisha, 0))} to settle`
                : 'Everyone is balanced',
            accent: summary.remainingSuggestedTransfers.length > 0 ? 'text-amber-300' : 'text-emerald-300',
            icon: ArrowUpRight,
            iconTone: 'bg-amber-500/15 text-amber-300',
            onClick: () => setActivePage('settlement')
          }
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              onClick={kpi.onClick}
              className={`glass-card glass-card-hover rounded-2xl sm:rounded-3xl p-4 sm:p-5 ${
                kpi.onClick ? 'cursor-pointer' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] sm:text-xs font-medium text-slate-400">{kpi.label}</p>
                <div className={`rounded-xl p-2 ${kpi.iconTone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className={`mt-2 tabular-nums-bdt text-xl sm:text-2xl font-bold ${kpi.accent}`}>
                {kpi.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-400 truncate">{kpi.sub}</p>
            </div>
          );
        })}
      </section>

      {/* Member Standing Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#18211E]">Member Balances</h3>
            <p className="text-xs text-slate-400">Live net standing from confirmed shared expenses only</p>
          </div>
          <button
            onClick={() => setActivePage('settlement')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
          >
            Settlements <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {summary.memberBalances.map((mb) => {
            const member = getMember(mb.memberId);
            const isPos = mb.netBalancePoisha > 0;
            const isNeg = mb.netBalancePoisha < 0;
            return (
              <button
                key={mb.memberId}
                onClick={() => {
                  setSelectedMemberView(mb.memberId);
                  setActivePage('members');
                }}
                className="glass-card glass-card-hover rounded-2xl p-4 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar member={member} size="md" showOnline />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[#18211E] truncate">{member.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      Paid {formatBDT(mb.totalPaidPoisha)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-end justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                      {isPos ? 'Receives' : isNeg ? 'Owes' : 'Settled'}
                    </p>
                    <p
                      className={`tabular-nums-bdt text-base sm:text-lg font-bold ${
                        isPos ? 'text-emerald-400' : isNeg ? 'text-rose-400' : 'text-slate-300'
                      }`}
                    >
                      {formatBDT(mb.netBalancePoisha, { signed: true })}
                    </p>
                  </div>
                  <span className="tabular-nums-bdt text-[10px] text-slate-400">
                    Share {formatBDT(mb.equalSharePoisha)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Charts Row */}
      <section className="grid lg:grid-cols-3 gap-4">
        {/* Day-wise Planned vs Actual */}
        <div className="glass-card rounded-3xl p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#18211E]">Day-wise Planned vs Actual</h3>
              <p className="text-xs text-slate-400">Tour days 21st–25th (BDT)</p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-violet-500/80" /> Planned
              </span>
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400" /> Actual
              </span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis dataKey="date" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `৳${v}`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1526',
                    border: '1px solid rgba(34,211,238,0.25)',
                    borderRadius: '14px',
                    color: '#F1F5F9',
                    fontSize: '12px'
                  }}
                  formatter={(value: number) => [`৳${value.toLocaleString('en-IN')}`, '']}
                />
                <Bar dataKey="Planned" fill="#8B5CF6" fillOpacity={0.78} radius={[8, 8, 0, 0]} maxBarSize={32} />
                <Bar dataKey="Actual" fill="#22D3EE" radius={[8, 8, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Donut */}
        <div className="glass-card rounded-3xl p-5 flex flex-col">
          <div className="mb-3">
            <h3 className="font-display text-base font-bold text-[#18211E]">Category Breakdown</h3>
            <p className="text-xs text-slate-400">
              {summary.totalConfirmedSharedPoisha > 0 ? 'Confirmed actual mix' : 'Planned budget mix (৳34,500)'}
            </p>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                  stroke="none"
                >
                  {categoryChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1526',
                    border: '1px solid rgba(34,211,238,0.25)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F1F5F9'
                  }}
                  formatter={(value: number) => [`৳${value.toLocaleString('en-IN')}`, '']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5 flex-1">
            {categoryChartData.map((c) => (
              <div key={c.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-300 truncate">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                  {c.name}
                </span>
                <span className="tabular-nums-bdt font-semibold text-[#18211E]">
                  ৳{c.value.toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Member Payment Comparison + Recent Activity */}
      <section className="grid lg:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#18211E]">Member Payment Comparison</h3>
              <p className="text-xs text-slate-400">Actual contributions paid vs equal ÷4 share</p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={memberChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `৳${v}`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1526',
                    border: '1px solid rgba(34,211,238,0.25)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F1F5F9'
                  }}
                  formatter={(value: number) => [`৳${value.toLocaleString('en-IN')}`, '']}
                />
                <Bar dataKey="Paid" fill="#10B981" radius={[8, 8, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Share" fill="#64748B" fillOpacity={0.65} radius={[8, 8, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="glass-card rounded-3xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#18211E]">Recent Activity</h3>
              <p className="text-xs text-slate-400">Live feed across all 4 friends</p>
            </div>
            <button
              onClick={() => setActivePage('activity')}
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="space-y-3 flex-1">
            {state.activities.slice(0, 5).map((act) => {
              const member = getMember(act.memberId);
              return (
                <div key={act.id} className="flex items-start gap-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] p-3">
                  <Avatar member={member} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-medium text-[#18211E] leading-snug">
                      <span className="font-bold text-cyan-200">{member.name}</span>{' '}
                      <span className="text-slate-200">{act.action}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400 truncate">{act.detail}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-slate-500 whitespace-nowrap">
                    {formatRelativeTime(act.timestamp)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

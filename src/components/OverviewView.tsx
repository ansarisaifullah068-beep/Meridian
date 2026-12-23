import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, AlertTriangle, CheckCircle2, Info, Plus } from 'lucide-react';
import {
  AdvisoryInsight,
  BudgetCategory,
  CategoryPace,
  Holding,
  NavView,
  Transaction,
  UserProfile,
} from '../types/finance';
import {
  computeMonthlySummary,
  computeMultiMonthTrend,
  computePortfolioSummary,
  getMonthElapsedInfo,
} from '../lib/advisoryEngine';
import { formatMoney, formatPct } from '../lib/format';

interface OverviewViewProps {
  profile: UserProfile;
  budgets: BudgetCategory[];
  transactions: Transaction[];
  holdings: Holding[];
  paces: CategoryPace[];
  insights: AdvisoryInsight[];
  selectedMonth: string;
  onNavigate: (view: NavView) => void;
  onOpenAddTx: () => void;
  onLoadStarter?: () => void;
  isSignedIn: boolean;
  isSandbox: boolean;
}

export function OverviewView(props: OverviewViewProps) {
  const {
    profile,
    budgets,
    transactions,
    holdings,
    paces,
    insights,
    selectedMonth,
    onNavigate,
    onOpenAddTx,
    onLoadStarter,
    isSignedIn,
    isSandbox,
  } = props;

  const currency = profile.currency;
  const summary = computeMonthlySummary(transactions, selectedMonth, profile.monthlyIncome);
  const portfolio = computePortfolioSummary(holdings);
  const { dayElapsed, daysInMonth, expectedPct } = getMonthElapsedInfo(selectedMonth);
  const remainingDays = Math.max(1, daysInMonth - dayElapsed + 1);
  const totalBudgetLimit = budgets.reduce((s, b) => s + b.monthlyLimit, 0);
  const remainingBudget = totalBudgetLimit - summary.expenses;
  const safeToSpendDaily = remainingBudget > 0 ? remainingBudget / remainingDays : 0;
  const totalNetWorth = portfolio.totalValue + profile.cashReserve;

  const trend = computeMultiMonthTrend(transactions, selectedMonth, 6);
  const topInsights = insights.slice(0, 3);
  const topPaces = [...paces].sort((a, b) => b.pctSpent - a.pctSpent).slice(0, 5);

  const isEmptyAccount = isSignedIn && !isSandbox && transactions.length === 0 && holdings.length === 0 && budgets.length === 0;

  if (isEmptyAccount) {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 max-w-2xl">
        <h2 className="text-xl font-semibold text-[#0F172A] mb-2">Welcome to Meridian</h2>
        <p className="text-sm text-[#475569] leading-relaxed mb-6">
          Your private workspace is ready. Start by logging your first transaction or load a compact starter template (4 budget envelopes, 4 transactions, and 2 ETF holdings) to immediately explore personalized local guidance.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenAddTx}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Log first entry
          </button>
          {onLoadStarter && (
            <button
              type="button"
              onClick={onLoadStarter}
              className="px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Load starter template
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Primary KPI Strip (single elevation, hairline dividers, tabular figures) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-[#E4E7EC] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EC]">
        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B] mb-2">Safe to spend today</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {formatMoney(safeToSpendDaily, currency, { decimals: 0 })}
          </p>
          <p className="text-xs text-[#64748B] mt-1.5 tabular-nums">
            {remainingBudget >= 0
              ? `${formatMoney(remainingBudget, currency, { decimals: 0 })} left · ${remainingDays}d remaining`
              : `${formatMoney(Math.abs(remainingBudget), currency, { decimals: 0 })} over budget`}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B] mb-2">Net worth</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {formatMoney(totalNetWorth, currency, { decimals: 0 })}
          </p>
          <p className="text-xs text-[#64748B] mt-1.5 tabular-nums">
            {formatMoney(portfolio.totalValue, currency, { decimals: 0 })} invested · {formatMoney(profile.cashReserve, currency, { decimals: 0 })} cash
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B] mb-2">Monthly savings rate</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {formatPct(summary.savingsRate)}
          </p>
          <p className="text-xs mt-1.5 tabular-nums text-[#475569]">
            <span className={summary.savingsRate >= 20 ? 'text-[#15803D] font-medium' : 'text-[#B45309] font-medium'}>
              {summary.savingsRate >= 20 ? 'Above 20% target' : 'Below 20% target'}
            </span>
            <span className="mx-1.5 text-[#CBD5E1]">·</span>
            <span>{formatMoney(summary.invested, currency, { decimals: 0 })} invested</span>
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B] mb-2">Portfolio return</p>
          <p className={`text-2xl font-semibold font-mono tabular-nums ${portfolio.totalGain >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
            {formatMoney(portfolio.totalGain, currency, { decimals: 0, signed: true })}
          </p>
          <p className="text-xs text-[#64748B] mt-1.5 tabular-nums">
            {formatPct(portfolio.totalGainPct, { signed: true })} unrealized · {formatPct(portfolio.weightedYieldPct)} yield
          </p>
        </div>
      </div>

      {/* Main Split: Cashflow Chart + Personalized Local Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Cashflow rhythm</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Six-month comparison of income, expenses, and investments</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#475569] shrink-0">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0D5C54]" />
                Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#94A3B8]" />
                Spent
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3B82F6]" />
                Invested
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={3}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatMoney(Number(v), currency, { compact: true })}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E4E7EC',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                  formatter={(value) => formatMoney(Number(value), currency, { decimals: 0 })}
                />
                <Bar dataKey="income" name="Income" fill="#0D5C54" radius={[3, 3, 0, 0]} maxBarSize={22} />
                <Bar dataKey="expenses" name="Spent" fill="#94A3B8" radius={[3, 3, 0, 0]} maxBarSize={22} />
                <Bar dataKey="invested" name="Invested" fill="#3B82F6" radius={[3, 3, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Personalized guidance</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Computed locally from your spending habits</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('advisor')}
              className="text-xs font-medium text-[#0D5C54] hover:underline whitespace-nowrap shrink-0"
            >
              Open advisor
            </button>
          </div>

          <div className="divide-y divide-[#E4E7EC] flex-1">
            {topInsights.length === 0 ? (
              <p className="text-sm text-[#64748B] py-6">
                Log a few transactions and budget limits to unlock tailored spending insights.
              </p>
            ) : (
              topInsights.map((ins) => (
                <div key={ins.id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-center gap-1.5 text-xs mb-1">
                    {ins.priority === 'high' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />
                    ) : ins.priority === 'positive' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                    ) : (
                      <Info className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
                    )}
                    <span className="text-[#475569] font-medium">{ins.domain}</span>
                    {ins.annualImpact > 0 && (
                      <>
                        <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#0F172A]">
                          {formatMoney(ins.annualImpact, currency, { decimals: 0 })}/yr impact
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#0F172A] leading-snug">{ins.title}</p>
                  <button
                    type="button"
                    onClick={() => onNavigate(ins.actionTarget)}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#0D5C54] hover:underline"
                  >
                    {ins.actionLabel}
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Budget Velocity Snapshot */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Monthly spending pace</h2>
            <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
              Vertical marker shows expected pace for day {dayElapsed} of {daysInMonth} ({formatPct(expectedPct, { decimals: 0 })} elapsed)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('budget')}
            className="text-xs font-medium text-[#0D5C54] hover:underline whitespace-nowrap shrink-0"
          >
            Manage budgets
          </button>
        </div>

        <div className="divide-y divide-[#F1F5F9]">
          {topPaces.map((item) => {
            const fillPct = Math.min(100, item.pctSpent);
            const barColor =
              item.status === 'over'
                ? 'bg-[#B91C1C]'
                : item.status === 'watch'
                  ? 'bg-[#D97706]'
                  : 'bg-[#0D5C54]';
            const statusText =
              item.status === 'over' ? 'Over limit' : item.status === 'watch' ? 'Ahead of pace' : 'On track';
            const statusColor =
              item.status === 'over'
                ? 'text-[#B91C1C]'
                : item.status === 'watch'
                  ? 'text-[#B45309]'
                  : 'text-[#15803D]';

            return (
              <div key={item.budget.id} className="py-3.5 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-3">
                  <p className="text-sm font-medium text-[#0F172A] truncate">{item.budget.name}</p>
                  <p className={`text-xs ${statusColor}`}>{statusText}</p>
                </div>
                <div className="md:col-span-6">
                  <div className="relative h-2 bg-[#E2E8F0] rounded-full overflow-visible">
                    <div className={`h-full rounded-full ${barColor} transition-all`} style={{ width: `${fillPct}%` }} />
                    <div
                      className="absolute top-[-4px] bottom-[-4px] w-[2px] bg-[#0F172A] rounded-full"
                      style={{ left: `${Math.min(100, expectedPct)}%` }}
                      title={`Expected pace: ${expectedPct.toFixed(0)}%`}
                    />
                  </div>
                </div>
                <div className="md:col-span-3 md:text-right font-mono tabular-nums text-xs text-[#334155]">
                  <span className="font-medium text-[#0F172A]">{formatMoney(item.spent, currency, { decimals: 0 })}</span>
                  <span className="text-[#94A3B8]"> / {formatMoney(item.budget.monthlyLimit, currency, { decimals: 0 })}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

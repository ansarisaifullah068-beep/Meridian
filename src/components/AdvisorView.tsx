import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, CheckCircle2, Info, Plus, Trash2 } from 'lucide-react';
import {
  AdvisoryInsight,
  BudgetCategory,
  Holding,
  NavView,
  RiskProfile,
  SavingsGoal,
  Transaction,
  UserProfile,
} from '../types/finance';
import {
  computeImpulseOpportunityCost,
  computeMonthlySummary,
  computePortfolioSummary,
  monthsToReachTarget,
  RISK_ASSUMPTIONS,
  runMonteCarloSimulation,
} from '../lib/advisoryEngine';
import { formatMoney, formatPct } from '../lib/format';

type AdvisorTab = 'playbook' | 'simulator' | 'impulse' | 'splitter';

interface AdvisorViewProps {
  profile: UserProfile;
  budgets: BudgetCategory[];
  transactions: Transaction[];
  holdings: Holding[];
  goals: SavingsGoal[];
  insights: AdvisoryInsight[];
  selectedMonth: string;
  onNavigate: (view: NavView) => void;
  onApplyBudgetSuggestion: (categoryName: string, suggestedLimit: number) => Promise<void> | void;
  onSaveProfileSplit: (updates: Pick<UserProfile, 'needsPct' | 'wantsPct' | 'investPct' | 'bufferPct'>) => Promise<void> | void;
  onAddGoal: () => void;
  onDeleteGoal: (goalId: string) => Promise<void> | void;
}

export function AdvisorView(props: AdvisorViewProps) {
  const {
    profile,
    budgets,
    transactions,
    holdings,
    goals,
    insights,
    selectedMonth,
    onNavigate,
    onApplyBudgetSuggestion,
    onSaveProfileSplit,
    onAddGoal,
    onDeleteGoal,
  } = props;

  const currency = profile.currency;
  const [tab, setTab] = useState<AdvisorTab>('playbook');

  // Simulator state
  const portfolio = useMemo(() => computePortfolioSummary(holdings), [holdings]);
  const monthlySummary = useMemo(
    () => computeMonthlySummary(transactions, selectedMonth, profile.monthlyIncome),
    [transactions, selectedMonth, profile.monthlyIncome],
  );
  const baseMonthlyInvest = Math.max(200, Math.round(monthlySummary.invested || (profile.monthlyIncome * profile.investPct) / 100));
  const [risk, setRisk] = useState<RiskProfile>(profile.riskProfile);
  const [horizonYears, setHorizonYears] = useState(15);
  const [extraBoost, setExtraBoost] = useState(250);
  const [targetGoalAmount, setTargetGoalAmount] = useState(goals[0]?.targetAmount ?? 500000);

  // Impulse translator state
  const [impulseAmount, setImpulseAmount] = useState('14.50');
  const [impulseFreq, setImpulseFreq] = useState<'once' | 'daily' | 'weekly' | 'monthly'>('daily');

  // Paycheck splitter state
  const [needsPct, setNeedsPct] = useState(profile.needsPct);
  const [wantsPct, setWantsPct] = useState(profile.wantsPct);
  const [investPct, setInvestPct] = useState(profile.investPct);
  const [splitSavedMsg, setSplitSavedMsg] = useState('');
  const bufferPct = Math.max(0, 100 - needsPct - wantsPct - investPct);

  const assumption = RISK_ASSUMPTIONS[risk];
  const simulationData = useMemo(
    () =>
      runMonteCarloSimulation({
        initialWealth: portfolio.totalValue + profile.cashReserve,
        monthlyContribution: baseMonthlyInvest,
        extraMonthlyBoost: extraBoost,
        years: horizonYears,
        expectedAnnualReturn: assumption.expectedReturn,
        annualVolatility: assumption.volatility,
        trials: 400,
      }),
    [portfolio.totalValue, profile.cashReserve, baseMonthlyInvest, extraBoost, horizonYears, assumption],
  );

  const finalPoint = simulationData[simulationData.length - 1];
  const baseMonths = monthsToReachTarget(
    portfolio.totalValue + profile.cashReserve,
    baseMonthlyInvest,
    assumption.expectedReturn,
    targetGoalAmount,
  );
  const optMonths = monthsToReachTarget(
    portfolio.totalValue + profile.cashReserve,
    baseMonthlyInvest + extraBoost,
    assumption.expectedReturn,
    targetGoalAmount,
  );
  const monthsSaved = baseMonths !== null && optMonths !== null ? Math.max(0, baseMonths - optMonths) : 0;

  const impulseStats = useMemo(
    () =>
      computeImpulseOpportunityCost({
        amount: Number(impulseAmount) || 0,
        frequency: impulseFreq,
        annualReturn: assumption.expectedReturn,
        monthlyIncome: profile.monthlyIncome,
      }),
    [impulseAmount, impulseFreq, assumption.expectedReturn, profile.monthlyIncome],
  );

  const totalBudgetLimit = budgets.reduce((s, b) => s + b.monthlyLimit, 0);
  const remainingMonthBudget = Math.max(0, totalBudgetLimit - monthlySummary.expenses);
  const impulseSharePct =
    remainingMonthBudget > 0 && impulseFreq === 'once'
      ? ((Number(impulseAmount) || 0) / remainingMonthBudget) * 100
      : 0;

  const handleSaveSplit = async () => {
    const safeNeeds = Math.max(0, Math.min(100, Math.round(needsPct)));
    const safeWants = Math.max(0, Math.min(100 - safeNeeds, Math.round(wantsPct)));
    const safeInvest = Math.max(0, Math.min(100 - safeNeeds - safeWants, Math.round(investPct)));
    const safeBuffer = Math.max(0, 100 - safeNeeds - safeWants - safeInvest);
    await onSaveProfileSplit({
      needsPct: safeNeeds,
      wantsPct: safeWants,
      investPct: safeInvest,
      bufferPct: safeBuffer,
    });
    setSplitSavedMsg('Saved to your profile.');
    setTimeout(() => setSplitSavedMsg(''), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Segmented Advisor Studio Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] pb-4">
        <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg overflow-x-auto">
          {(
            [
              { key: 'playbook', label: 'Personalized Playbook' },
              { key: 'simulator', label: 'Wealth Time Machine' },
              { key: 'impulse', label: 'Impulse Translator' },
              { key: 'splitter', label: 'Paycheck Splitter' },
            ] as { key: AdvisorTab; label: string }[]
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.key ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-[#64748B]">
          100% local deterministic analytics · No external AI API keys
        </p>
      </div>

      {/* TAB 1: Personalized Playbook */}
      {tab === 'playbook' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4E7EC] rounded-xl divide-y divide-[#E4E7EC]">
            {insights.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-[#0F172A]">Add budgets, transactions, or holdings to generate advice.</p>
                <p className="text-xs text-[#64748B] mt-1">Our local rule engine evaluates 10 cashflow, habit, reserve, and portfolio checks instantly.</p>
              </div>
            ) : (
              insights.map((ins) => {
                const priorityLabel =
                  ins.priority === 'high' ? 'High priority' : ins.priority === 'positive' ? 'Strength' : 'Opportunity';
                const priorityColor =
                  ins.priority === 'high'
                    ? 'text-[#B91C1C]'
                    : ins.priority === 'positive'
                      ? 'text-[#15803D]'
                      : 'text-[#B45309]';
                return (
                  <div key={ins.id} className="p-6 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2 text-xs mb-1.5">
                        {ins.priority === 'high' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />
                        ) : ins.priority === 'positive' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                        ) : (
                          <Info className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
                        )}
                        <span className={`font-medium ${priorityColor}`}>{priorityLabel}</span>
                        <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                        <span className="text-[#475569]">{ins.domain}</span>
                        {ins.annualImpact > 0 && (
                          <>
                            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[#0F172A] font-medium">
                              {formatMoney(ins.annualImpact, currency, { decimals: 0 })}/yr impact
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-base font-semibold text-[#0F172A] mb-1">{ins.title}</h3>
                      <p className="text-sm text-[#475569] leading-relaxed">{ins.summary}</p>
                      <p className="text-xs font-mono text-[#64748B] mt-2">
                        Basis: {ins.formulaNote}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 lg:pt-1">
                      {ins.suggestedCategory && ins.suggestedLimit !== undefined && (
                        <button
                          type="button"
                          onClick={() => onApplyBudgetSuggestion(ins.suggestedCategory!, ins.suggestedLimit!)}
                          className="px-3.5 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] whitespace-nowrap"
                        >
                          Cap at {formatMoney(ins.suggestedLimit, currency, { decimals: 0 })}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (ins.actionTarget === 'advisor') setTab('simulator');
                          else onNavigate(ins.actionTarget);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-slate-50 whitespace-nowrap"
                      >
                        {ins.actionLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Long-term Goals Tracker */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-semibold text-[#0F172A]">Tracked milestones</h3>
                <p className="text-xs text-[#64748B]">Connect savings targets directly to the Monte Carlo Time Machine</p>
              </div>
              <button
                type="button"
                onClick={onAddGoal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] border border-[#CBD5E1] rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add goal
              </button>
            </div>
            {goals.length === 0 ? (
              <p className="text-xs text-[#64748B]">No goals yet. Add a target like a house down payment or financial independence number.</p>
            ) : (
              <div className="divide-y divide-[#F1F5F9]">
                {goals.map((g) => {
                  const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
                  const etaMonths = monthsToReachTarget(g.currentAmount, g.monthlyContribution, assumption.expectedReturn, g.targetAmount);
                  return (
                    <div key={g.id} className="py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      <div className="md:col-span-4">
                        <p className="text-sm font-medium text-[#0F172A]">{g.name}</p>
                        <p className="text-xs text-[#64748B] tabular-nums">
                          {etaMonths !== null ? `Est. ${(etaMonths / 12).toFixed(1)} yrs at current rate` : 'Increase monthly deposit'}
                        </p>
                      </div>
                      <div className="md:col-span-4">
                        <div className="h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
                          <div className="h-full bg-[#0D5C54] rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <div className="md:col-span-3 md:text-right font-mono tabular-nums text-xs text-[#334155]">
                        {formatMoney(g.currentAmount, currency, { decimals: 0 })} / {formatMoney(g.targetAmount, currency, { decimals: 0 })}
                      </div>
                      <div className="md:col-span-1 flex md:justify-end">
                        <button
                          type="button"
                          onClick={() => onDeleteGoal(g.id)}
                          aria-label={`Delete ${g.name}`}
                          className="p-1.5 text-[#64748B] hover:text-[#B91C1C] rounded hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Monte Carlo Wealth Time Machine */}
      {tab === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-4 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Wealth Time Machine</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                400-trial seeded Monte Carlo projection comparing your baseline vs trimmed-spending boost
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="font-medium text-[#334155]">Extra monthly investment</span>
                <span className="font-mono tabular-nums text-[#0D5C54] font-semibold">+{formatMoney(extraBoost, currency, { decimals: 0 })}/mo</span>
              </div>
              <input
                type="range"
                min={0}
                max={2500}
                step={50}
                value={extraBoost}
                onChange={(e) => setExtraBoost(Number(e.target.value))}
                className="w-full meridian-slider"
              />
              <p className="text-[11px] text-[#64748B] mt-1">Redirected from dining, subscriptions, or idle cash</p>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="font-medium text-[#334155]">Time horizon</span>
                <span className="font-mono tabular-nums text-[#0F172A] font-semibold">{horizonYears} years</span>
              </div>
              <input
                type="range"
                min={5}
                max={35}
                step={1}
                value={horizonYears}
                onChange={(e) => setHorizonYears(Number(e.target.value))}
                className="w-full meridian-slider"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-2">Risk assumption</label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
                {(['conservative', 'balanced', 'growth'] as RiskProfile[]).map((rp) => (
                  <button
                    key={rp}
                    type="button"
                    onClick={() => setRisk(rp)}
                    className={`py-1.5 text-xs font-medium rounded-md capitalize ${
                      risk === rp ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
                    }`}
                  >
                    {rp}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#64748B] mt-1.5 font-mono">
                {formatPct(assumption.expectedReturn * 100)} avg return · {formatPct(assumption.volatility * 100)} volatility
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1.5">Milestone target</label>
              <input
                type="number"
                min={10000}
                step={10000}
                value={targetGoalAmount}
                onChange={(e) => setTargetGoalAmount(Math.max(1000, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0D5C54]"
              />
            </div>

            <div className="pt-4 border-t border-[#E4E7EC]">
              <p className="text-xs text-[#64748B]">Goal acceleration impact</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-[#0D5C54] mt-1">
                {monthsSaved > 0
                  ? `${monthsSaved} months earlier`
                  : optMonths !== null
                    ? `Reached in ${(optMonths / 12).toFixed(1)} yrs`
                    : 'Increase monthly savings'}
              </p>
              {baseMonths !== null && optMonths !== null && monthsSaved > 0 && (
                <p className="text-xs text-[#475569] mt-0.5 tabular-nums">
                  From {(baseMonths / 12).toFixed(1)} yrs down to {(optMonths / 12).toFixed(1)} yrs
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 mb-5 border-b border-[#E4E7EC]">
              <div>
                <p className="text-xs text-[#64748B]">Baseline median (P50)</p>
                <p className="text-xl font-semibold font-mono tabular-nums text-[#0F172A] mt-0.5">
                  {formatMoney(finalPoint?.p50 ?? 0, currency, { compact: true })}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">With +{formatMoney(extraBoost, currency, { decimals: 0 })}/mo boost</p>
                <p className="text-xl font-semibold font-mono tabular-nums text-[#0D5C54] mt-0.5">
                  {formatMoney(finalPoint?.optimized ?? 0, currency, { compact: true })}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Market range (P10 – P90)</p>
                <p className="text-sm font-semibold font-mono tabular-nums text-[#475569] mt-1.5">
                  {formatMoney(finalPoint?.p10 ?? 0, currency, { compact: true })} – {formatMoney(finalPoint?.p90 ?? 0, currency, { compact: true })}
                </p>
              </div>
            </div>

            <div className="flex-1 min-h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={simulationData} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatMoney(Number(v), currency, { compact: true })}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E4E7EC',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono',
                    }}
                    formatter={(val) => formatMoney(Number(val), currency, { decimals: 0 })}
                  />
                  <Area type="monotone" dataKey="p90" name="Optimistic (P90)" stroke="#CBD5E1" fill="#E2E8F0" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="p50" name="Baseline Median (P50)" stroke="#475569" strokeWidth={2} fill="#CBD5E1" fillOpacity={0.2} />
                  <Area type="monotone" dataKey="optimized" name="Optimized Plan" stroke="#0D5C54" strokeWidth={2.5} fill="#0D5C54" fillOpacity={0.12} />
                  <Area type="monotone" dataKey="p10" name="Conservative (P10)" stroke="#94A3B8" strokeDasharray="4 4" fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[11px] text-[#64748B] mt-3">
              Hypothetical geometric Brownian motion simulation for planning purposes only; future returns are not guaranteed.
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: Impulse Cost Translator */}
      {tab === 'impulse' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Impulse Cost Translator</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Translate any purchase into work hours and long-term compounded opportunity cost
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1.5">Purchase amount</label>
              <input
                type="number"
                min="0"
                step="1"
                value={impulseAmount}
                onChange={(e) => setImpulseAmount(e.target.value)}
                className="w-full px-3 py-2.5 text-lg font-mono tabular-nums border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0D5C54]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1.5">Frequency</label>
              <div className="grid grid-cols-4 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
                {(['once', 'daily', 'weekly', 'monthly'] as const).map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => setImpulseFreq(freq)}
                    className={`py-1.5 text-xs font-medium rounded-md capitalize ${
                      impulseFreq === freq ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
                    }`}
                  >
                    {freq}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Calculated using your expected monthly income ({formatMoney(profile.monthlyIncome, currency, { decimals: 0 })} ÷ 160 hrs) and {profile.riskProfile} return assumption ({formatPct(assumption.expectedReturn * 100)}).
            </p>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col justify-between gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-[#E4E7EC]">
              <div>
                <p className="text-xs font-medium text-[#64748B] mb-1">
                  {impulseFreq === 'once' ? 'Life energy required' : 'Annual spend'}
                </p>
                <p className="text-3xl font-semibold font-mono tabular-nums text-[#0F172A]">
                  {impulseFreq === 'once'
                    ? `${impulseStats.workHoursOnce.toFixed(1)} hrs`
                    : formatMoney(impulseStats.annualCost, currency, { decimals: 0 })}
                </p>
                <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                  {impulseFreq === 'once'
                    ? `${formatPct(impulseSharePct)} of remaining monthly budget`
                    : `Equals ${impulseStats.workHoursPerYear.toFixed(0)} hours of work per year`}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B] mb-1">Invested for 20 years instead</p>
                <p className="text-3xl font-semibold font-mono tabular-nums text-[#0D5C54]">
                  {formatMoney(impulseStats.fv20, currency, { decimals: 0 })}
                </p>
                <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                  True opportunity cost at {formatPct(assumption.expectedReturn * 100)}/yr
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center sm:text-left">
              <div>
                <p className="text-xs text-[#64748B]">10-year value</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#0F172A] mt-0.5">
                  {formatMoney(impulseStats.fv10, currency, { decimals: 0 })}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">20-year value</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#0D5C54] mt-0.5">
                  {formatMoney(impulseStats.fv20, currency, { decimals: 0 })}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">30-year value</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#0F172A] mt-0.5">
                  {formatMoney(impulseStats.fv30, currency, { decimals: 0 })}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Paycheck Splitter */}
      {tab === 'splitter' && (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 max-w-3xl space-y-6">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Zero-based paycheck splitter</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Assign every dollar of your {formatMoney(profile.monthlyIncome, currency, { decimals: 0 })} monthly take-home pay. Allocations always sum to 100%.
            </p>
          </div>

          <div className="h-3.5 w-full flex rounded-full overflow-hidden bg-[#E2E8F0]">
            <div className="h-full bg-[#0F172A] transition-all" style={{ width: `${needsPct}%` }} title={`Needs: ${needsPct}%`} />
            <div className="h-full bg-[#94A3B8] transition-all" style={{ width: `${wantsPct}%` }} title={`Wants: ${wantsPct}%`} />
            <div className="h-full bg-[#0D5C54] transition-all" style={{ width: `${investPct}%` }} title={`Invest: ${investPct}%`} />
            <div className="h-full bg-[#3B82F6] transition-all" style={{ width: `${bufferPct}%` }} title={`Buffer: ${bufferPct}%`} />
          </div>

          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-[#0F172A]">Essential needs (housing, groceries, bills)</span>
                <span className="font-mono tabular-nums">
                  {needsPct}% · {formatMoney((profile.monthlyIncome * needsPct) / 100, currency, { decimals: 0 })}
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={80}
                value={needsPct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setNeedsPct(val);
                  if (val + wantsPct + investPct > 100) {
                    setWantsPct(Math.max(0, 100 - val - investPct));
                  }
                }}
                className="w-full meridian-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-[#0F172A]">Discretionary wants (dining, travel, shopping)</span>
                <span className="font-mono tabular-nums">
                  {wantsPct}% · {formatMoney((profile.monthlyIncome * wantsPct) / 100, currency, { decimals: 0 })}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, 100 - needsPct)}
                value={wantsPct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setWantsPct(val);
                  if (needsPct + val + investPct > 100) {
                    setInvestPct(Math.max(0, 100 - needsPct - val));
                  }
                }}
                className="w-full meridian-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-[#0D5C54]">Long-term investments</span>
                <span className="font-mono tabular-nums text-[#0D5C54] font-semibold">
                  {investPct}% · {formatMoney((profile.monthlyIncome * investPct) / 100, currency, { decimals: 0 })}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, 100 - needsPct - wantsPct)}
                value={investPct}
                onChange={(e) => setInvestPct(Number(e.target.value))}
                className="w-full meridian-slider"
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#E4E7EC] text-xs">
              <span className="text-[#475569] font-medium">Automatic cash buffer (remainder)</span>
              <span className="font-mono tabular-nums text-[#0F172A] font-semibold">
                {bufferPct}% · {formatMoney((profile.monthlyIncome * bufferPct) / 100, currency, { decimals: 0 })}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSaveSplit}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] whitespace-nowrap"
            >
              Save target split
            </button>
            <button
              type="button"
              onClick={() => {
                setNeedsPct(50);
                setWantsPct(30);
                setInvestPct(15);
              }}
              className="px-3.5 py-2 text-xs font-medium text-[#475569] border border-[#CBD5E1] rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              Use 50 / 30 / 15 / 5 preset
            </button>
            {splitSavedMsg && <span className="text-xs text-[#15803D]">{splitSavedMsg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

import {
  AdvisoryInsight,
  BudgetCategory,
  CategoryPace,
  Holding,
  RebalanceRow,
  RecurringAuditItem,
  RiskProfile,
  SimulationPoint,
  Transaction,
  UserProfile,
} from '../types/finance';
import { formatMoney, formatPct, shiftMonthKey } from './format';

export const RISK_ASSUMPTIONS: Record<RiskProfile, { expectedReturn: number; volatility: number; label: string }> = {
  conservative: { expectedReturn: 0.052, volatility: 0.075, label: 'Conservative (5.2% avg)' },
  balanced: { expectedReturn: 0.072, volatility: 0.12, label: 'Balanced (7.2% avg)' },
  growth: { expectedReturn: 0.088, volatility: 0.165, label: 'Growth (8.8% avg)' },
};

export function getMonthElapsedInfo(monthKey: string): { dayElapsed: number; daysInMonth: number; expectedPct: number } {
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const now = new Date();
  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (monthKey < currentKey) {
    return { dayElapsed: daysInMonth, daysInMonth, expectedPct: 100 };
  }
  if (monthKey > currentKey) {
    return { dayElapsed: 1, daysInMonth, expectedPct: (1 / daysInMonth) * 100 };
  }
  const dayElapsed = Math.max(1, now.getDate());
  return { dayElapsed, daysInMonth, expectedPct: (dayElapsed / daysInMonth) * 100 };
}

export function computeMonthlySummary(transactions: Transaction[], monthKey: string, fallbackIncome: number) {
  const monthTx = transactions.filter((t) => t.date.startsWith(monthKey));
  const incomeActual = monthTx.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const expenses = monthTx.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const invested = monthTx.filter((t) => t.type === 'investment').reduce((sum, t) => sum + t.amount, 0);
  const effectiveIncome = incomeActual > 0 ? incomeActual : fallbackIncome;
  const netCashflow = effectiveIncome - expenses - invested;
  const savingsRate = effectiveIncome > 0 ? ((effectiveIncome - expenses) / effectiveIncome) * 100 : 0;
  const investRate = effectiveIncome > 0 ? (invested / effectiveIncome) * 100 : 0;

  return {
    monthTx,
    incomeActual,
    effectiveIncome,
    expenses,
    invested,
    netCashflow,
    savingsRate,
    investRate,
  };
}

export function computeCategoryPace(
  budgets: BudgetCategory[],
  transactions: Transaction[],
  monthKey: string,
): CategoryPace[] {
  const { dayElapsed, daysInMonth, expectedPct } = getMonthElapsedInfo(monthKey);
  const monthExpenses = transactions.filter((t) => t.date.startsWith(monthKey) && t.type === 'expense');

  return budgets.map((budget) => {
    const spent = monthExpenses
      .filter((t) => t.category.toLowerCase() === budget.name.toLowerCase())
      .reduce((sum, t) => sum + t.amount, 0);
    const remaining = budget.monthlyLimit - spent;
    const pctSpent = budget.monthlyLimit > 0 ? (spent / budget.monthlyLimit) * 100 : spent > 0 ? 100 : 0;
    const paceDeltaPct = pctSpent - expectedPct;
    const isFixedHousing = budget.name.toLowerCase().includes('housing') || budget.name.toLowerCase().includes('rent');
    const projectedMonthEnd = isFixedHousing
      ? Math.max(spent, budget.monthlyLimit)
      : (spent / Math.max(1, dayElapsed)) * daysInMonth;

    let status: CategoryPace['status'] = 'on_track';
    if (spent > budget.monthlyLimit) {
      status = 'over';
    } else if (!isFixedHousing && paceDeltaPct >= 15 && spent > 25) {
      status = 'watch';
    }

    return {
      budget,
      spent,
      remaining,
      pctSpent,
      expectedPct,
      paceDeltaPct,
      projectedMonthEnd,
      status,
    };
  });
}

export function computeMultiMonthTrend(transactions: Transaction[], anchorMonth: string, monthsBack = 6) {
  const result: { monthKey: string; label: string; income: number; expenses: number; invested: number; savings: number }[] = [];
  for (let i = monthsBack - 1; i >= 0; i--) {
    const key = shiftMonthKey(anchorMonth, -i);
    const [y, m] = key.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' });
    const monthTx = transactions.filter((t) => t.date.startsWith(key));
    const income = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const invested = monthTx.filter((t) => t.type === 'investment').reduce((s, t) => s + t.amount, 0);
    result.push({
      monthKey: key,
      label,
      income,
      expenses,
      invested,
      savings: Math.max(0, income - expenses),
    });
  }
  return result;
}

export function computePortfolioSummary(holdings: Holding[]) {
  const totalValue = holdings.reduce((sum, h) => sum + h.shares * h.currentPrice, 0);
  const totalCost = holdings.reduce((sum, h) => sum + h.shares * h.avgCost, 0);
  const totalGain = totalValue - totalCost;
  const totalGainPct = totalCost > 0 ? (totalGain / totalCost) * 100 : 0;
  const annualDividends = holdings.reduce((sum, h) => sum + (h.shares * h.currentPrice * h.dividendYieldPct) / 100, 0);
  const weightedYieldPct = totalValue > 0 ? (annualDividends / totalValue) * 100 : 0;
  const weightedExpenseRatioPct =
    totalValue > 0
      ? holdings.reduce((sum, h) => sum + h.shares * h.currentPrice * h.expenseRatioPct, 0) / totalValue
      : 0;
  const targetTotalPct = holdings.reduce((sum, h) => sum + h.targetPct, 0);

  return {
    totalValue,
    totalCost,
    totalGain,
    totalGainPct,
    annualDividends,
    weightedYieldPct,
    weightedExpenseRatioPct,
    targetTotalPct,
  };
}

export function computeRebalancePlan(holdings: Holding[], freshDeposit = 0): RebalanceRow[] {
  const totalValue = holdings.reduce((sum, h) => sum + h.shares * h.currentPrice, 0);
  const targetSum = holdings.reduce((sum, h) => sum + h.targetPct, 0);
  const normalize = targetSum > 0 ? 100 / targetSum : 0;
  const postDepositTotal = totalValue + Math.max(0, freshDeposit);

  // Calculate deficits for cash-only rebalancing (avoids selling & triggering taxes)
  const rawDeficits = holdings.map((h) => {
    const val = h.shares * h.currentPrice;
    const normTarget = h.targetPct * normalize;
    const desired = (postDepositTotal * normTarget) / 100;
    return Math.max(0, desired - val);
  });
  const totalDeficit = rawDeficits.reduce((s, d) => s + d, 0);

  return holdings.map((holding, idx) => {
    const marketValue = holding.shares * holding.currentPrice;
    const currentPct = totalValue > 0 ? (marketValue / totalValue) * 100 : 0;
    const targetPct = targetSum > 0 ? holding.targetPct * normalize : 0;
    const driftPct = currentPct - targetPct;
    const fullRebalanceDelta = (totalValue * targetPct) / 100 - marketValue;
    const cashOnlyBuy =
      freshDeposit > 0 && totalDeficit > 0 ? (rawDeficits[idx] / totalDeficit) * freshDeposit : 0;

    return {
      holding,
      marketValue,
      currentPct,
      targetPct,
      driftPct,
      fullRebalanceDelta,
      cashOnlyBuy,
    };
  });
}

export function detectRecurringSubscriptions(transactions: Transaction[]): RecurringAuditItem[] {
  const grouped = new Map<string, Transaction[]>();
  transactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      const key = `${t.merchant.toLowerCase().trim()}__${Math.round(t.amount)}`;
      const arr = grouped.get(key) || [];
      arr.push(t);
      grouped.set(key, arr);
    });

  const items: RecurringAuditItem[] = [];
  grouped.forEach((txs) => {
    const distinctMonths = new Set(txs.map((t) => t.date.slice(0, 7))).size;
    const isFlagged = txs.some((t) => t.recurring);
    const isHousing = txs[0].category.toLowerCase().includes('housing') || txs[0].category.toLowerCase().includes('rent');
    if ((isFlagged || distinctMonths >= 2) && !isHousing) {
      const sorted = [...txs].sort((a, b) => b.date.localeCompare(a.date));
      const latest = sorted[0];
      items.push({
        merchant: latest.merchant,
        category: latest.category,
        monthlyAmount: latest.amount,
        annualAmount: latest.amount * 12,
        occurrences: txs.length,
        lastDate: latest.date,
      });
    }
  });

  return items.sort((a, b) => b.annualAmount - a.annualAmount);
}

export function generatePersonalizedAdvice(params: {
  profile: UserProfile;
  budgets: BudgetCategory[];
  transactions: Transaction[];
  holdings: Holding[];
  monthKey: string;
}): AdvisoryInsight[] {
  const { profile, budgets, transactions, holdings, monthKey } = params;
  const currency = profile.currency;
  const insights: AdvisoryInsight[] = [];

  const summary = computeMonthlySummary(transactions, monthKey, profile.monthlyIncome);
  const paces = computeCategoryPace(budgets, transactions, monthKey);
  const portfolio = computePortfolioSummary(holdings);
  const rebalance = computeRebalancePlan(holdings);
  const recurring = detectRecurringSubscriptions(transactions);
  const { expectedPct } = getMonthElapsedInfo(monthKey);

  // 1. Savings Rate Rule
  if (summary.effectiveIncome > 0) {
    if (summary.savingsRate < 15) {
      const targetSavings = summary.effectiveIncome * 0.2;
      const monthlyGap = Math.max(0, targetSavings - (summary.effectiveIncome - summary.expenses));
      insights.push({
        id: 'savings_rate_low',
        priority: 'high',
        domain: 'Cashflow',
        title: `Savings rate sits at ${formatPct(summary.savingsRate)} — below the 20% baseline`,
        summary: `Redirecting ${formatMoney(monthlyGap, currency)} more per month moves your household to a resilient 20% savings rate.`,
        formulaNote: `(Income ${formatMoney(summary.effectiveIncome, currency)} − Expenses ${formatMoney(summary.expenses, currency)}) ÷ Income`,
        annualImpact: monthlyGap * 12,
        actionLabel: 'Simulate boost',
        actionTarget: 'advisor',
      });
    } else if (summary.savingsRate >= 25) {
      const surplus = summary.effectiveIncome - summary.expenses;
      insights.push({
        id: 'savings_rate_strong',
        priority: 'positive',
        domain: 'Cashflow',
        title: `Strong savings momentum at ${formatPct(summary.savingsRate)}`,
        summary: `You retained ${formatMoney(surplus, currency)} this month. Automating any extra cash above your reserve target prevents cash drag.`,
        formulaNote: `(Income − Expenses) ÷ Income ≥ 25% accelerator threshold`,
        annualImpact: surplus * 12,
        actionLabel: 'Check investments',
        actionTarget: 'investments',
      });
    }
  }

  // 2. Velocity Anomaly Detection (fastest drifting non-housing envelope)
  const riskyPace = [...paces]
    .filter((p) => !p.budget.name.toLowerCase().includes('housing') && (p.status === 'over' || p.status === 'watch'))
    .sort((a, b) => b.paceDeltaPct - a.paceDeltaPct)[0];

  if (riskyPace) {
    const overage = Math.max(0, riskyPace.projectedMonthEnd - riskyPace.budget.monthlyLimit);
    insights.push({
      id: `pace_${riskyPace.budget.id}`,
      priority: riskyPace.status === 'over' ? 'high' : 'medium',
      domain: 'Budget',
      title: `${riskyPace.budget.name} is burning ${formatPct(Math.max(0, riskyPace.paceDeltaPct), { signed: true })} faster than the month`,
      summary: `With ${formatPct(expectedPct, { decimals: 0 })} of the month elapsed, ${formatPct(riskyPace.pctSpent, { decimals: 0 })} is spent. Current velocity projects ${formatMoney(riskyPace.projectedMonthEnd, currency)} vs your ${formatMoney(riskyPace.budget.monthlyLimit, currency)} limit.`,
      formulaNote: `Daily run-rate extrapolated to month end = ${formatMoney(riskyPace.projectedMonthEnd, currency)}`,
      annualImpact: Math.max(overage * 12, riskyPace.budget.monthlyLimit * 0.15 * 12),
      actionLabel: 'Adjust budget',
      actionTarget: 'budget',
      suggestedCategory: riskyPace.budget.name,
      suggestedLimit: Math.round(riskyPace.budget.monthlyLimit * 0.9),
    });
  }

  // 3. Subscription & Recurring Leak Audit
  const nonUtilitySubs = recurring.filter((r) =>
    r.category.toLowerCase().includes('sub') ||
    r.category.toLowerCase().includes('health') ||
    r.category.toLowerCase().includes('software'),
  );
  const subMonthlyTotal = nonUtilitySubs.reduce((s, r) => s + r.monthlyAmount, 0);
  if (nonUtilitySubs.length >= 2 && subMonthlyTotal > 0) {
    const subSharePct = summary.effectiveIncome > 0 ? (subMonthlyTotal / summary.effectiveIncome) * 100 : 0;
    const trimCandidate = subMonthlyTotal * 0.25;
    insights.push({
      id: 'subscription_audit',
      priority: subSharePct >= 4 ? 'high' : 'medium',
      domain: 'Subscriptions',
      title: `${nonUtilitySubs.length} recurring charges total ${formatMoney(subMonthlyTotal * 12, currency)}/year`,
      summary: `Largest recurring items: ${nonUtilitySubs.slice(0, 2).map((s) => `${s.merchant} (${formatMoney(s.monthlyAmount, currency)}/mo)`).join(', ')}. Pruning the bottom 25% recovers ${formatMoney(trimCandidate, currency)} monthly.`,
      formulaNote: `Detected via recurring flag & repeated merchant amounts (${formatPct(subSharePct)} of income)`,
      annualImpact: trimCandidate * 12,
      actionLabel: 'Inspect ledger',
      actionTarget: 'ledger',
    });
  }

  // 4. Weekend vs Weekday Spending Bias
  const nonHousingTx = summary.monthTx.filter(
    (t) => t.type === 'expense' && !t.category.toLowerCase().includes('housing') && !t.recurring,
  );
  if (nonHousingTx.length >= 4) {
    let weekendSum = 0;
    let weekdaySum = 0;
    let weekendDays = new Set<string>();
    let weekdayDays = new Set<string>();
    nonHousingTx.forEach((t) => {
      const day = new Date(`${t.date}T00:00:00`).getDay();
      if (day === 0 || day === 6) {
        weekendSum += t.amount;
        weekendDays.add(t.date);
      } else {
        weekdaySum += t.amount;
        weekdayDays.add(t.date);
      }
    });
    const avgWeekend = weekendDays.size > 0 ? weekendSum / weekendDays.size : 0;
    const avgWeekday = weekdayDays.size > 0 ? weekdaySum / weekdayDays.size : 0;
    if (avgWeekend > 0 && avgWeekday > 0 && avgWeekend >= avgWeekday * 1.45) {
      const ratio = avgWeekend / avgWeekday;
      const estimatedShift = (avgWeekend - avgWeekday) * 4;
      insights.push({
        id: 'weekend_bias',
        priority: 'medium',
        domain: 'Habits',
        title: `Weekend spending runs ${ratio.toFixed(1)}× higher than weekdays`,
        summary: `You average ${formatMoney(avgWeekend, currency)} per active weekend day compared to ${formatMoney(avgWeekday, currency)} on weekdays. Setting a weekend cap cuts impulse leakage.`,
        formulaNote: `Non-recurring spend ÷ active days: weekend ${formatMoney(avgWeekend, currency)} vs weekday ${formatMoney(avgWeekday, currency)}`,
        annualImpact: Math.round(estimatedShift * 12),
        actionLabel: 'Review transactions',
        actionTarget: 'ledger',
      });
    }
  }

  // 5. Emergency Fund Runway & Idle Cash Drag
  const needsBudgetSum = budgets.filter((b) => b.group === 'needs').reduce((s, b) => s + b.monthlyLimit, 0);
  const monthlyEssentials = needsBudgetSum > 0 ? needsBudgetSum : summary.effectiveIncome * 0.5;
  if (monthlyEssentials > 0) {
    const runwayMonths = profile.cashReserve / monthlyEssentials;
    if (runwayMonths < profile.emergencyTargetMonths) {
      const gap = (profile.emergencyTargetMonths - runwayMonths) * monthlyEssentials;
      insights.push({
        id: 'emergency_gap',
        priority: runwayMonths < 3 ? 'high' : 'medium',
        domain: 'Reserves',
        title: `Emergency reserve covers ${runwayMonths.toFixed(1)} months (target: ${profile.emergencyTargetMonths})`,
        summary: `You are ${formatMoney(gap, currency)} short of your target cushion based on ${formatMoney(monthlyEssentials, currency)}/mo essential expenses.`,
        formulaNote: `Cash reserve ${formatMoney(profile.cashReserve, currency)} ÷ Monthly essentials ${formatMoney(monthlyEssentials, currency)}`,
        annualImpact: gap,
        actionLabel: 'Update budget split',
        actionTarget: 'advisor',
      });
    } else if (runwayMonths > profile.emergencyTargetMonths + 2.5) {
      const excessCash = (runwayMonths - profile.emergencyTargetMonths) * monthlyEssentials;
      const annualDrag = excessCash * 0.04; // 4% spread between checking & diversified assets
      insights.push({
        id: 'idle_cash_drag',
        priority: 'medium',
        domain: 'Reserves',
        title: `${formatMoney(excessCash, currency)} sits above your emergency buffer`,
        summary: `Your cash reserve spans ${runwayMonths.toFixed(1)} months. Moving excess liquidity into T-bills or broad index ETFs could earn ~${formatMoney(annualDrag, currency)} more annually.`,
        formulaNote: `Excess above ${profile.emergencyTargetMonths} mo target × 4.0% illustrative yield spread`,
        annualImpact: annualDrag,
        actionLabel: 'Open investments',
        actionTarget: 'investments',
      });
    } else {
      insights.push({
        id: 'emergency_healthy',
        priority: 'positive',
        domain: 'Reserves',
        title: `Emergency fund hits ${runwayMonths.toFixed(1)} months of essentials`,
        summary: `Your ${formatMoney(profile.cashReserve, currency)} liquid buffer comfortably matches your ${profile.emergencyTargetMonths}-month safety target.`,
        formulaNote: `Cash reserve ÷ Monthly essentials budget`,
        annualImpact: 0,
        actionLabel: 'View overview',
        actionTarget: 'overview',
      });
    }
  }

  // 6. Portfolio Allocation Drift & Concentration
  if (holdings.length > 0 && portfolio.totalValue > 0) {
    const largestDrift = [...rebalance].sort((a, b) => Math.abs(b.driftPct) - Math.abs(a.driftPct))[0];
    if (largestDrift && Math.abs(largestDrift.driftPct) >= 3) {
      const actionVerb = largestDrift.driftPct > 0 ? 'overweight' : 'underweight';
      insights.push({
        id: 'portfolio_drift',
        priority: 'medium',
        domain: 'Portfolio',
        title: `${largestDrift.holding.symbol} is ${formatPct(Math.abs(largestDrift.driftPct))} ${actionVerb} vs target`,
        summary: `Directing your next deposit toward underweight positions corrects drift without selling or creating taxable gains.`,
        formulaNote: `Current ${formatPct(largestDrift.currentPct)} vs Target ${formatPct(largestDrift.targetPct)}`,
        annualImpact: Math.abs(largestDrift.fullRebalanceDelta),
        actionLabel: 'Rebalance plan',
        actionTarget: 'investments',
      });
    }

    const largestPosition = [...rebalance].sort((a, b) => b.currentPct - a.currentPct)[0];
    if (largestPosition && largestPosition.currentPct >= 55 && holdings.length >= 2) {
      insights.push({
        id: 'portfolio_concentration',
        priority: 'medium',
        domain: 'Portfolio',
        title: `${largestPosition.holding.symbol} represents ${formatPct(largestPosition.currentPct)} of total holdings`,
        summary: `High concentration amplifies drawdowns. Consider adding international or bond exposure when deploying new contributions.`,
        formulaNote: `Position value ${formatMoney(largestPosition.marketValue, currency)} ÷ Portfolio ${formatMoney(portfolio.totalValue, currency)}`,
        annualImpact: 0,
        actionLabel: 'Review allocation',
        actionTarget: 'investments',
      });
    }

    if (portfolio.weightedExpenseRatioPct > 0.2) {
      const annualFees = (portfolio.totalValue * portfolio.weightedExpenseRatioPct) / 100;
      const lowFeeSavings = Math.max(0, annualFees - portfolio.totalValue * 0.0005);
      insights.push({
        id: 'fee_drag',
        priority: 'high',
        domain: 'Portfolio',
        title: `Weighted fund fee is ${portfolio.weightedExpenseRatioPct.toFixed(2)}% (${formatMoney(annualFees, currency)}/yr)`,
        summary: `Switching high-fee holdings to 0.05% broad index funds preserves ${formatMoney(lowFeeSavings, currency)} every year before compounding.`,
        formulaNote: `Value-weighted average expense ratio across ${holdings.length} holdings`,
        annualImpact: lowFeeSavings,
        actionLabel: 'Inspect fees',
        actionTarget: 'investments',
      });
    }
  }

  const order = { high: 0, medium: 1, positive: 2 };
  return insights.sort((a, b) => order[a.priority] - order[b.priority]);
}

// Deterministic seeded PRNG (mulberry32) so Monte Carlo sliders feel rock-solid without jitter
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomNormal(rand: () => number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

export function runMonteCarloSimulation(params: {
  initialWealth: number;
  monthlyContribution: number;
  extraMonthlyBoost: number;
  years: number;
  expectedAnnualReturn: number;
  annualVolatility: number;
  trials?: number;
}): SimulationPoint[] {
  const {
    initialWealth,
    monthlyContribution,
    extraMonthlyBoost,
    years,
    expectedAnnualReturn,
    annualVolatility,
    trials = 400,
  } = params;

  const rand = mulberry32(42197);
  const dt = 1 / 12;
  const drift = (expectedAnnualReturn - 0.5 * annualVolatility * annualVolatility) * dt;
  const volSqrtDt = annualVolatility * Math.sqrt(dt);

  const yearlySamples: number[][] = Array.from({ length: years + 1 }, () => []);
  for (let t = 0; t < trials; t++) {
    let wealth = initialWealth;
    yearlySamples[0].push(wealth);
    for (let y = 1; y <= years; y++) {
      for (let m = 0; m < 12; m++) {
        const z = randomNormal(rand);
        wealth = Math.max(0, wealth * Math.exp(drift + volSqrtDt * z) + monthlyContribution);
      }
      yearlySamples[y].push(wealth);
    }
  }

  const percentile = (sorted: number[], p: number) => {
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
    return sorted[idx];
  };

  let optWealth = initialWealth;
  let contribOnly = initialWealth;
  const monthlyRate = Math.pow(1 + expectedAnnualReturn, dt) - 1;
  const startYear = new Date().getFullYear();

  const points: SimulationPoint[] = [];
  for (let y = 0; y <= years; y++) {
    if (y > 0) {
      for (let m = 0; m < 12; m++) {
        optWealth = optWealth * (1 + monthlyRate) + monthlyContribution + extraMonthlyBoost;
        contribOnly += monthlyContribution;
      }
    }
    const sorted = [...yearlySamples[y]].sort((a, b) => a - b);
    points.push({
      year: y,
      label: `${startYear + y}`,
      p10: Math.round(percentile(sorted, 0.1)),
      p25: Math.round(percentile(sorted, 0.25)),
      p50: Math.round(percentile(sorted, 0.5)),
      p75: Math.round(percentile(sorted, 0.75)),
      p90: Math.round(percentile(sorted, 0.9)),
      optimized: Math.round(optWealth),
      contributionsOnly: Math.round(contribOnly),
    });
  }

  return points;
}

export function monthsToReachTarget(
  initial: number,
  monthlyContribution: number,
  annualReturn: number,
  target: number,
  maxMonths = 600,
): number | null {
  if (initial >= target) return 0;
  const r = Math.pow(1 + annualReturn, 1 / 12) - 1;
  let balance = initial;
  for (let m = 1; m <= maxMonths; m++) {
    balance = balance * (1 + r) + monthlyContribution;
    if (balance >= target) return m;
  }
  return null;
}

export function computeImpulseOpportunityCost(params: {
  amount: number;
  frequency: 'once' | 'daily' | 'weekly' | 'monthly';
  annualReturn: number;
  monthlyIncome: number;
}) {
  const { amount, frequency, annualReturn, monthlyIncome } = params;
  const safeAmount = Math.max(0, amount);
  const hourlyWage = monthlyIncome > 0 ? monthlyIncome / 160 : 35;

  const monthlyEquivalent =
    frequency === 'daily'
      ? safeAmount * 30.4
      : frequency === 'weekly'
        ? safeAmount * 4.33
        : frequency === 'monthly'
          ? safeAmount
          : 0;

  const annualCost = frequency === 'once' ? safeAmount : monthlyEquivalent * 12;

  const fv = (years: number) => {
    if (frequency === 'once') {
      return safeAmount * Math.pow(1 + annualReturn, years);
    }
    const r = Math.pow(1 + annualReturn, 1 / 12) - 1;
    const n = years * 12;
    if (r === 0) return monthlyEquivalent * n;
    return monthlyEquivalent * ((Math.pow(1 + r, n) - 1) / r);
  };

  return {
    annualCost,
    workHoursOnce: safeAmount / hourlyWage,
    workHoursPerYear: annualCost / hourlyWage,
    fv10: fv(10),
    fv20: fv(20),
    fv30: fv(30),
  };
}

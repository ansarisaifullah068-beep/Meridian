export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'INR' | 'JPY';
export type RiskProfile = 'conservative' | 'balanced' | 'growth';
export type BudgetGroup = 'needs' | 'wants' | 'savings';
export type TransactionType = 'expense' | 'income' | 'investment';
export type AssetClass = 'equities' | 'bonds' | 'international' | 'cash' | 'crypto' | 'real_estate';

export type NavView = 'overview' | 'budget' | 'ledger' | 'investments' | 'advisor';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  monthlyIncome: number;
  emergencyTargetMonths: number;
  cashReserve: number;
  riskProfile: RiskProfile;
  needsPct: number;
  wantsPct: number;
  investPct: number;
  bufferPct: number;
  seededStarter: boolean;
}

export interface BudgetCategory {
  id: string;
  ownerId: string;
  name: string;
  group: BudgetGroup;
  monthlyLimit: number;
}

export interface Transaction {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  merchant: string;
  category: string;
  type: TransactionType;
  amount: number;
  recurring: boolean;
  note: string;
}

export interface Holding {
  id: string;
  ownerId: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  shares: number;
  avgCost: number;
  currentPrice: number;
  targetPct: number;
  dividendYieldPct: number;
  expenseRatioPct: number;
}

export interface SavingsGoal {
  id: string;
  ownerId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  monthlyContribution: number;
}

export interface CategoryPace {
  budget: BudgetCategory;
  spent: number;
  remaining: number;
  pctSpent: number;
  expectedPct: number;
  paceDeltaPct: number;
  projectedMonthEnd: number;
  status: 'on_track' | 'watch' | 'over';
}

export interface AdvisoryInsight {
  id: string;
  priority: 'high' | 'medium' | 'positive';
  domain: 'Cashflow' | 'Budget' | 'Subscriptions' | 'Reserves' | 'Portfolio' | 'Habits';
  title: string;
  summary: string;
  formulaNote: string;
  annualImpact: number;
  actionLabel: string;
  actionTarget: NavView;
  suggestedCategory?: string;
  suggestedLimit?: number;
}

export interface RebalanceRow {
  holding: Holding;
  marketValue: number;
  currentPct: number;
  targetPct: number;
  driftPct: number;
  fullRebalanceDelta: number;
  cashOnlyBuy: number;
}

export interface SimulationPoint {
  year: number;
  label: string;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  optimized: number;
  contributionsOnly: number;
}

export interface RecurringAuditItem {
  merchant: string;
  category: string;
  monthlyAmount: number;
  annualAmount: number;
  occurrences: number;
  lastDate: string;
}

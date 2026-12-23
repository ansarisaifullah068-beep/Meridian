import { BudgetCategory, Holding, SavingsGoal, Transaction, UserProfile } from '../types/finance';
import { currentMonthKey } from './validation';
import { shiftMonthKey } from './format';

function dateInMonth(monthKey: string, day: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const safeDay = Math.min(Math.max(1, day), maxDay);
  return `${monthKey}-${String(safeDay).padStart(2, '0')}`;
}

// Purely client-side sandbox preview data (never auto-written to Firestore).
export function createSandboxData() {
  const ownerId = 'sandbox';
  const thisMonth = currentMonthKey();
  const prevMonth = shiftMonthKey(thisMonth, -1);
  const twoMonthsAgo = shiftMonthKey(thisMonth, -2);
  const todayDay = Math.max(1, new Date().getDate());
  const d = (offsetFromToday: number) => Math.max(1, Math.min(todayDay, todayDay - offsetFromToday));

  const profile: UserProfile = {
    ownerId,
    displayName: 'Alex Mercer',
    email: 'preview@meridian.local',
    currency: 'USD',
    monthlyIncome: 7800,
    emergencyTargetMonths: 6,
    cashReserve: 24500,
    riskProfile: 'growth',
    needsPct: 50,
    wantsPct: 20,
    investPct: 22,
    bufferPct: 8,
    seededStarter: false,
  };

  const budgets: BudgetCategory[] = [
    { id: 'b_housing', ownerId, name: 'Housing & Utilities', group: 'needs', monthlyLimit: 2150 },
    { id: 'b_groceries', ownerId, name: 'Groceries', group: 'needs', monthlyLimit: 620 },
    { id: 'b_transport', ownerId, name: 'Transport', group: 'needs', monthlyLimit: 320 },
    { id: 'b_health', ownerId, name: 'Health & Wellness', group: 'needs', monthlyLimit: 220 },
    { id: 'b_dining', ownerId, name: 'Dining & Coffee', group: 'wants', monthlyLimit: 400 },
    { id: 'b_subs', ownerId, name: 'Subscriptions', group: 'wants', monthlyLimit: 180 },
    { id: 'b_shopping', ownerId, name: 'Shopping & Lifestyle', group: 'wants', monthlyLimit: 380 },
    { id: 'b_travel', ownerId, name: 'Travel & Leisure', group: 'wants', monthlyLimit: 350 },
  ];

  const transactions: Transaction[] = [
    // Current month
    { id: 't_01', ownerId, date: dateInMonth(thisMonth, 1), merchant: 'Payroll Deposit', category: 'Salary', type: 'income', amount: 3900, recurring: true, note: 'Bi-weekly net pay' },
    { id: 't_02', ownerId, date: dateInMonth(thisMonth, 2), merchant: 'Harborview Apartments', category: 'Housing & Utilities', type: 'expense', amount: 1890, recurring: true, note: 'Monthly rent' },
    { id: 't_03', ownerId, date: dateInMonth(thisMonth, 4), merchant: 'City Power & Fiber', category: 'Housing & Utilities', type: 'expense', amount: 186, recurring: true, note: 'Electricity and broadband' },
    { id: 't_04', ownerId, date: dateInMonth(thisMonth, d(14)), merchant: 'Fresh Market', category: 'Groceries', type: 'expense', amount: 142.8, recurring: false, note: 'Weekly pantry restock' },
    { id: 't_05', ownerId, date: dateInMonth(thisMonth, d(11)), merchant: 'Osteria Verde', category: 'Dining & Coffee', type: 'expense', amount: 118.4, recurring: false, note: 'Weekend dinner' },
    { id: 't_06', ownerId, date: dateInMonth(thisMonth, d(10)), merchant: 'StreamFlix Pro', category: 'Subscriptions', type: 'expense', amount: 22.99, recurring: true, note: 'Streaming plan' },
    { id: 't_07', ownerId, date: dateInMonth(thisMonth, d(9)), merchant: 'CloudSuite Workspace', category: 'Subscriptions', type: 'expense', amount: 48.0, recurring: true, note: 'Software tools' },
    { id: 't_08', ownerId, date: dateInMonth(thisMonth, d(8)), merchant: 'Pulse Fitness Club', category: 'Health & Wellness', type: 'expense', amount: 95.0, recurring: true, note: 'Monthly membership' },
    { id: 't_09', ownerId, date: dateInMonth(thisMonth, d(7)), merchant: 'Metro Rail Pass', category: 'Transport', type: 'expense', amount: 112.0, recurring: true, note: 'Commuter pass' },
    { id: 't_10', ownerId, date: dateInMonth(thisMonth, d(6)), merchant: 'Blue Bottle Roasters', category: 'Dining & Coffee', type: 'expense', amount: 46.5, recurring: false, note: 'Coffee and pastries' },
    { id: 't_11', ownerId, date: dateInMonth(thisMonth, d(5)), merchant: 'Vanguard Auto-Invest', category: 'Index Funds', type: 'investment', amount: 1200, recurring: true, note: 'Monthly VTI + VXUS transfer' },
    { id: 't_12', ownerId, date: dateInMonth(thisMonth, d(5)), merchant: 'Northstar Outfitters', category: 'Shopping & Lifestyle', type: 'expense', amount: 248.0, recurring: false, note: 'Weekend jacket order' },
    { id: 't_13', ownerId, date: dateInMonth(thisMonth, d(4)), merchant: 'Fresh Market', category: 'Groceries', type: 'expense', amount: 164.25, recurring: false, note: 'Produce and household' },
    { id: 't_14', ownerId, date: dateInMonth(thisMonth, d(3)), merchant: 'Bistro Marais', category: 'Dining & Coffee', type: 'expense', amount: 132.0, recurring: false, note: 'Saturday brunch & wine' },
    { id: 't_15', ownerId, date: dateInMonth(thisMonth, d(2)), merchant: 'MusicFlow Family', category: 'Subscriptions', type: 'expense', amount: 19.99, recurring: true, note: 'Audio subscription' },
    { id: 't_16', ownerId, date: dateInMonth(thisMonth, d(2)), merchant: 'Design News Digest', category: 'Subscriptions', type: 'expense', amount: 34.0, recurring: true, note: 'Monthly trade journal' },
    { id: 't_17', ownerId, date: dateInMonth(thisMonth, d(1)), merchant: 'Apex Rideshare', category: 'Transport', type: 'expense', amount: 68.4, recurring: false, note: 'Airport & evening rides' },
    { id: 't_18', ownerId, date: dateInMonth(thisMonth, d(0)), merchant: 'Payroll Deposit', category: 'Salary', type: 'income', amount: 3900, recurring: true, note: 'Bi-weekly net pay' },
    { id: 't_19', ownerId, date: dateInMonth(thisMonth, d(0)), merchant: 'Sora Ramen Bar', category: 'Dining & Coffee', type: 'expense', amount: 64.9, recurring: false, note: 'Friday night dinner' },
    { id: 't_20', ownerId, date: dateInMonth(thisMonth, d(1)), merchant: 'CloudStorage Plus', category: 'Subscriptions', type: 'expense', amount: 14.99, recurring: true, note: 'Backup plan' },

    // Previous month
    { id: 't_p1', ownerId, date: dateInMonth(prevMonth, 1), merchant: 'Payroll Deposit', category: 'Salary', type: 'income', amount: 3900, recurring: true, note: 'Bi-weekly net pay' },
    { id: 't_p2', ownerId, date: dateInMonth(prevMonth, 15), merchant: 'Payroll Deposit', category: 'Salary', type: 'income', amount: 3900, recurring: true, note: 'Bi-weekly net pay' },
    { id: 't_p3', ownerId, date: dateInMonth(prevMonth, 2), merchant: 'Harborview Apartments', category: 'Housing & Utilities', type: 'expense', amount: 1890, recurring: true, note: 'Monthly rent' },
    { id: 't_p4', ownerId, date: dateInMonth(prevMonth, 5), merchant: 'City Power & Fiber', category: 'Housing & Utilities', type: 'expense', amount: 174, recurring: true, note: 'Electricity and broadband' },
    { id: 't_p5', ownerId, date: dateInMonth(prevMonth, 8), merchant: 'Fresh Market', category: 'Groceries', type: 'expense', amount: 528, recurring: false, note: 'Monthly grocery total' },
    { id: 't_p6', ownerId, date: dateInMonth(prevMonth, 11), merchant: 'Osteria Verde', category: 'Dining & Coffee', type: 'expense', amount: 340, recurring: false, note: 'Dining out' },
    { id: 't_p7', ownerId, date: dateInMonth(prevMonth, 12), merchant: 'StreamFlix Pro', category: 'Subscriptions', type: 'expense', amount: 22.99, recurring: true, note: 'Streaming plan' },
    { id: 't_p8', ownerId, date: dateInMonth(prevMonth, 12), merchant: 'CloudSuite Workspace', category: 'Subscriptions', type: 'expense', amount: 48.0, recurring: true, note: 'Software tools' },
    { id: 't_p9', ownerId, date: dateInMonth(prevMonth, 14), merchant: 'Vanguard Auto-Invest', category: 'Index Funds', type: 'investment', amount: 1450, recurring: true, note: 'Monthly ETF contribution' },
    { id: 't_p10', ownerId, date: dateInMonth(prevMonth, 18), merchant: 'Coastline Rail', category: 'Travel & Leisure', type: 'expense', amount: 265, recurring: false, note: 'Weekend getaway' },
    { id: 't_p11', ownerId, date: dateInMonth(prevMonth, 20), merchant: 'Northstar Outfitters', category: 'Shopping & Lifestyle', type: 'expense', amount: 192, recurring: false, note: 'Apparel' },

    // Two months ago
    { id: 't_m1', ownerId, date: dateInMonth(twoMonthsAgo, 1), merchant: 'Payroll Deposit', category: 'Salary', type: 'income', amount: 7800, recurring: true, note: 'Monthly salary' },
    { id: 't_m2', ownerId, date: dateInMonth(twoMonthsAgo, 2), merchant: 'Harborview Apartments', category: 'Housing & Utilities', type: 'expense', amount: 2054, recurring: true, note: 'Rent + utilities' },
    { id: 't_m3', ownerId, date: dateInMonth(twoMonthsAgo, 9), merchant: 'Fresh Market', category: 'Groceries', type: 'expense', amount: 495, recurring: false, note: 'Groceries' },
    { id: 't_m4', ownerId, date: dateInMonth(twoMonthsAgo, 14), merchant: 'Dining Collective', category: 'Dining & Coffee', type: 'expense', amount: 298, recurring: false, note: 'Dining out' },
    { id: 't_m5', ownerId, date: dateInMonth(twoMonthsAgo, 15), merchant: 'Vanguard Auto-Invest', category: 'Index Funds', type: 'investment', amount: 1350, recurring: true, note: 'ETF contribution' },
    { id: 't_m6', ownerId, date: dateInMonth(twoMonthsAgo, 19), merchant: 'Metro Rail & Rides', category: 'Transport', type: 'expense', amount: 215, recurring: false, note: 'Transport' },
  ];

  const holdings: Holding[] = [
    { id: 'h_vti', ownerId, symbol: 'VTI', name: 'Vanguard Total Stock Market ETF', assetClass: 'equities', shares: 148, avgCost: 232.4, currentPrice: 289.1, targetPct: 50, dividendYieldPct: 1.35, expenseRatioPct: 0.03 },
    { id: 'h_vxus', ownerId, symbol: 'VXUS', name: 'Vanguard Total International ETF', assetClass: 'international', shares: 210, avgCost: 56.8, currentPrice: 63.4, targetPct: 20, dividendYieldPct: 3.1, expenseRatioPct: 0.07 },
    { id: 'h_bnd', ownerId, symbol: 'BND', name: 'Vanguard Total Bond Market ETF', assetClass: 'bonds', shares: 165, avgCost: 72.1, currentPrice: 73.6, targetPct: 18, dividendYieldPct: 4.2, expenseRatioPct: 0.03 },
    { id: 'h_vnq', ownerId, symbol: 'VNQ', name: 'Real Estate Index ETF', assetClass: 'real_estate', shares: 62, avgCost: 84.0, currentPrice: 91.2, targetPct: 7, dividendYieldPct: 3.9, expenseRatioPct: 0.12 },
    { id: 'h_sgov', ownerId, symbol: 'SGOV', name: '0-3 Month Treasury Bill ETF', assetClass: 'cash', shares: 44, avgCost: 100.2, currentPrice: 100.55, targetPct: 5, dividendYieldPct: 4.85, expenseRatioPct: 0.07 },
  ];

  const goals: SavingsGoal[] = [
    { id: 'g_fi', ownerId, name: 'Financial Independence Fund', targetAmount: 500000, currentAmount: 78200, targetDate: `${new Date().getFullYear() + 12}-12-31`, monthlyContribution: 1500 },
    { id: 'g_home', ownerId, name: 'Down Payment Reserve', targetAmount: 85000, currentAmount: 24500, targetDate: `${new Date().getFullYear() + 4}-06-30`, monthlyContribution: 700 },
  ];

  return { profile, budgets, transactions, holdings, goals };
}

// Compact <= 10-doc starter kit strictly for explicit user-triggered Firestore seeding
export function createStarterFirestoreSeed(ownerId: string) {
  const thisMonth = currentMonthKey();
  const budgets: Omit<BudgetCategory, 'id'>[] = [
    { ownerId, name: 'Housing & Utilities', group: 'needs', monthlyLimit: 1900 },
    { ownerId, name: 'Groceries', group: 'needs', monthlyLimit: 550 },
    { ownerId, name: 'Dining & Coffee', group: 'wants', monthlyLimit: 320 },
    { ownerId, name: 'Subscriptions', group: 'wants', monthlyLimit: 120 },
  ];

  const transactions: Omit<Transaction, 'id'>[] = [
    { ownerId, date: dateInMonth(thisMonth, 1), merchant: 'Payroll Deposit', category: 'Salary', type: 'income', amount: 6500, recurring: true, note: 'Monthly net income' },
    { ownerId, date: dateInMonth(thisMonth, 2), merchant: 'Apartment Rent', category: 'Housing & Utilities', type: 'expense', amount: 1720, recurring: true, note: 'Housing' },
    { ownerId, date: dateInMonth(thisMonth, 5), merchant: 'Local Grocery', category: 'Groceries', type: 'expense', amount: 185, recurring: false, note: 'Weekly groceries' },
    { ownerId, date: dateInMonth(thisMonth, 6), merchant: 'Index Fund Auto-Buy', category: 'Index Funds', type: 'investment', amount: 950, recurring: true, note: 'Monthly investment' },
  ];

  const holdings: Omit<Holding, 'id'>[] = [
    { ownerId, symbol: 'VTI', name: 'Vanguard Total Stock Market ETF', assetClass: 'equities', shares: 45, avgCost: 248, currentPrice: 289.1, targetPct: 70, dividendYieldPct: 1.35, expenseRatioPct: 0.03 },
    { ownerId, symbol: 'BND', name: 'Vanguard Total Bond Market ETF', assetClass: 'bonds', shares: 95, avgCost: 72.5, currentPrice: 73.6, targetPct: 30, dividendYieldPct: 4.2, expenseRatioPct: 0.03 },
  ];

  // Total: 4 + 4 + 2 = 10 documents strictly adhering to quota guidelines.
  return { budgets, transactions, holdings };
}

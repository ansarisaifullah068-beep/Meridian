import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  AssetClass,
  BudgetCategory,
  BudgetGroup,
  CurrencyCode,
  Holding,
  RiskProfile,
  SavingsGoal,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types/finance';
import {
  clampNumber,
  FIELD_LIMITS,
  sanitizeSymbol,
  sanitizeText,
  todayIsoDate,
} from '../lib/validation';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, onClose, children }: ModalShellProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white border border-[#E4E7EC] rounded-xl shadow-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E7EC]">
          <h2 className="text-base font-semibold text-[#0F172A]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0D5C54] focus:ring-2 focus:ring-[#0D5C54]/15 transition-colors';
const labelCls = 'block text-xs font-medium text-[#475569] mb-1.5';

export function TransactionModal(props: {
  initial?: Transaction | null;
  categories: string[];
  onClose: () => void;
  onSave: (data: Omit<Transaction, 'id' | 'ownerId'>, existingId?: string) => Promise<void> | void;
}) {
  const { initial, categories, onClose, onSave } = props;
  const [type, setType] = useState<TransactionType>(initial?.type ?? 'expense');
  const [date, setDate] = useState(initial?.date ?? todayIsoDate());
  const [merchant, setMerchant] = useState(initial?.merchant ?? '');
  const [category, setCategory] = useState(initial?.category ?? categories[0] ?? 'Groceries');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [recurring, setRecurring] = useState(initial?.recurring ?? false);
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const defaultCats =
    type === 'income'
      ? ['Salary', 'Bonus', 'Dividends', 'Freelance', 'Other Income']
      : type === 'investment'
        ? ['Index Funds', 'Bonds', 'Retirement', 'Cash Reserve', 'Individual Stocks']
        : categories.length > 0
          ? categories
          : ['Housing & Utilities', 'Groceries', 'Dining & Coffee', 'Transport', 'Subscriptions'];

  const activeCategoryOptions = Array.from(new Set([...defaultCats, category].filter(Boolean)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMerchant = sanitizeText(merchant, FIELD_LIMITS.MERCHANT_MAX);
    const cleanCategory = sanitizeText(category, FIELD_LIMITS.CATEGORY_MAX);
    const cleanNote = sanitizeText(note, FIELD_LIMITS.NOTE_MAX);
    const numericAmount = Number(amount);

    if (!cleanMerchant) {
      setError('Enter a merchant or description.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > FIELD_LIMITS.AMOUNT_MAX) {
      setError('Enter an amount greater than 0.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          date,
          merchant: cleanMerchant,
          category: cleanCategory || 'General',
          type,
          amount: Math.round(numericAmount * 100) / 100,
          recurring,
          note: cleanNote,
        },
        initial?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={initial ? 'Edit Transaction' : 'Log Transaction'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
          {(['expense', 'income', 'investment'] as TransactionType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                if (t === 'income') setCategory('Salary');
                else if (t === 'investment') setCategory('Index Funds');
                else setCategory(categories[0] ?? 'Groceries');
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                type === t ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Amount</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>Merchant or source</label>
          <input
            type="text"
            required
            maxLength={FIELD_LIMITS.MERCHANT_MAX}
            placeholder={type === 'income' ? 'Payroll Deposit' : 'Fresh Market'}
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
            {activeCategoryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelCls}>Note (optional)</label>
          <input
            type="text"
            maxLength={FIELD_LIMITS.NOTE_MAX}
            placeholder="Add context for your future self"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputCls}
          />
        </div>

        <label className="flex items-center gap-2.5 text-sm text-[#334155] select-none">
          <input
            type="checkbox"
            checked={recurring}
            onChange={(e) => setRecurring(e.target.checked)}
            className="w-4 h-4 rounded border-[#CBD5E1] accent-[#0D5C54]"
          />
          <span>Recurring monthly charge or transfer</span>
        </label>

        {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] rounded-lg hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {saving ? 'Saving...' : initial ? 'Save Changes' : 'Add Entry'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function BudgetModal(props: {
  initial?: BudgetCategory | null;
  onClose: () => void;
  onSave: (data: Omit<BudgetCategory, 'id' | 'ownerId'>, existingId?: string) => Promise<void> | void;
}) {
  const { initial, onClose, onSave } = props;
  const [name, setName] = useState(initial?.name ?? '');
  const [group, setGroup] = useState<BudgetGroup>(initial?.group ?? 'wants');
  const [limit, setLimit] = useState(initial ? String(initial.monthlyLimit) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(name, FIELD_LIMITS.BUDGET_NAME_MAX);
    const numLimit = Number(limit);
    if (!cleanName) {
      setError('Enter a category name.');
      return;
    }
    if (!Number.isFinite(numLimit) || numLimit < 0 || numLimit > FIELD_LIMITS.AMOUNT_MAX) {
      setError('Enter a valid monthly limit.');
      return;
    }
    setSaving(true);
    try {
      await onSave({ name: cleanName, group, monthlyLimit: Math.round(numLimit * 100) / 100 }, initial?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save category.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={initial ? 'Edit Budget Envelope' : 'New Budget Envelope'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Category name</label>
          <input
            type="text"
            required
            maxLength={FIELD_LIMITS.BUDGET_NAME_MAX}
            placeholder="e.g. Dining & Coffee"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Group</label>
            <select value={group} onChange={(e) => setGroup(e.target.value as BudgetGroup)} className={inputCls}>
              <option value="needs">Essential Needs</option>
              <option value="wants">Discretionary Wants</option>
              <option value="savings">Savings & Buffer</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Monthly limit</label>
            <input
              type="number"
              required
              min="0"
              step="1"
              placeholder="400"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>
        {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] rounded-lg hover:bg-slate-100">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] disabled:opacity-50 whitespace-nowrap">
            {saving ? 'Saving...' : initial ? 'Update Limit' : 'Create Envelope'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function HoldingModal(props: {
  initial?: Holding | null;
  onClose: () => void;
  onSave: (data: Omit<Holding, 'id' | 'ownerId'>, existingId?: string) => Promise<void> | void;
}) {
  const { initial, onClose, onSave } = props;
  const [symbol, setSymbol] = useState(initial?.symbol ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [assetClass, setAssetClass] = useState<AssetClass>(initial?.assetClass ?? 'equities');
  const [shares, setShares] = useState(initial ? String(initial.shares) : '');
  const [avgCost, setAvgCost] = useState(initial ? String(initial.avgCost) : '');
  const [currentPrice, setCurrentPrice] = useState(initial ? String(initial.currentPrice) : '');
  const [targetPct, setTargetPct] = useState(initial ? String(initial.targetPct) : '10');
  const [dividendYieldPct, setDividendYieldPct] = useState(initial ? String(initial.dividendYieldPct) : '1.5');
  const [expenseRatioPct, setExpenseRatioPct] = useState(initial ? String(initial.expenseRatioPct) : '0.05');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSymbol = sanitizeSymbol(symbol);
    const cleanName = sanitizeText(name, FIELD_LIMITS.HOLDING_NAME_MAX);
    if (!cleanSymbol) {
      setError('Enter a valid ticker symbol (letters/numbers).');
      return;
    }
    if (!cleanName) {
      setError('Enter a security or fund name.');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          symbol: cleanSymbol,
          name: cleanName,
          assetClass,
          shares: clampNumber(Number(shares), 0, FIELD_LIMITS.AMOUNT_MAX),
          avgCost: clampNumber(Number(avgCost), 0, FIELD_LIMITS.AMOUNT_MAX),
          currentPrice: clampNumber(Number(currentPrice), 0, FIELD_LIMITS.AMOUNT_MAX),
          targetPct: clampNumber(Number(targetPct), 0, 100),
          dividendYieldPct: clampNumber(Number(dividendYieldPct), 0, 100),
          expenseRatioPct: clampNumber(Number(expenseRatioPct), 0, FIELD_LIMITS.EXPENSE_RATIO_MAX),
        },
        initial?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save holding.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={initial ? `Edit ${initial.symbol}` : 'Add Portfolio Holding'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Ticker</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.SYMBOL_MAX}
              placeholder="VTI"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              className={`${inputCls} font-mono uppercase`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Fund or security name</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.HOLDING_NAME_MAX}
              placeholder="Vanguard Total Stock Market ETF"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Asset class</label>
            <select value={assetClass} onChange={(e) => setAssetClass(e.target.value as AssetClass)} className={inputCls}>
              <option value="equities">US Equities</option>
              <option value="international">International</option>
              <option value="bonds">Bonds</option>
              <option value="real_estate">Real Estate</option>
              <option value="cash">Cash / T-Bills</option>
              <option value="crypto">Digital Assets</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Target allocation (%)</label>
            <input type="number" step="0.5" min="0" max="100" required value={targetPct} onChange={(e) => setTargetPct(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Shares</label>
            <input type="number" step="0.0001" min="0" required value={shares} onChange={(e) => setShares(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelCls}>Avg cost</label>
            <input type="number" step="0.01" min="0" required value={avgCost} onChange={(e) => setAvgCost(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelCls}>Current price</label>
            <input type="number" step="0.01" min="0" required value={currentPrice} onChange={(e) => setCurrentPrice(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Dividend yield (%)</label>
            <input type="number" step="0.05" min="0" max="100" value={dividendYieldPct} onChange={(e) => setDividendYieldPct(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelCls}>Expense ratio (%)</label>
            <input type="number" step="0.01" min="0" max="5" value={expenseRatioPct} onChange={(e) => setExpenseRatioPct(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
        </div>
        {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] rounded-lg hover:bg-slate-100">Cancel</button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] disabled:opacity-50 whitespace-nowrap">
            {saving ? 'Saving...' : initial ? 'Save Position' : 'Add Holding'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ProfileSettingsModal(props: {
  profile: UserProfile;
  onClose: () => void;
  onSave: (updates: Partial<UserProfile>) => Promise<void> | void;
}) {
  const { profile, onClose, onSave } = props;
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [monthlyIncome, setMonthlyIncome] = useState(String(profile.monthlyIncome));
  const [cashReserve, setCashReserve] = useState(String(profile.cashReserve));
  const [emergencyTargetMonths, setEmergencyTargetMonths] = useState(String(profile.emergencyTargetMonths));
  const [riskProfile, setRiskProfile] = useState<RiskProfile>(profile.riskProfile);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        currency,
        monthlyIncome: clampNumber(Number(monthlyIncome), 0, FIELD_LIMITS.AMOUNT_MAX),
        cashReserve: clampNumber(Number(cashReserve), 0, FIELD_LIMITS.AMOUNT_MAX),
        emergencyTargetMonths: clampNumber(
          Math.round(Number(emergencyTargetMonths)),
          FIELD_LIMITS.EMERGENCY_MONTHS_MIN,
          FIELD_LIMITS.EMERGENCY_MONTHS_MAX,
        ),
        riskProfile,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title="Financial Profile Settings" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Display currency</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className={inputCls}>
              {(['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'JPY'] as CurrencyCode[]).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Projection risk profile</label>
            <select value={riskProfile} onChange={(e) => setRiskProfile(e.target.value as RiskProfile)} className={inputCls}>
              <option value="conservative">Conservative (5.2%)</option>
              <option value="balanced">Balanced (7.2%)</option>
              <option value="growth">Growth (8.8%)</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Expected monthly income</label>
            <input type="number" min="0" step="50" value={monthlyIncome} onChange={(e) => setMonthlyIncome(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelCls}>Cash reserve balance</label>
            <input type="number" min="0" step="100" value={cashReserve} onChange={(e) => setCashReserve(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Emergency fund target (months of essentials)</label>
          <input type="number" min="1" max="36" value={emergencyTargetMonths} onChange={(e) => setEmergencyTargetMonths(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] rounded-lg hover:bg-slate-100">Cancel</button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] disabled:opacity-50 whitespace-nowrap">
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function GoalModal(props: {
  initial?: SavingsGoal | null;
  onClose: () => void;
  onSave: (data: Omit<SavingsGoal, 'id' | 'ownerId'>, existingId?: string) => Promise<void> | void;
}) {
  const { initial, onClose, onSave } = props;
  const [name, setName] = useState(initial?.name ?? '');
  const [targetAmount, setTargetAmount] = useState(initial ? String(initial.targetAmount) : '50000');
  const [currentAmount, setCurrentAmount] = useState(initial ? String(initial.currentAmount) : '0');
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? `${new Date().getFullYear() + 3}-12-31`);
  const [monthlyContribution, setMonthlyContribution] = useState(initial ? String(initial.monthlyContribution) : '500');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(
        {
          name: sanitizeText(name, FIELD_LIMITS.GOAL_NAME_MAX) || 'Savings Goal',
          targetAmount: clampNumber(Number(targetAmount), 0, FIELD_LIMITS.AMOUNT_MAX),
          currentAmount: clampNumber(Number(currentAmount), 0, FIELD_LIMITS.AMOUNT_MAX),
          targetDate,
          monthlyContribution: clampNumber(Number(monthlyContribution), 0, FIELD_LIMITS.AMOUNT_MAX),
        },
        initial?.id,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={initial ? 'Edit Goal' : 'New Financial Goal'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Goal name</label>
          <input type="text" required maxLength={FIELD_LIMITS.GOAL_NAME_MAX} placeholder="e.g. Home Down Payment" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Target amount</label>
            <input type="number" min="1" required value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelCls}>Saved so far</label>
            <input type="number" min="0" required value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Monthly contribution</label>
            <input type="number" min="0" required value={monthlyContribution} onChange={(e) => setMonthlyContribution(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelCls}>Target date</label>
            <input type="date" required value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] rounded-lg hover:bg-slate-100">Cancel</button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] disabled:opacity-50 whitespace-nowrap">
            {saving ? 'Saving...' : 'Save Goal'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

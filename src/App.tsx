import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  LayoutDashboard,
  ListOrdered,
  LogIn,
  LogOut,
  Menu,
  PieChart as PieChartIcon,
  Plus,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isQuotaError,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  BudgetCategory,
  Holding,
  NavView,
  SavingsGoal,
  Transaction,
  UserProfile,
} from './types/finance';
import {
  computeCategoryPace,
  generatePersonalizedAdvice,
} from './lib/advisoryEngine';
import { createSandboxData, createStarterFirestoreSeed } from './lib/sampleData';
import { currentMonthKey, FIELD_LIMITS, makeSafeId, sanitizeText } from './lib/validation';
import { formatMonthLabel, shiftMonthKey } from './lib/format';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { BudgetView } from './components/BudgetView';
import { LedgerView } from './components/LedgerView';
import { InvestmentsView } from './components/InvestmentsView';
import { AdvisorView } from './components/AdvisorView';
import {
  BudgetModal,
  GoalModal,
  HoldingModal,
  ProfileSettingsModal,
  TransactionModal,
} from './components/FinanceModals';

const NAV_ITEMS: { key: NavView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'budget', label: 'Budget', icon: Wallet },
  { key: 'ledger', label: 'Ledger', icon: ListOrdered },
  { key: 'investments', label: 'Investments', icon: PieChartIcon },
  { key: 'advisor', label: 'Advisor', icon: Compass },
];

const VIEW_TITLES: Record<NavView, { title: string; subtitle: string }> = {
  overview: { title: 'Financial overview', subtitle: 'Monthly cashflow, net worth, and personalized local guidance' },
  budget: { title: 'Monthly budget', subtitle: 'Track spending envelopes against elapsed calendar pace' },
  ledger: { title: 'Transaction ledger', subtitle: 'Search, filter, export, and audit recurring commitments' },
  investments: { title: 'Investment portfolio', subtitle: 'Holdings, unrealized return, and tax-smart rebalancing' },
  advisor: { title: 'Advisory studio', subtitle: 'Deterministic insights, Monte Carlo projections, and planning tools' },
};

export function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [activeView, setActiveView] = useState<NavView>('overview');
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Sandbox initial state for unauthenticated visitors
  const [sandboxState, setSandboxState] = useState(() => createSandboxData());

  // Firestore synced state for authenticated users
  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudBudgets, setCloudBudgets] = useState<BudgetCategory[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudHoldings, setCloudHoldings] = useState<Holding[]>([]);
  const [cloudGoals, setCloudGoals] = useState<SavingsGoal[]>([]);

  // Modal state
  const [txModal, setTxModal] = useState<{ open: boolean; item: Transaction | null }>({ open: false, item: null });
  const [budgetModal, setBudgetModal] = useState<{ open: boolean; item: BudgetCategory | null }>({ open: false, item: null });
  const [holdingModal, setHoldingModal] = useState<{ open: boolean; item: Holding | null }>({ open: false, item: null });
  const [goalModal, setGoalModal] = useState<{ open: boolean; item: SavingsGoal | null }>({ open: false, item: null });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const isSandbox = !user;

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2800);
  };

  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudProfile(null);
        setCloudBudgets([]);
        setCloudTransactions([]);
        setCloudHoldings([]);
        setCloudGoals([]);
      }
    });
    return unsubscribe;
  }, []);

  // Load/bootstrap private profile + attach scoped listeners once authenticated
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !user) return;
    let active = true;
    setDataLoading(true);

    const profileRef = doc(db, 'users', uid, 'private', 'profile');
    const ensureProfile = async () => {
      try {
        const snap = await getDoc(profileRef);
        if (!active) return;
        if (!snap.exists()) {
          const fallbackName = sanitizeText(user.displayName || user.email?.split('@')[0] || 'Member', FIELD_LIMITS.DISPLAY_NAME_MAX);
          const safeEmail = sanitizeText(user.email || 'user@example.com', FIELD_LIMITS.EMAIL_MAX);
          const initialProfile: UserProfile = {
            ownerId: uid,
            displayName: fallbackName || 'Member',
            email: safeEmail,
            currency: 'USD',
            monthlyIncome: 6500,
            emergencyTargetMonths: 6,
            cashReserve: 15000,
            riskProfile: 'balanced',
            needsPct: 50,
            wantsPct: 25,
            investPct: 20,
            bufferPct: 5,
            seededStarter: false,
          };
          await setDoc(profileRef, {
            ...initialProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (active) setCloudProfile(initialProfile);
        } else {
          const d = snap.data();
          setCloudProfile({
            ownerId: uid,
            displayName: String(d.displayName ?? 'Member'),
            email: String(d.email ?? user.email ?? ''),
            currency: d.currency ?? 'USD',
            monthlyIncome: Number(d.monthlyIncome ?? 0),
            emergencyTargetMonths: Number(d.emergencyTargetMonths ?? 6),
            cashReserve: Number(d.cashReserve ?? 0),
            riskProfile: d.riskProfile ?? 'balanced',
            needsPct: Number(d.needsPct ?? 50),
            wantsPct: Number(d.wantsPct ?? 25),
            investPct: Number(d.investPct ?? 20),
            bufferPct: Number(d.bufferPct ?? 5),
            seededStarter: Boolean(d.seededStarter),
          });
        }
      } catch (err) {
        if (isQuotaError(err)) {
          notify('Daily database quota reached. Quotas reset at midnight Pacific.');
        } else {
          handleFirestoreError(err, OperationType.GET, `users/${uid}/private/profile`);
        }
      } finally {
        if (active) setDataLoading(false);
      }
    };
    ensureProfile();

    const unsubBudgets = onSnapshot(
      query(collection(db, 'users', uid, 'budgets'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        setCloudBudgets(
          snap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              ownerId: String(x.ownerId),
              name: String(x.name),
              group: x.group,
              monthlyLimit: Number(x.monthlyLimit),
            } as BudgetCategory;
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/budgets`),
    );

    const unsubTransactions = onSnapshot(
      query(collection(db, 'users', uid, 'transactions'), where('ownerId', '==', uid), limit(250)),
      (snap) => {
        setCloudTransactions(
          snap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              ownerId: String(x.ownerId),
              date: String(x.date),
              merchant: String(x.merchant),
              category: String(x.category),
              type: x.type,
              amount: Number(x.amount),
              recurring: Boolean(x.recurring),
              note: String(x.note ?? ''),
            } as Transaction;
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`),
    );

    const unsubHoldings = onSnapshot(
      query(collection(db, 'users', uid, 'holdings'), where('ownerId', '==', uid), limit(60)),
      (snap) => {
        setCloudHoldings(
          snap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              ownerId: String(x.ownerId),
              symbol: String(x.symbol),
              name: String(x.name),
              assetClass: x.assetClass,
              shares: Number(x.shares),
              avgCost: Number(x.avgCost),
              currentPrice: Number(x.currentPrice),
              targetPct: Number(x.targetPct),
              dividendYieldPct: Number(x.dividendYieldPct),
              expenseRatioPct: Number(x.expenseRatioPct),
            } as Holding;
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/holdings`),
    );

    const unsubGoals = onSnapshot(
      query(collection(db, 'users', uid, 'goals'), where('ownerId', '==', uid), limit(30)),
      (snap) => {
        setCloudGoals(
          snap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              ownerId: String(x.ownerId),
              name: String(x.name),
              targetAmount: Number(x.targetAmount),
              currentAmount: Number(x.currentAmount),
              targetDate: String(x.targetDate),
              monthlyContribution: Number(x.monthlyContribution),
            } as SavingsGoal;
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/goals`),
    );

    return () => {
      active = false;
      unsubBudgets();
      unsubTransactions();
      unsubHoldings();
      unsubGoals();
    };
  }, [authReady, uid, user]);

  // Resolved active dataset
  const profile: UserProfile = isSandbox
    ? sandboxState.profile
    : cloudProfile ?? {
        ownerId: uid ?? 'pending',
        displayName: user?.displayName || 'Member',
        email: user?.email || '',
        currency: 'USD',
        monthlyIncome: 0,
        emergencyTargetMonths: 6,
        cashReserve: 0,
        riskProfile: 'balanced',
        needsPct: 50,
        wantsPct: 25,
        investPct: 20,
        bufferPct: 5,
        seededStarter: false,
      };

  const budgets = isSandbox ? sandboxState.budgets : cloudBudgets;
  const transactions = isSandbox ? sandboxState.transactions : cloudTransactions;
  const holdings = isSandbox ? sandboxState.holdings : cloudHoldings;
  const goals = isSandbox ? sandboxState.goals : cloudGoals;

  const paces = useMemo(
    () => computeCategoryPace(budgets, transactions, selectedMonth),
    [budgets, transactions, selectedMonth],
  );

  const insights = useMemo(
    () =>
      generatePersonalizedAdvice({
        profile,
        budgets,
        transactions,
        holdings,
        monthKey: selectedMonth,
      }),
    [profile, budgets, transactions, holdings, selectedMonth],
  );

  const budgetNames = useMemo(() => budgets.map((b) => b.name), [budgets]);

  // Auth handlers
  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was canceled or blocked.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    notify('Signed out. Viewing local preview mode.');
  };

  // Explicit user-triggered starter seed (<= 10 docs via writeBatch)
  const handleLoadStarter = async () => {
    if (!uid || cloudProfile?.seededStarter) return;
    try {
      const starter = createStarterFirestoreSeed(uid);
      const batch = writeBatch(db);
      starter.budgets.forEach((b) => {
        const ref = doc(db, 'users', uid, 'budgets', makeSafeId('b'));
        batch.set(ref, { ...b, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });
      starter.transactions.forEach((t) => {
        const ref = doc(db, 'users', uid, 'transactions', makeSafeId('t'));
        batch.set(ref, { ...t, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });
      starter.holdings.forEach((h) => {
        const ref = doc(db, 'users', uid, 'holdings', makeSafeId('h'));
        batch.set(ref, { ...h, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });
      await batch.commit();
      await updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
        seededStarter: true,
        updatedAt: serverTimestamp(),
      });
      setCloudProfile((prev) => (prev ? { ...prev, seededStarter: true } : prev));
      notify('Starter template loaded.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/starter_seed`);
    }
  };

  // CRUD handlers (mirror seamlessly between local Sandbox and Cloud Firestore)
  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    if (isSandbox) {
      setSandboxState((prev) => ({ ...prev, profile: { ...prev.profile, ...updates } }));
      notify('Preferences updated in preview.');
      return;
    }
    if (!uid) return;
    const allowed: Partial<UserProfile> = {};
    if (updates.displayName !== undefined) allowed.displayName = sanitizeText(updates.displayName, FIELD_LIMITS.DISPLAY_NAME_MAX);
    if (updates.currency !== undefined) allowed.currency = updates.currency;
    if (updates.monthlyIncome !== undefined) allowed.monthlyIncome = updates.monthlyIncome;
    if (updates.emergencyTargetMonths !== undefined) allowed.emergencyTargetMonths = updates.emergencyTargetMonths;
    if (updates.cashReserve !== undefined) allowed.cashReserve = updates.cashReserve;
    if (updates.riskProfile !== undefined) allowed.riskProfile = updates.riskProfile;
    if (updates.needsPct !== undefined) allowed.needsPct = updates.needsPct;
    if (updates.wantsPct !== undefined) allowed.wantsPct = updates.wantsPct;
    if (updates.investPct !== undefined) allowed.investPct = updates.investPct;
    if (updates.bufferPct !== undefined) allowed.bufferPct = updates.bufferPct;

    try {
      await updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
        ...allowed,
        updatedAt: serverTimestamp(),
      });
      setCloudProfile((prev) => (prev ? { ...prev, ...allowed } : prev));
      notify('Preferences saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/private/profile`);
    }
  };

  const handleSaveTransaction = async (data: Omit<Transaction, 'id' | 'ownerId'>, existingId?: string) => {
    if (isSandbox) {
      setSandboxState((prev) => {
        if (existingId) {
          return {
            ...prev,
            transactions: prev.transactions.map((t) => (t.id === existingId ? { ...t, ...data } : t)),
          };
        }
        return {
          ...prev,
          transactions: [{ id: makeSafeId('t'), ownerId: 'sandbox', ...data }, ...prev.transactions],
        };
      });
      notify(existingId ? 'Transaction updated.' : 'Transaction added.');
      return;
    }
    if (!uid) return;
    const id = existingId || makeSafeId('t');
    const path = `users/${uid}/transactions/${id}`;
    try {
      if (existingId) {
        await updateDoc(doc(db, path), { ...data, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, path), {
          ownerId: uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      notify(existingId ? 'Transaction updated.' : 'Transaction saved.');
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleToggleRecurring = async (tx: Transaction) => {
    if (isSandbox) {
      setSandboxState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === tx.id ? { ...t, recurring: !t.recurring } : t)),
      }));
      return;
    }
    if (!uid) return;
    const path = `users/${uid}/transactions/${tx.id}`;
    try {
      await updateDoc(doc(db, path), { recurring: !tx.recurring, updatedAt: serverTimestamp() });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteTx = async (txId: string) => {
    if (isSandbox) {
      setSandboxState((prev) => ({ ...prev, transactions: prev.transactions.filter((t) => t.id !== txId) }));
      notify('Transaction removed.');
      return;
    }
    if (!uid) return;
    const path = `users/${uid}/transactions/${txId}`;
    try {
      await deleteDoc(doc(db, path));
      notify('Transaction deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSaveBudget = async (data: Omit<BudgetCategory, 'id' | 'ownerId'>, existingId?: string) => {
    if (isSandbox) {
      setSandboxState((prev) => {
        if (existingId) {
          return {
            ...prev,
            budgets: prev.budgets.map((b) => (b.id === existingId ? { ...b, ...data } : b)),
          };
        }
        return {
          ...prev,
          budgets: [...prev.budgets, { id: makeSafeId('b'), ownerId: 'sandbox', ...data }],
        };
      });
      notify(existingId ? 'Budget updated.' : 'Envelope created.');
      return;
    }
    if (!uid) return;
    const id = existingId || makeSafeId('b');
    const path = `users/${uid}/budgets/${id}`;
    try {
      if (existingId) {
        await updateDoc(doc(db, path), { ...data, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, path), {
          ownerId: uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      notify(existingId ? 'Budget updated.' : 'Envelope created.');
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleQuickBudgetLimit = async (budget: BudgetCategory, newLimit: number) => {
    if (isSandbox) {
      setSandboxState((prev) => ({
        ...prev,
        budgets: prev.budgets.map((b) => (b.id === budget.id ? { ...b, monthlyLimit: newLimit } : b)),
      }));
      notify(`${budget.name} limit updated.`);
      return;
    }
    if (!uid) return;
    const path = `users/${uid}/budgets/${budget.id}`;
    try {
      await updateDoc(doc(db, path), { monthlyLimit: newLimit, updatedAt: serverTimestamp() });
      notify(`${budget.name} limit updated.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteBudget = async (budgetId: string) => {
    if (isSandbox) {
      setSandboxState((prev) => ({ ...prev, budgets: prev.budgets.filter((b) => b.id !== budgetId) }));
      notify('Envelope removed.');
      return;
    }
    if (!uid) return;
    const path = `users/${uid}/budgets/${budgetId}`;
    try {
      await deleteDoc(doc(db, path));
      notify('Envelope deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleApplyBudgetSuggestion = async (categoryName: string, suggestedLimit: number) => {
    const match = budgets.find((b) => b.name.toLowerCase() === categoryName.toLowerCase());
    if (match) {
      await handleQuickBudgetLimit(match, suggestedLimit);
    } else {
      setActiveView('budget');
    }
  };

  const handleSaveHolding = async (data: Omit<Holding, 'id' | 'ownerId'>, existingId?: string) => {
    if (isSandbox) {
      setSandboxState((prev) => {
        if (existingId) {
          return {
            ...prev,
            holdings: prev.holdings.map((h) => (h.id === existingId ? { ...h, ...data } : h)),
          };
        }
        return {
          ...prev,
          holdings: [...prev.holdings, { id: makeSafeId('h'), ownerId: 'sandbox', ...data }],
        };
      });
      notify(existingId ? 'Holding updated.' : 'Holding added.');
      return;
    }
    if (!uid) return;
    const id = existingId || makeSafeId('h');
    const path = `users/${uid}/holdings/${id}`;
    try {
      if (existingId) {
        await updateDoc(doc(db, path), { ...data, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, path), {
          ownerId: uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      notify(existingId ? 'Holding updated.' : 'Holding saved.');
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleQuickPriceUpdate = async (h: Holding, newPrice: number) => {
    if (isSandbox) {
      setSandboxState((prev) => ({
        ...prev,
        holdings: prev.holdings.map((item) => (item.id === h.id ? { ...item, currentPrice: newPrice } : item)),
      }));
      notify(`${h.symbol} price updated.`);
      return;
    }
    if (!uid) return;
    const path = `users/${uid}/holdings/${h.id}`;
    try {
      await updateDoc(doc(db, path), { currentPrice: newPrice, updatedAt: serverTimestamp() });
      notify(`${h.symbol} price updated.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDeleteHolding = async (id: string) => {
    if (isSandbox) {
      setSandboxState((prev) => ({ ...prev, holdings: prev.holdings.filter((h) => h.id !== id) }));
      notify('Holding removed.');
      return;
    }
    if (!uid) return;
    const path = `users/${uid}/holdings/${id}`;
    try {
      await deleteDoc(doc(db, path));
      notify('Holding deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSaveGoal = async (data: Omit<SavingsGoal, 'id' | 'ownerId'>, existingId?: string) => {
    if (isSandbox) {
      setSandboxState((prev) => {
        if (existingId) {
          return { ...prev, goals: prev.goals.map((g) => (g.id === existingId ? { ...g, ...data } : g)) };
        }
        return { ...prev, goals: [...prev.goals, { id: makeSafeId('g'), ownerId: 'sandbox', ...data }] };
      });
      notify(existingId ? 'Goal updated.' : 'Goal added.');
      return;
    }
    if (!uid) return;
    const id = existingId || makeSafeId('g');
    const path = `users/${uid}/goals/${id}`;
    try {
      if (existingId) {
        await updateDoc(doc(db, path), { ...data, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, path), {
          ownerId: uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      notify('Goal saved.');
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    if (isSandbox) {
      setSandboxState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== goalId) }));
      return;
    }
    if (!uid) return;
    const path = `users/${uid}/goals/${goalId}`;
    try {
      await deleteDoc(doc(db, path));
      notify('Goal removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const meta = VIEW_TITLES[activeView];

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-[240px] shrink-0 bg-white border-r border-[#E4E7EC] sticky top-0 h-screen">
        <div className="px-6 h-16 flex items-center border-b border-[#E4E7EC]">
          <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            Meridian
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveView(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0D5C54]/8 text-[#0D5C54]'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E7EC] space-y-2">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Settings className="w-4 h-4 shrink-0" />
            Preferences
          </button>

          {user ? (
            <div className="pt-2 border-t border-[#F1F5F9]">
              <p className="px-3 text-xs font-medium text-[#0F172A] truncate">{profile.displayName}</p>
              <p className="px-3 text-[11px] text-[#64748B] truncate mb-2">{user.email}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#B91C1C] rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-[#E4E7EC]">
            <div className="px-5 h-16 flex items-center justify-between border-b border-[#E4E7EC]">
              <span className="font-display text-lg font-bold tracking-tight text-[#0F172A]">Meridian</span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveView(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-[#0D5C54]/10 text-[#0D5C54]' : 'text-[#475569]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E4E7EC] space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] rounded-lg hover:bg-slate-50"
              >
                <Settings className="w-4 h-4" />
                Preferences
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignOut();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#B91C1C] rounded-lg hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignIn();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in with Google
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E4E7EC] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#475569] hover:text-[#0F172A] rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0F172A] truncate">{meta.title}</p>
              <p className="hidden sm:block text-xs text-[#64748B] truncate">{meta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Month Switcher */}
            <div className="hidden sm:flex items-center gap-1 border border-[#E4E7EC] rounded-lg px-1 py-1 bg-[#FAFAFC]">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                className="p-1 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-white"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-xs font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                className="p-1 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-white"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTxModal({ open: true, item: null })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Log entry
            </button>
          </div>
        </header>

        {/* Quiet Single-Line Context Notice when in Sandbox Preview */}
        {isSandbox && authReady && (
          <div className="bg-[#0D5C54]/6 border-b border-[#0D5C54]/12 px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0F172A]">
            <span>
              Preview mode with sample data · Zero AI API keys used; all advice runs locally in your browser.
            </span>
            <button
              type="button"
              onClick={handleSignIn}
              className="font-medium text-[#0D5C54] hover:underline whitespace-nowrap shrink-0"
            >
              Sign in to save your finances
            </button>
          </div>
        )}

        {authError && (
          <div className="bg-red-50 border-b border-red-200 px-4 sm:px-8 py-2 text-xs text-[#B91C1C]">
            {authError}
          </div>
        )}

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {!authReady || dataLoading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-28 bg-white border border-[#E4E7EC] rounded-xl" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 h-72 bg-white border border-[#E4E7EC] rounded-xl" />
                <div className="lg:col-span-5 h-72 bg-white border border-[#E4E7EC] rounded-xl" />
              </div>
            </div>
          ) : (
            <>
              {activeView === 'overview' && (
                <OverviewView
                  profile={profile}
                  budgets={budgets}
                  transactions={transactions}
                  holdings={holdings}
                  paces={paces}
                  insights={insights}
                  selectedMonth={selectedMonth}
                  onNavigate={setActiveView}
                  onOpenAddTx={() => setTxModal({ open: true, item: null })}
                  onLoadStarter={!profile.seededStarter ? handleLoadStarter : undefined}
                  isSignedIn={Boolean(user)}
                  isSandbox={isSandbox}
                />
              )}
              {activeView === 'budget' && (
                <BudgetView
                  profile={profile}
                  paces={paces}
                  selectedMonth={selectedMonth}
                  onAddBudget={() => setBudgetModal({ open: true, item: null })}
                  onEditBudget={(b) => setBudgetModal({ open: true, item: b })}
                  onQuickUpdateLimit={handleQuickBudgetLimit}
                  onDeleteBudget={handleDeleteBudget}
                />
              )}
              {activeView === 'ledger' && (
                <LedgerView
                  profile={profile}
                  transactions={transactions}
                  selectedMonth={selectedMonth}
                  onAddTx={() => setTxModal({ open: true, item: null })}
                  onEditTx={(t) => setTxModal({ open: true, item: t })}
                  onToggleRecurring={handleToggleRecurring}
                  onDeleteTx={handleDeleteTx}
                />
              )}
              {activeView === 'investments' && (
                <InvestmentsView
                  profile={profile}
                  holdings={holdings}
                  onAddHolding={() => setHoldingModal({ open: true, item: null })}
                  onEditHolding={(h) => setHoldingModal({ open: true, item: h })}
                  onQuickPriceUpdate={handleQuickPriceUpdate}
                  onDeleteHolding={handleDeleteHolding}
                />
              )}
              {activeView === 'advisor' && (
                <AdvisorView
                  profile={profile}
                  budgets={budgets}
                  transactions={transactions}
                  holdings={holdings}
                  goals={goals}
                  insights={insights}
                  selectedMonth={selectedMonth}
                  onNavigate={setActiveView}
                  onApplyBudgetSuggestion={handleApplyBudgetSuggestion}
                  onSaveProfileSplit={handleSaveProfile}
                  onAddGoal={() => setGoalModal({ open: true, item: null })}
                  onDeleteGoal={handleDeleteGoal}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-white bg-[#0F172A] rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* Modals */}
      {txModal.open && (
        <TransactionModal
          initial={txModal.item}
          categories={budgetNames}
          onClose={() => setTxModal({ open: false, item: null })}
          onSave={handleSaveTransaction}
        />
      )}
      {budgetModal.open && (
        <BudgetModal
          initial={budgetModal.item}
          onClose={() => setBudgetModal({ open: false, item: null })}
          onSave={handleSaveBudget}
        />
      )}
      {holdingModal.open && (
        <HoldingModal
          initial={holdingModal.item}
          onClose={() => setHoldingModal({ open: false, item: null })}
          onSave={handleSaveHolding}
        />
      )}
      {goalModal.open && (
        <GoalModal
          initial={goalModal.item}
          onClose={() => setGoalModal({ open: false, item: null })}
          onSave={handleSaveGoal}
        />
      )}
      {settingsOpen && (
        <ProfileSettingsModal
          profile={profile}
          onClose={() => setSettingsOpen(false)}
          onSave={handleSaveProfile}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

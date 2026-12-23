import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { BudgetCategory, CategoryPace, UserProfile } from '../types/finance';
import { getMonthElapsedInfo } from '../lib/advisoryEngine';
import { formatMoney, formatPct } from '../lib/format';

interface BudgetViewProps {
  profile: UserProfile;
  paces: CategoryPace[];
  selectedMonth: string;
  onAddBudget: () => void;
  onEditBudget: (budget: BudgetCategory) => void;
  onQuickUpdateLimit: (budget: BudgetCategory, newLimit: number) => Promise<void> | void;
  onDeleteBudget: (budgetId: string) => Promise<void> | void;
}

export function BudgetView(props: BudgetViewProps) {
  const {
    profile,
    paces,
    selectedMonth,
    onAddBudget,
    onEditBudget,
    onQuickUpdateLimit,
    onDeleteBudget,
  } = props;

  const currency = profile.currency;
  const { dayElapsed, daysInMonth, expectedPct } = getMonthElapsedInfo(selectedMonth);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineVal, setInlineVal] = useState('');

  const totalBudget = paces.reduce((s, p) => s + p.budget.monthlyLimit, 0);
  const totalSpent = paces.reduce((s, p) => s + p.spent, 0);
  const unallocated = profile.monthlyIncome - totalBudget;

  const groups: { key: 'needs' | 'wants' | 'savings'; title: string; targetPct: number }[] = [
    { key: 'needs', title: 'Essential needs', targetPct: profile.needsPct },
    { key: 'wants', title: 'Discretionary wants', targetPct: profile.wantsPct },
    { key: 'savings', title: 'Savings & buffer', targetPct: profile.bufferPct },
  ];

  const startInline = (b: BudgetCategory) => {
    setInlineEditId(b.id);
    setInlineVal(String(b.monthlyLimit));
  };

  const commitInline = async (b: BudgetCategory) => {
    const parsed = Number(inlineVal);
    if (Number.isFinite(parsed) && parsed >= 0) {
      await onQuickUpdateLimit(b, Math.round(parsed * 100) / 100);
    }
    setInlineEditId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#E4E7EC] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EC]">
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B] mb-1">Total monthly budget</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {formatMoney(totalBudget, currency, { decimals: 0 })}
          </p>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            of {formatMoney(profile.monthlyIncome, currency, { decimals: 0 })} expected income
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B] mb-1">Spent this month</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {formatMoney(totalSpent, currency, { decimals: 0 })}
          </p>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            Day {dayElapsed} of {daysInMonth} ({formatPct(expectedPct, { decimals: 0 })} elapsed)
          </p>
        </div>
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#64748B] mb-1">Available to assign</p>
            <p className={`text-xl font-semibold font-mono tabular-nums ${unallocated >= 0 ? 'text-[#0D5C54]' : 'text-[#B91C1C]'}`}>
              {formatMoney(unallocated, currency, { decimals: 0 })}
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              {unallocated >= 0 ? 'Unallocated buffer' : 'Exceeds income plan'}
            </p>
          </div>
          <button
            type="button"
            onClick={onAddBudget}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New envelope
          </button>
        </div>
      </div>

      {/* Grouped Envelopes */}
      {paces.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-[#0F172A] mb-1">No budget envelopes yet</p>
          <p className="text-xs text-[#64748B] mb-4">Create envelopes to track monthly burn rate against elapsed calendar days.</p>
          <button
            type="button"
            onClick={onAddBudget}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E]"
          >
            Add first envelope
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((grp) => {
            const items = paces.filter((p) => p.budget.group === grp.key);
            if (items.length === 0 && grp.key === 'savings') return null;
            const grpLimit = items.reduce((s, p) => s + p.budget.monthlyLimit, 0);
            const grpSpent = items.reduce((s, p) => s + p.spent, 0);
            const targetDollars = (profile.monthlyIncome * grp.targetPct) / 100;

            return (
              <div key={grp.key} className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFC]">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#0F172A]">{grp.title}</h3>
                    <span className="text-xs text-[#64748B]">
                      · Target {grp.targetPct}% ({formatMoney(targetDollars, currency, { decimals: 0 })})
                    </span>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[#475569]">
                    {formatMoney(grpSpent, currency, { decimals: 0 })} spent / {formatMoney(grpLimit, currency, { decimals: 0 })} budgeted
                  </p>
                </div>

                {items.length === 0 ? (
                  <p className="px-6 py-5 text-xs text-[#64748B]">No envelopes assigned to {grp.title.toLowerCase()}.</p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9]">
                    {items.map((item) => {
                      const fillPct = Math.min(100, item.pctSpent);
                      const barColor =
                        item.status === 'over'
                          ? 'bg-[#B91C1C]'
                          : item.status === 'watch'
                            ? 'bg-[#D97706]'
                            : 'bg-[#0D5C54]';
                      const statusLabel =
                        item.status === 'over' ? 'Over limit' : item.status === 'watch' ? 'Ahead of pace' : 'On track';
                      const statusTone =
                        item.status === 'over'
                          ? 'text-[#B91C1C]'
                          : item.status === 'watch'
                            ? 'text-[#B45309]'
                            : 'text-[#15803D]';

                      return (
                        <div key={item.budget.id} className="px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center hover:bg-[#FAFAFC] transition-colors">
                          <div className="lg:col-span-3">
                            <p className="text-sm font-medium text-[#0F172A]">{item.budget.name}</p>
                            <p className={`text-xs ${statusTone} mt-0.5 tabular-nums`}>
                              {statusLabel} · Est. end {formatMoney(item.projectedMonthEnd, currency, { decimals: 0 })}
                            </p>
                          </div>

                          <div className="lg:col-span-4">
                            <div className="relative h-2 bg-[#E2E8F0] rounded-full">
                              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${fillPct}%` }} />
                              <div
                                className="absolute top-[-4px] bottom-[-4px] w-[2px] bg-[#0F172A] rounded-full"
                                style={{ left: `${Math.min(100, expectedPct)}%` }}
                                title={`Day pace: ${expectedPct.toFixed(0)}%`}
                              />
                            </div>
                          </div>

                          <div className="lg:col-span-3 flex items-center lg:justify-end gap-2 text-xs font-mono tabular-nums">
                            <span className="font-semibold text-[#0F172A]">{formatMoney(item.spent, currency, { decimals: 0 })}</span>
                            <span className="text-[#94A3B8]">/</span>
                            {inlineEditId === item.budget.id ? (
                              <input
                                type="number"
                                autoFocus
                                min="0"
                                value={inlineVal}
                                onChange={(e) => setInlineVal(e.target.value)}
                                onBlur={() => commitInline(item.budget)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitInline(item.budget);
                                  if (e.key === 'Escape') setInlineEditId(null);
                                }}
                                className="w-20 px-2 py-1 text-xs border border-[#0D5C54] rounded bg-white text-[#0F172A]"
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => startInline(item.budget)}
                                className="text-[#334155] hover:text-[#0D5C54] underline decoration-dotted underline-offset-4"
                                title="Click to edit limit inline"
                              >
                                {formatMoney(item.budget.monthlyLimit, currency, { decimals: 0 })}
                              </button>
                            )}
                          </div>

                          <div className="lg:col-span-2 flex items-center lg:justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onEditBudget(item.budget)}
                              aria-label={`Edit ${item.budget.name}`}
                              className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-slate-100"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteBudget(item.budget.id)}
                              aria-label={`Delete ${item.budget.name}`}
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
            );
          })}
        </div>
      )}
    </div>
  );
}

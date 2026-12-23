import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Repeat, Search, Trash2 } from 'lucide-react';
import { Transaction, UserProfile } from '../types/finance';
import { detectRecurringSubscriptions } from '../lib/advisoryEngine';
import { downloadCsv, formatMoney, formatShortDate } from '../lib/format';

type LedgerFilter = 'all' | 'expense' | 'income' | 'investment' | 'recurring';

interface LedgerViewProps {
  profile: UserProfile;
  transactions: Transaction[];
  selectedMonth: string;
  onAddTx: () => void;
  onEditTx: (tx: Transaction) => void;
  onToggleRecurring: (tx: Transaction) => Promise<void> | void;
  onDeleteTx: (txId: string) => Promise<void> | void;
}

export function LedgerView(props: LedgerViewProps) {
  const { profile, transactions, selectedMonth, onAddTx, onEditTx, onToggleRecurring, onDeleteTx } = props;
  const currency = profile.currency;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [scope, setScope] = useState<'month' | 'all'>('month');

  const recurringAudit = useMemo(() => detectRecurringSubscriptions(transactions), [transactions]);
  const annualRecurringTotal = recurringAudit.reduce((s, r) => s + r.annualAmount, 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((t) => (scope === 'month' ? t.date.startsWith(selectedMonth) : true))
      .filter((t) => {
        if (filter === 'all') return true;
        if (filter === 'recurring') return t.recurring;
        return t.type === filter;
      })
      .filter((t) => {
        if (!q) return true;
        return (
          t.merchant.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.note.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, scope, selectedMonth, filter, search]);

  const totalFilteredIn = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalFilteredOut = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const handleExportCsv = () => {
    downloadCsv(`meridian-ledger-${scope === 'month' ? selectedMonth : 'all'}.csv`, [
      ['Date', 'Merchant', 'Category', 'Type', 'Amount', 'Recurring', 'Note'],
      ...filtered.map((t) => [t.date, t.merchant, t.category, t.type, t.amount.toFixed(2), t.recurring, t.note]),
    ]);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant, category, or note..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:bg-white focus:border-[#0D5C54]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg overflow-x-auto">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'expense', label: 'Expenses' },
                { key: 'income', label: 'Income' },
                { key: 'investment', label: 'Investments' },
                { key: 'recurring', label: 'Recurring' },
              ] as { key: LedgerFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.key ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
            <button
              type="button"
              onClick={() => setScope('month')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                scope === 'month' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
              }`}
            >
              This month
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                scope === 'all' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
              }`}
            >
              All history
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onAddTx}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log entry
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-3 border-b border-[#E4E7EC] bg-[#FAFAFC] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] tabular-nums">
          <span>{filtered.length} entries shown</span>
          <div className="flex items-center gap-4 font-mono">
            <span>In: <strong className="text-[#15803D]">{formatMoney(totalFilteredIn, currency)}</strong></span>
            <span>Out: <strong className="text-[#0F172A]">{formatMoney(totalFilteredOut, currency)}</strong></span>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#0F172A] mb-1">No matching transactions</p>
            <p className="text-xs text-[#64748B] mb-4">Adjust your filter or add a new entry for this month.</p>
            <button
              type="button"
              onClick={onAddTx}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E]"
            >
              Add transaction
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E7EC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4">Merchant</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 whitespace-nowrap">Type</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Amount</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-sm">
                {filtered.map((tx) => {
                  const amountColor =
                    tx.type === 'income'
                      ? 'text-[#15803D]'
                      : tx.type === 'investment'
                        ? 'text-[#0D5C54]'
                        : 'text-[#0F172A]';
                  const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '→ ';
                  return (
                    <tr key={tx.id} className="hover:bg-[#FAFAFC] transition-colors h-[44px]">
                      <td className="py-2.5 px-6 font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatShortDate(tx.date)}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#0F172A]">{tx.merchant}</span>
                          {tx.recurring && (
                            <span className="text-[11px] text-[#64748B]" title="Recurring">
                              · Recurring
                            </span>
                          )}
                        </div>
                        {tx.note && <p className="text-xs text-[#64748B] truncate max-w-xs">{tx.note}</p>}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#475569] whitespace-nowrap">{tx.category}</td>
                      <td className="py-2.5 px-4 text-xs text-[#64748B] capitalize whitespace-nowrap">{tx.type}</td>
                      <td className={`py-2.5 px-4 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${amountColor}`}>
                        {sign}{formatMoney(tx.amount, currency)}
                      </td>
                      <td className="py-2.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleRecurring(tx)}
                            title={tx.recurring ? 'Unmark recurring' : 'Mark recurring'}
                            aria-label="Toggle recurring"
                            className={`p-1.5 rounded hover:bg-slate-100 ${tx.recurring ? 'text-[#0D5C54]' : 'text-[#94A3B8]'}`}
                          >
                            <Repeat className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTx(tx)}
                            aria-label={`Edit ${tx.merchant}`}
                            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-slate-100"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTx(tx.id)}
                            aria-label={`Delete ${tx.merchant}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] rounded hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recurring Subscription Audit */}
      {recurringAudit.length > 0 && (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Recurring commitment audit</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Auto-detected from recurring flags and repeated merchant charges (excluding rent/housing)
              </p>
            </div>
            <p className="text-sm font-mono font-semibold tabular-nums text-[#0F172A]">
              {formatMoney(annualRecurringTotal, currency, { decimals: 0 })} / year
            </p>
          </div>
          <div className="divide-y divide-[#F1F5F9]">
            {recurringAudit.map((item) => (
              <div key={`${item.merchant}-${item.monthlyAmount}`} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <span className="font-medium text-[#0F172A]">{item.merchant}</span>
                  <span className="text-xs text-[#64748B] ml-2">· {item.category}</span>
                </div>
                <div className="font-mono tabular-nums text-xs text-right whitespace-nowrap">
                  <span className="text-[#0F172A] font-medium">{formatMoney(item.monthlyAmount, currency)}/mo</span>
                  <span className="text-[#94A3B8] ml-3">{formatMoney(item.annualAmount, currency, { decimals: 0 })}/yr</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

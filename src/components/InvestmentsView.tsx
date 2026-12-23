import React, { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AssetClass, Holding, UserProfile } from '../types/finance';
import { computePortfolioSummary, computeRebalancePlan } from '../lib/advisoryEngine';
import { formatMoney, formatPct } from '../lib/format';

const CLASS_META: Record<AssetClass, { label: string; color: string }> = {
  equities: { label: 'US Equities', color: '#0D5C54' },
  international: { label: 'International', color: '#3B82F6' },
  bonds: { label: 'Bonds', color: '#64748B' },
  real_estate: { label: 'Real Estate', color: '#D97706' },
  cash: { label: 'Cash / T-Bills', color: '#94A3B8' },
  crypto: { label: 'Digital Assets', color: '#0F172A' },
};

interface InvestmentsViewProps {
  profile: UserProfile;
  holdings: Holding[];
  onAddHolding: () => void;
  onEditHolding: (h: Holding) => void;
  onQuickPriceUpdate: (h: Holding, newPrice: number) => Promise<void> | void;
  onDeleteHolding: (id: string) => Promise<void> | void;
}

export function InvestmentsView(props: InvestmentsViewProps) {
  const { profile, holdings, onAddHolding, onEditHolding, onQuickPriceUpdate, onDeleteHolding } = props;
  const currency = profile.currency;
  const [rebalanceMode, setRebalanceMode] = useState<'cash' | 'full'>('cash');
  const [depositAmount, setDepositAmount] = useState('1500');
  const [priceEditId, setPriceEditId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState('');

  const summary = useMemo(() => computePortfolioSummary(holdings), [holdings]);
  const numericDeposit = Math.max(0, Number(depositAmount) || 0);
  const rebalanceRows = useMemo(
    () => computeRebalancePlan(holdings, numericDeposit),
    [holdings, numericDeposit],
  );

  const classBreakdown = useMemo(() => {
    const map = new Map<AssetClass, number>();
    holdings.forEach((h) => {
      const val = h.shares * h.currentPrice;
      map.set(h.assetClass, (map.get(h.assetClass) ?? 0) + val);
    });
    return Array.from(map.entries())
      .map(([assetClass, value]) => ({
        assetClass,
        name: CLASS_META[assetClass].label,
        color: CLASS_META[assetClass].color,
        value,
        pct: summary.totalValue > 0 ? (value / summary.totalValue) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [holdings, summary.totalValue]);

  const annualFeeDollars = (summary.totalValue * summary.weightedExpenseRatioPct) / 100;

  return (
    <div className="space-y-6">
      {/* Portfolio KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-[#E4E7EC] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EC]">
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B] mb-1.5">Portfolio value</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {formatMoney(summary.totalValue, currency, { decimals: 0 })}
          </p>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            Cost basis {formatMoney(summary.totalCost, currency, { decimals: 0 })}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B] mb-1.5">Unrealized return</p>
          <p className={`text-2xl font-semibold font-mono tabular-nums ${summary.totalGain >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
            {formatMoney(summary.totalGain, currency, { decimals: 0, signed: true })}
          </p>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            {formatPct(summary.totalGainPct, { signed: true })} cumulative
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B] mb-1.5">Est. annual dividends</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {formatMoney(summary.annualDividends, currency, { decimals: 0 })}
          </p>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            {formatPct(summary.weightedYieldPct)} weighted yield
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#64748B] mb-1.5">Weighted fund fee</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {summary.weightedExpenseRatioPct.toFixed(2)}%
          </p>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            ~{formatMoney(annualFeeDollars, currency, { decimals: 0 })} / year drag
          </p>
        </div>
      </div>

      {holdings.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-[#0F172A] mb-1">No holdings tracked yet</p>
          <p className="text-xs text-[#64748B] mb-4">Add ETFs, stocks, bonds, or T-bills to unlock tax-smart rebalancing and fee analysis.</p>
          <button
            type="button"
            onClick={onAddHolding}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E]"
          >
            Add first holding
          </button>
        </div>
      ) : (
        <>
          {/* Allocation Chart + Tax-Smart Rebalance Engine */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col">
              <h2 className="text-base font-semibold text-[#0F172A]">Asset allocation</h2>
              <p className="text-xs text-[#64748B] mt-0.5 mb-4">Current market value split by asset class</p>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={classBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={92}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {classBreakdown.map((entry) => (
                        <Cell key={entry.assetClass} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E4E7EC',
                        fontSize: '12px',
                        fontFamily: 'JetBrains Mono',
                      }}
                      formatter={(val) => formatMoney(Number(val), currency, { decimals: 0 })}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 divide-y divide-[#F1F5F9]">
                {classBreakdown.map((entry) => (
                  <div key={entry.assetClass} className="py-2 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[#334155]">
                      <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: entry.color }} />
                      {entry.name}
                    </span>
                    <span className="font-mono tabular-nums text-[#0F172A]">
                      {formatPct(entry.pct)} · {formatMoney(entry.value, currency, { decimals: 0 })}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A]">Rebalancing calculator</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Use Cash-Only mode to steer new deposits to underweight assets without triggering taxable sales
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setRebalanceMode('cash')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      rebalanceMode === 'cash' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
                    }`}
                  >
                    Cash-only buy
                  </button>
                  <button
                    type="button"
                    onClick={() => setRebalanceMode('full')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      rebalanceMode === 'full' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
                    }`}
                  >
                    Full rebalance
                  </button>
                </div>
              </div>

              {rebalanceMode === 'cash' && (
                <div className="mb-4 flex flex-wrap items-center gap-3 pb-4 border-b border-[#E4E7EC]">
                  <label className="text-xs font-medium text-[#475569]">New deposit to invest</label>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    className="w-36 px-3 py-1.5 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0D5C54]"
                  />
                  {Math.abs(summary.targetTotalPct - 100) > 0.5 && (
                    <span className="text-xs text-[#B45309]">
                      Note: target weights sum to {summary.targetTotalPct.toFixed(0)}% (normalized automatically)
                    </span>
                  )}
                </div>
              )}

              <div className="divide-y divide-[#F1F5F9] flex-1">
                {rebalanceRows.map((row) => {
                  const actionAmt = rebalanceMode === 'cash' ? row.cashOnlyBuy : row.fullRebalanceDelta;
                  const driftTone =
                    Math.abs(row.driftPct) < 1.5
                      ? 'text-[#15803D]'
                      : row.driftPct > 0
                        ? 'text-[#B45309]'
                        : 'text-[#0D5C54]';
                  return (
                    <div key={row.holding.id} className="py-3 grid grid-cols-12 gap-2 items-center text-xs">
                      <div className="col-span-4">
                        <p className="font-mono font-semibold text-[#0F172A]">{row.holding.symbol}</p>
                        <p className="text-[#64748B] truncate">{row.holding.name}</p>
                      </div>
                      <div className="col-span-3 font-mono tabular-nums text-[#334155]">
                        <span>{formatPct(row.currentPct)}</span>
                        <span className="text-[#94A3B8]"> / {formatPct(row.targetPct, { decimals: 0 })}</span>
                      </div>
                      <div className={`col-span-2 font-mono tabular-nums ${driftTone}`}>
                        {formatPct(row.driftPct, { signed: true })}
                      </div>
                      <div className="col-span-3 text-right font-mono tabular-nums font-medium">
                        {rebalanceMode === 'cash' ? (
                          actionAmt > 1 ? (
                            <span className="text-[#0D5C54]">Buy {formatMoney(actionAmt, currency, { decimals: 0 })}</span>
                          ) : (
                            <span className="text-[#94A3B8]">Hold</span>
                          )
                        ) : Math.abs(actionAmt) < 25 ? (
                          <span className="text-[#94A3B8]">Balanced</span>
                        ) : actionAmt > 0 ? (
                          <span className="text-[#0D5C54]">Buy {formatMoney(actionAmt, currency, { decimals: 0 })}</span>
                        ) : (
                          <span className="text-[#B45309]">Sell {formatMoney(Math.abs(actionAmt), currency, { decimals: 0 })}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Holdings Table */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">Positions</h2>
                <p className="text-xs text-[#64748B]">Click any current price to update valuation locally</p>
              </div>
              <button
                type="button"
                onClick={onAddHolding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0D5C54] rounded-lg hover:bg-[#09443E] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add holding
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#FAFAFC] text-xs font-medium text-[#64748B]">
                    <th className="py-3 px-6">Symbol</th>
                    <th className="py-3 px-4 text-right">Shares</th>
                    <th className="py-3 px-4 text-right">Avg Cost</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4 text-right">Value</th>
                    <th className="py-3 px-4 text-right">Gain / Loss</th>
                    <th className="py-3 px-4 text-right">Fee</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-sm">
                  {holdings.map((h) => {
                    const value = h.shares * h.currentPrice;
                    const cost = h.shares * h.avgCost;
                    const gain = value - cost;
                    const gainPct = cost > 0 ? (gain / cost) * 100 : 0;
                    return (
                      <tr key={h.id} className="hover:bg-[#FAFAFC] h-[46px]">
                        <td className="py-2.5 px-6">
                          <p className="font-mono text-xs font-semibold text-[#0F172A]">{h.symbol}</p>
                          <p className="text-xs text-[#64748B] truncate max-w-[200px]">{h.name}</p>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-[#334155]">
                          {h.shares}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-[#64748B]">
                          {formatMoney(h.avgCost, currency)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                          {priceEditId === h.id ? (
                            <input
                              type="number"
                              autoFocus
                              step="0.01"
                              min="0"
                              value={priceDraft}
                              onChange={(e) => setPriceDraft(e.target.value)}
                              onBlur={async () => {
                                const val = Number(priceDraft);
                                if (Number.isFinite(val) && val >= 0) {
                                  await onQuickPriceUpdate(h, val);
                                }
                                setPriceEditId(null);
                              }}
                              onKeyDown={async (e) => {
                                if (e.key === 'Enter') {
                                  const val = Number(priceDraft);
                                  if (Number.isFinite(val) && val >= 0) {
                                    await onQuickPriceUpdate(h, val);
                                  }
                                  setPriceEditId(null);
                                }
                                if (e.key === 'Escape') setPriceEditId(null);
                              }}
                              className="w-24 px-2 py-1 text-right text-xs border border-[#0D5C54] rounded bg-white"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPriceEditId(h.id);
                                setPriceDraft(String(h.currentPrice));
                              }}
                              className="text-[#0F172A] hover:text-[#0D5C54] underline decoration-dotted underline-offset-4"
                              title="Click to update market price"
                            >
                              {formatMoney(h.currentPrice, currency)}
                            </button>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs font-medium tabular-nums text-[#0F172A]">
                          {formatMoney(value, currency, { decimals: 0 })}
                        </td>
                        <td className={`py-2.5 px-4 text-right font-mono text-xs tabular-nums ${gain >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
                          {formatMoney(gain, currency, { decimals: 0, signed: true })} ({formatPct(gainPct, { signed: true })})
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-[#64748B]">
                          {h.expenseRatioPct.toFixed(2)}%
                        </td>
                        <td className="py-2.5 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditHolding(h)}
                              aria-label={`Edit ${h.symbol}`}
                              className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-slate-100"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteHolding(h.id)}
                              aria-label={`Delete ${h.symbol}`}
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
          </div>
        </>
      )}
    </div>
  );
}

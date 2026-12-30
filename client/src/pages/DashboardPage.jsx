import {
  formatCompactINR,
  formatDateDDMMYYYY,
  formatINR,
  formatRupee,
  formatSignedRupee,
  getNiceChartMax,
} from '../utils/format.js';

export default function DashboardPage({ data, loading, error, onViewStatement, onOpenAdd }) {
  if (loading && !data) {
    return (
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-gutter-xl">
        <div className="animate-pulse flex flex-col gap-gutter-lg">
          <div className="h-24 bg-light-surface-container-low rounded-md border border-light-outline-variant" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
            <div className="lg:col-span-5 h-56 bg-light-surface-container-lowest rounded-md border border-light-outline-variant" />
            <div className="lg:col-span-7 h-56 bg-light-surface-container-lowest rounded-md border border-light-outline-variant" />
          </div>
          <div className="h-80 bg-light-surface-container-lowest rounded-md border border-light-outline-variant" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-xl py-gutter-xl">
        <div className="bg-debit-container border border-debit/30 text-on-debit-container rounded-md p-gutter-lg">
          <p className="font-title text-title-md">Unable to load dashboard</p>
          <p className="font-body text-body-md mt-1">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { account, summary, monthlyOverview, recentTransactions } = data;
  const maxMonthVal = Math.max(
    ...monthlyOverview.flatMap((m) => [m.credit, m.debit]),
    100000
  );
  const chartMax = getNiceChartMax(maxMonthVal);
  const maxBarBase = Math.max(summary.totalCredit, summary.totalDebit, 1);
  const creditBarWidth = (summary.totalCredit / maxBarBase) * 100;
  const debitBarWidth = (summary.totalDebit / maxBarBase) * 100;

  return (
    <>
      {/* Editorial Parchment Folio Header with Hero Balance Plaque */}
      <section
        aria-label="Account Summary"
        className="bg-light-surface-container-low border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-lg"
      >
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end lg:justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-primary">
              {account.name} · {account.currency}
            </span>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Financial Overview
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              January 2026 ledger position (23/01/2026 – 27/01/2026), cashflow velocity, and recent entries
            </p>
          </div>

          {/* Asymmetric Hero Balance Plaque */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md lg:px-gutter-lg flex flex-col sm:flex-row sm:items-center gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs sm:pr-gutter-lg sm:border-r border-light-outline-variant">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                Available Balance
              </span>
              <p className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface tabular-nums whitespace-nowrap">
                {formatRupee(summary.availableBalance)}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-gutter-md sm:gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Opening
                </span>
                <span className="font-label text-label-lg text-light-on-surface tabular-nums whitespace-nowrap">
                  {formatRupee(summary.openingBalance)}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Credits ({summary.creditCount})
                </span>
                <span className="font-label text-label-lg text-credit tabular-nums whitespace-nowrap">
                  +₹{formatINR(summary.totalCredit)}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Debits ({summary.debitCount})
                </span>
                <span className="font-label text-label-lg text-debit tabular-nums whitespace-nowrap">
                  −₹{formatINR(summary.totalDebit)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 px-gutter-md lg:px-gutter-xl py-gutter-lg">
        <div className="max-w-7xl mx-auto flex flex-col gap-gutter-lg">
          {/* Financial Charts */}
          <section
            aria-label="Financial Charts"
            className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch"
          >
            {/* Credit vs Debit Comparison */}
            <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <header className="flex items-start justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    Credit vs Debit
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Cashflow comparison · January 2026
                  </p>
                </div>
                <span className="font-label text-label-sm text-light-primary bg-light-surface-variant px-gutter-sm py-gutter-xs rounded-full tabular-nums whitespace-nowrap">
                  {summary.outflowPercent}% outflow
                </span>
              </header>

              {/* Sleek Comparative Bars */}
              <div className="flex flex-col gap-gutter-md py-gutter-xs">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-light-on-surface flex items-center gap-gutter-xs">
                      <span className="w-2 h-2 rounded-full bg-credit inline-block" />
                      <span>Total Credit (+)</span>
                    </span>
                    <span className="font-label text-label-lg text-credit tabular-nums">
                      +₹{formatINR(summary.totalCredit)}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-light-surface-container-low rounded-full overflow-hidden">
                    <div
                      className="h-full bg-credit rounded-full transition-all duration-300"
                      style={{ width: `${creditBarWidth}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-light-on-surface flex items-center gap-gutter-xs">
                      <span className="w-2 h-2 rounded-full bg-debit inline-block" />
                      <span>Total Debit (−)</span>
                    </span>
                    <span className="font-label text-label-lg text-debit tabular-nums">
                      −₹{formatINR(summary.totalDebit)}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-light-surface-container-low rounded-full overflow-hidden">
                    <div
                      className="h-full bg-debit rounded-full transition-all duration-300"
                      style={{ width: `${debitBarWidth}%` }}
                    />
                  </div>
                </div>
              </div>

              <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Net Cashflow ({summary.totalCount} entries)
                </span>
                <span
                  className={`font-label text-label-lg tabular-nums ${
                    summary.netCashflow >= 0 ? 'text-credit' : 'text-debit'
                  }`}
                >
                  {formatSignedRupee(summary.netCashflow)}
                </span>
              </footer>
            </article>

            {/* Monthly Overview (Last 12 Months) */}
            <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    Monthly Overview
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Credits &amp; debits · Last 12 months
                  </p>
                </div>
                <div className="flex items-center gap-gutter-md">
                  <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    <span className="w-2 h-2 rounded-full bg-credit inline-block" /> Credit
                  </span>
                  <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    <span className="w-2 h-2 rounded-full bg-debit inline-block" /> Debit
                  </span>
                </div>
              </header>

              {/* 12-Month Chart Columns with Y-Axis Scale */}
              <div className="w-full overflow-x-auto">
                <div className="min-w-[460px] flex gap-gutter-sm items-end">
                  <div
                    className="flex flex-col justify-between h-36 pb-6 text-right font-label text-label-sm text-light-on-surface-variant tabular-nums shrink-0"
                    aria-hidden="true"
                  >
                    <span>{formatCompactINR(chartMax)}</span>
                    <span>{formatCompactINR(chartMax / 2)}</span>
                    <span>₹0</span>
                  </div>

                  <div className="flex-1 relative">
                    <div
                      className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between pointer-events-none"
                      aria-hidden="true"
                    >
                      <div className="border-t border-dashed border-light-outline-variant/60 w-full" />
                      <div className="border-t border-dashed border-light-outline-variant/60 w-full" />
                      <div className="border-t border-light-outline-variant w-full" />
                    </div>

                    <div className="relative grid grid-cols-12 gap-gutter-xs items-end h-36 pb-6">
                      {monthlyOverview.map((m) => {
                        const creditPct = Math.min(100, (m.credit / chartMax) * 100);
                        const debitPct = Math.min(100, (m.debit / chartMax) * 100);
                        return (
                          <div
                            key={m.monthKey}
                            className={`flex flex-col items-center justify-end h-full group relative ${
                              m.isCurrent ? 'bg-light-surface-container-low/70 rounded-t px-0.5' : ''
                            }`}
                          >
                            {/* Hover tooltip */}
                            <div className="opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity absolute -top-11 left-1/2 -translate-x-1/2 z-10 bg-light-inverse-surface text-light-inverse-on-surface text-[11px] leading-tight rounded px-2 py-1 whitespace-nowrap shadow-md">
                              <div className="font-semibold">{m.label} 2026</div>
                              <div className="text-[#9EE5B3] tabular-nums">
                                +₹{formatINR(m.credit).replace(/\.00$/, '')}
                              </div>
                              <div className="text-[#FFBDA9] tabular-nums">
                                −₹{formatINR(m.debit).replace(/\.00$/, '')}
                              </div>
                            </div>
                            <div className="flex items-end gap-0.5 h-28 w-full justify-center">
                              <div
                                className="w-2 bg-credit rounded-t-sm transition-all duration-300"
                                style={{ height: `${creditPct}%` }}
                                title={`Credit ₹${formatINR(m.credit)}`}
                              />
                              <div
                                className="w-2 bg-debit rounded-t-sm transition-all duration-300"
                                style={{ height: `${debitPct}%` }}
                                title={`Debit ₹${formatINR(m.debit)}`}
                              />
                            </div>
                            <span
                              className={`font-label text-label-sm mt-1.5 ${
                                m.isCurrent ? 'text-light-primary font-semibold' : 'text-light-on-surface-variant'
                              }`}
                            >
                              {m.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </section>

          {/* Recent Transactions (Latest 10) */}
          <section aria-label="Recent Transactions" className="flex flex-col gap-gutter-md">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
              <div>
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Recent Transactions
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Latest 10 active entries with running account balance
                </p>
              </div>
              <div className="flex items-center gap-gutter-sm self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => onOpenAdd('CREDIT')}
                  className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    add
                  </span>
                  <span>New Entry</span>
                </button>
                <button
                  type="button"
                  onClick={onViewStatement}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <span>View Bank Statement</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </div>

            <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="px-gutter-md py-gutter-sm text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                      Date
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                      Transaction ID
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-light-on-surface-variant font-label text-label-md">
                      Description
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                      Type
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                      Amount
                    </th>
                    <th className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                      Balance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {recentTransactions.map((r) => {
                    const isCredit = r.type === 'CREDIT';
                    return (
                      <tr
                        key={r.id}
                        className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                      >
                        <td className="px-gutter-md py-gutter-sm text-light-on-surface font-body text-body-md tabular-nums whitespace-nowrap">
                          {formatDateDDMMYYYY(r.date)}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-light-on-surface-variant font-mono text-mono-md whitespace-nowrap">
                          {r.id}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-light-on-surface font-body text-body-md whitespace-pre-line max-w-[320px]">
                          {r.description}
                        </td>
                        <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                          {isCredit ? (
                            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-credit-container text-on-credit-container font-label text-label-sm">
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                arrow_downward
                              </span>
                              <span>Credit</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-debit-container text-on-debit-container font-label text-label-sm">
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                arrow_upward
                              </span>
                              <span>Debit</span>
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-gutter-md py-gutter-sm text-right font-label text-label-lg tabular-nums whitespace-nowrap ${
                            isCredit ? 'text-credit' : 'text-debit'
                          }`}
                        >
                          {formatSignedRupee(r.amount, r.type)}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right text-light-on-surface font-label text-label-lg tabular-nums whitespace-nowrap">
                          {formatRupee(r.balance)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}

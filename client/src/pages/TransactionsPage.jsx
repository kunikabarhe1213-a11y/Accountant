import { formatDateDDMMYYYY, formatINR, formatRupee, formatSignedRupee } from '../utils/format.js';

export default function TransactionsPage({
  data,
  loading,
  error,
  searchQuery,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  onClearFilters,
  onAddCredit,
  onAddDebit,
  onEdit,
  onDelete,
  onViewBill,
  onOpenAudit,
}) {
  const summary = data?.summary || {
    activeCount: 0,
    totalCredit: 0,
    totalDebit: 0,
    closingBalance: 0,
  };
  const rows = data?.rows || [];
  const isFiltered = Boolean(searchQuery.trim()) || typeFilter !== 'ALL';

  return (
    <>
      {/* Editorial Parchment Folio Header */}
      <section
        aria-label="Transaction Totals"
        className="bg-light-surface-container-low border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-lg"
      >
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end lg:justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-primary">
              Primary Operating Account · Ledger Register
            </span>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Transactions
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Search, verify, edit, and audit active credit and debit entries
            </p>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-light-outline-variant">
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Active Entries
              </span>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
                {summary.activeCount}
              </p>
            </article>
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Total Credits
              </span>
              <p className="font-headline text-headline-md text-credit tabular-nums whitespace-nowrap">
                +₹{formatINR(summary.totalCredit)}
              </p>
            </article>
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Total Debits
              </span>
              <p className="font-headline text-headline-md text-debit tabular-nums whitespace-nowrap">
                −₹{formatINR(summary.totalDebit)}
              </p>
            </article>
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Closing Balance
              </span>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums whitespace-nowrap">
                {formatRupee(summary.closingBalance)}
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 px-gutter-md lg:px-gutter-xl py-gutter-lg">
        <div className="max-w-7xl mx-auto flex flex-col gap-gutter-md">
          {error && (
            <div className="bg-debit-container border border-debit/30 text-on-debit-container rounded-md px-gutter-md py-gutter-sm font-body text-body-md">
              {error}
            </div>
          )}

          {/* Filtered Notice */}
          {isFiltered && (
            <div className="flex items-center justify-between px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-body text-body-md text-light-on-surface">
                Showing filtered transactions. Each row keeps its true account balance.
              </span>
              <button
                type="button"
                onClick={onClearFilters}
                className="font-label text-label-md text-light-primary hover:underline whitespace-nowrap ml-4"
              >
                Clear filters
              </button>
            </div>
          )}

          {/* Unified Ledger Sheet */}
          <section aria-label="Transaction Register" className="flex flex-col gap-gutter-md">
            <div className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
              {/* Integrated Search, Filter & Action Header */}
              <div className="px-gutter-md py-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
                <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm flex-1">
                  <div className="relative flex-1 max-w-md">
                    <span
                      className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    >
                      search
                    </span>
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => onSearchChange(e.target.value)}
                      placeholder="Search by Transaction ID or description..."
                      aria-label="Search transactions"
                      className="w-full pl-9 pr-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-surface-warm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                    />
                  </div>

                  <div
                    className="inline-flex items-center rounded border border-light-outline-variant bg-light-surface-container-low p-0.5 self-start sm:self-auto"
                    role="group"
                    aria-label="Filter by transaction type"
                  >
                    {['ALL', 'CREDIT', 'DEBIT'].map((t) => {
                      const active = typeFilter === t;
                      const label = t === 'ALL' ? 'All' : t === 'CREDIT' ? 'Credit' : 'Debit';
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => onTypeFilterChange(t)}
                          className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md transition-colors ${
                            active
                              ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                              : 'text-light-on-surface-variant hover:text-light-on-surface'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={onOpenAudit}
                    className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      history
                    </span>
                    <span>Audit Log</span>
                  </button>
                  <button
                    type="button"
                    onClick={onAddDebit}
                    className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-debit-container border border-debit/30 text-on-debit-container font-label text-label-md hover:opacity-90 transition-opacity"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      remove_circle
                    </span>
                    <span>Debit</span>
                  </button>
                  <button
                    type="button"
                    onClick={onAddCredit}
                    className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      add_circle
                    </span>
                    <span>Add Credit</span>
                  </button>
                </div>
              </div>

              <div className="w-full overflow-x-auto">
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
                      <th className="px-gutter-md py-gutter-sm text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                        Bill
                      </th>
                      <th className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                        Amount
                      </th>
                      <th className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                        Balance
                      </th>
                      <th className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {loading && rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-gutter-md py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant"
                        >
                          Loading transactions...
                        </td>
                      </tr>
                    ) : (
                      rows.map((r) => {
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
                            <td className="px-gutter-md py-gutter-sm text-light-on-surface font-body text-body-md whitespace-pre-line max-w-[300px]">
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
                            <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                              {r.bill ? (
                                <button
                                  type="button"
                                  onClick={() => onViewBill(r)}
                                  title={`View ${r.bill.filename}`}
                                  className={`inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full border font-label text-label-sm transition-opacity hover:opacity-85 ${
                                    isCredit
                                      ? 'border-credit/30 bg-credit-container/70 text-on-credit-container'
                                      : 'border-debit/30 bg-debit-container/70 text-on-debit-container'
                                  }`}
                                >
                                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                    {r.bill.mimeType === 'application/pdf' ? 'picture_as_pdf' : 'receipt_long'}
                                  </span>
                                  <span>{isCredit ? 'Credit Bill' : 'Debit Bill'}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onEdit(r)}
                                  title={`Attach ${isCredit ? 'credit' : 'debit'} bill`}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-light-on-surface-variant/70 hover:text-light-primary hover:bg-light-surface-container font-label text-label-sm transition-colors"
                                >
                                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                    upload_file
                                  </span>
                                  <span>Add</span>
                                </button>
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
                            <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-gutter-xs">
                                <button
                                  type="button"
                                  onClick={() => onEdit(r)}
                                  aria-label={`Edit ${r.id}`}
                                  title="Edit entry"
                                  className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors"
                                >
                                  <span className="material-symbols-outlined text-[18px]">edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDelete(r)}
                                  aria-label={`Delete ${r.id}`}
                                  title="Delete entry"
                                  className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-debit-container hover:text-debit transition-colors"
                                >
                                  <span className="material-symbols-outlined text-[18px]">delete</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Empty State */}
            {!loading && rows.length === 0 && (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[32px] text-light-on-surface-variant"
                  aria-hidden="true"
                >
                  receipt_long
                </span>
                <h2 className="font-title text-title-md text-light-on-surface">
                  No transactions found
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Try adjusting your search query or type filter.
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}

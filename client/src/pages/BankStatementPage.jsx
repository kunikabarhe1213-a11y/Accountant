import { useState } from 'react';
import { api } from '../api.js';
import { formatDateDDMMYYYY, formatINR, formatRupee } from '../utils/format.js';

const PRESETS = [
  { id: 'MONTH', label: 'Dec 2026', from: '2026-12-01', to: '2026-12-26' },
  { id: 'LAST_7', label: '7 Days', from: '2026-12-20', to: '2026-12-26' },
  { id: 'FIRST_HALF', label: '1–15 Dec', from: '2026-12-01', to: '2026-12-15' },
];

export default function BankStatementPage({
  data,
  loading,
  error,
  fromDate,
  toDate,
  typeFilter,
  onFromChange,
  onToChange,
  onTypeChange,
  onPresetSelect,
}) {
  const [exportBanner, setExportBanner] = useState(null);
  const [exporting, setExporting] = useState(null);

  const activePreset = PRESETS.find((p) => p.from === fromDate && p.to === toDate)?.id || null;

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const url = api.getStatementExportUrl(format, { from: fromDate, to: toDate, type: typeFilter });
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to generate export.');
      }
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `ArthaLedger_Statement_${fromDate}_to_${toDate}.${format === 'excel' ? 'xlsx' : 'pdf'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);

      setExportBanner({
        tone: 'success',
        text: `${format === 'excel' ? 'Excel (.xlsx)' : 'PDF'} statement downloaded for ${formatDateDDMMYYYY(
          fromDate
        )} to ${formatDateDDMMYYYY(toDate)}.`,
      });
    } catch (err) {
      setExportBanner({
        tone: 'error',
        text: err.message || 'Export failed.',
      });
    } finally {
      setExporting(null);
    }
  };

  const openingBalance = data?.openingBalance ?? 0;
  const periodCredit = data?.periodCredit ?? 0;
  const periodDebit = data?.periodDebit ?? 0;
  const closingBalance = data?.closingBalance ?? 0;
  const rows = data?.rows || [];

  return (
    <>
      {/* Editorial Parchment Folio Header */}
      <section
        aria-label="Period Summary"
        className="bg-light-surface-container-low border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-lg"
      >
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end lg:justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-primary">
                Official Statement
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant px-gutter-sm py-0.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant whitespace-nowrap tabular-nums">
                {formatDateDDMMYYYY(fromDate)} to {formatDateDDMMYYYY(toDate)}
              </span>
            </div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Bank Statement
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Primary Operating Account · Chronological ledger and running balance
            </p>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-light-outline-variant">
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Opening Balance
              </span>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums whitespace-nowrap">
                {formatRupee(openingBalance)}
              </p>
            </article>
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Period Credits
              </span>
              <p className="font-headline text-headline-md text-credit tabular-nums whitespace-nowrap">
                +₹{formatINR(periodCredit)}
              </p>
            </article>
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Period Debits
              </span>
              <p className="font-headline text-headline-md text-debit tabular-nums whitespace-nowrap">
                −₹{formatINR(periodDebit)}
              </p>
            </article>
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Closing Balance
              </span>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums whitespace-nowrap">
                {formatRupee(closingBalance)}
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

          {/* Export Status Banner */}
          {exportBanner && (
            <div
              role="status"
              className={`flex items-center justify-between px-gutter-md py-gutter-sm rounded border ${
                exportBanner.tone === 'error'
                  ? 'bg-debit-container border-debit/30 text-on-debit-container'
                  : 'bg-credit-container border-credit/30 text-on-credit-container'
              }`}
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {exportBanner.tone === 'error' ? 'error' : 'check_circle'}
                </span>
                <span className="font-body text-body-md">{exportBanner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setExportBanner(null)}
                aria-label="Dismiss message"
                className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-black/5"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          )}

          {/* Unified Statement Sheet */}
          <section aria-label="Statement Ledger" className="flex flex-col gap-gutter-sm">
            <div className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
              {/* Integrated Statement Controls & Export Bar */}
              <div className="px-gutter-md py-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest flex flex-col xl:flex-row xl:items-end xl:justify-between gap-gutter-md">
                <div className="flex flex-wrap items-end gap-gutter-md">
                  <div className="flex flex-wrap items-end gap-gutter-sm">
                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor="date-from"
                        className="font-label text-label-sm text-light-on-surface-variant"
                      >
                        From
                      </label>
                      <input
                        id="date-from"
                        type="date"
                        value={fromDate}
                        onChange={(e) => onFromChange(e.target.value)}
                        className="rounded border border-light-outline-variant bg-surface-warm px-gutter-sm py-gutter-xs font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </div>
                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor="date-to"
                        className="font-label text-label-sm text-light-on-surface-variant"
                      >
                        To
                      </label>
                      <input
                        id="date-to"
                        type="date"
                        value={toDate}
                        onChange={(e) => onToChange(e.target.value)}
                        className="rounded border border-light-outline-variant bg-surface-warm px-gutter-sm py-gutter-xs font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Period
                    </span>
                    <div
                      className="inline-flex items-center rounded border border-light-outline-variant bg-light-surface-container-low p-0.5 self-start"
                      role="group"
                      aria-label="Quick period presets"
                    >
                      {PRESETS.map((p) => {
                        const active = activePreset === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => onPresetSelect(p.from, p.to)}
                            className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                                : 'text-light-on-surface-variant hover:text-light-on-surface'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Type
                    </span>
                    <div
                      className="inline-flex items-center rounded border border-light-outline-variant bg-light-surface-container-low p-0.5 self-start"
                      role="group"
                      aria-label="Filter by entry type"
                    >
                      {['ALL', 'CREDIT', 'DEBIT'].map((t) => {
                        const active = typeFilter === t;
                        const label = t === 'ALL' ? 'All' : t === 'CREDIT' ? 'Credit' : 'Debit';
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => onTypeChange(t)}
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
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-gutter-sm shrink-0">
                  <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    {rows.length} {rows.length === 1 ? 'entry' : 'entries'} · Chronological order
                  </span>
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExport('pdf')}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px] text-debit" aria-hidden="true">
                      picture_as_pdf
                    </span>
                    <span>{exporting === 'pdf' ? 'Exporting...' : 'Export PDF'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExport('excel')}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      table_view
                    </span>
                    <span>{exporting === 'excel' ? 'Exporting...' : 'Export Excel'}</span>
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
                      <th className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                        Credit (+)
                      </th>
                      <th className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                        Debit (−)
                      </th>
                      <th className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                        Running Balance
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {/* Opening Balance Row */}
                    <tr className="bg-light-surface-container-low/60">
                      <td className="px-gutter-md py-gutter-sm text-light-on-surface font-body text-body-md tabular-nums whitespace-nowrap">
                        {formatDateDDMMYYYY(fromDate)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-light-on-surface-variant font-mono text-mono-md whitespace-nowrap">
                        OPENING
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-light-on-surface font-label text-label-md">
                        Opening Balance Brought Forward
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-body text-body-md">
                        —
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant font-body text-body-md">
                        —
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right text-light-on-surface font-label text-label-lg tabular-nums whitespace-nowrap">
                        {formatRupee(openingBalance)}
                      </td>
                    </tr>

                    {loading && rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant"
                        >
                          Loading statement...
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
                            <td className="px-gutter-md py-gutter-sm text-light-on-surface font-body text-body-md">
                              {r.description}
                            </td>
                            <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                              {isCredit ? (
                                <span className="text-credit font-label text-label-lg tabular-nums">
                                  +₹{formatINR(r.amount)}
                                </span>
                              ) : (
                                <span className="text-light-on-surface-variant">—</span>
                              )}
                            </td>
                            <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                              {!isCredit ? (
                                <span className="text-debit font-label text-label-lg tabular-nums">
                                  −₹{formatINR(r.amount)}
                                </span>
                              ) : (
                                <span className="text-light-on-surface-variant">—</span>
                              )}
                            </td>
                            <td className="px-gutter-md py-gutter-sm text-right text-light-on-surface font-label text-label-lg tabular-nums whitespace-nowrap">
                              {formatRupee(r.balance)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot className="bg-light-surface-container-low border-t border-light-outline-variant">
                    <tr>
                      <td
                        colSpan={3}
                        className="px-gutter-md py-gutter-sm text-light-on-surface font-label text-label-lg"
                      >
                        Period Totals &amp; Closing Balance ({formatDateDDMMYYYY(toDate)})
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right text-credit font-label text-label-lg tabular-nums whitespace-nowrap">
                        +₹{formatINR(periodCredit)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right text-debit font-label text-label-lg tabular-nums whitespace-nowrap">
                        −₹{formatINR(periodDebit)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right text-light-on-surface font-headline text-title-md tabular-nums whitespace-nowrap">
                        {formatRupee(closingBalance)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}

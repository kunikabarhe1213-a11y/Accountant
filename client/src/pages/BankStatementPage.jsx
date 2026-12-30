import { useRef, useState } from 'react';
import { api } from '../api.js';
import ImportStatementModal from '../components/ImportStatementModal.jsx';
import { formatDateSlash, formatPlainNumber } from '../utils/format.js';

const PRESETS = [
  { id: 'FULL', label: '23–27 Jan 2026', from: '2026-01-23', to: '2026-01-27' },
  { id: 'FIRST', label: '23–24 Jan', from: '2026-01-23', to: '2026-01-24' },
  { id: 'SECOND', label: '25–27 Jan', from: '2026-01-25', to: '2026-01-27' },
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
  onImported,
}) {
  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [importNotice, setImportNotice] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const fileRef = useRef(null);

  const activePreset = PRESETS.find((p) => p.from === fromDate && p.to === toDate)?.id || null;

  const handleImportFile = (file) => {
    if (!file) return;
    const lower = (file.name || '').toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx')) {
      setImportNotice({ tone: 'error', text: 'Please upload a .csv or .xlsx bank statement file.' });
      return;
    }

    setImporting(true);
    setImportNotice(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api.importStatement({
          filename: file.name,
          dataBase64: String(reader.result || ''),
          autoSetOpening: false,
        });
        setImportNotice({
          tone: 'success',
          text: `Imported ${res.importedCount} new ${
            res.importedCount === 1 ? 'entry' : 'entries'
          } from ${res.filename}${
            res.skippedCount > 0 ? ` (${res.skippedCount} duplicate(s) skipped)` : ''
          }.`,
        });
        if (onImported) await onImported(res);
      } catch (err) {
        setImportNotice({ tone: 'error', text: err.message || 'Statement import failed.' });
      } finally {
        setImporting(false);
        if (fileRef.current) fileRef.current.value = '';
      }
    };
    reader.onerror = () => {
      setImporting(false);
      setImportNotice({ tone: 'error', text: 'Could not read the selected file.' });
    };
    reader.readAsDataURL(file);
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
                {formatDateSlash(fromDate)} to {formatDateSlash(toDate)}
              </span>
            </div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Bank Statement
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Primary Operating Account · Chronological statement ledger
            </p>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-light-outline-variant">
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Opening Balance
              </span>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums whitespace-nowrap">
                {formatPlainNumber(openingBalance)}
              </p>
            </article>
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Total Debit
              </span>
              <p className="font-headline text-headline-md text-debit tabular-nums whitespace-nowrap">
                {formatPlainNumber(periodDebit)}
              </p>
            </article>
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Total Credit
              </span>
              <p className="font-headline text-headline-md text-credit tabular-nums whitespace-nowrap">
                {formatPlainNumber(periodCredit)}
              </p>
            </article>
            <article className="px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Closing Balance
              </span>
              <p className="font-headline text-headline-md text-light-on-surface tabular-nums whitespace-nowrap">
                {formatPlainNumber(closingBalance)}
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

          {importNotice && (
            <div
              role="status"
              className={`flex items-center justify-between px-gutter-md py-gutter-sm rounded border ${
                importNotice.tone === 'error'
                  ? 'bg-debit-container border-debit/30 text-on-debit-container'
                  : 'bg-credit-container border-credit/30 text-on-credit-container'
              }`}
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {importNotice.tone === 'error' ? 'error' : 'check_circle'}
                </span>
                <span className="font-body text-body-md">{importNotice.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setImportNotice(null)}
                aria-label="Dismiss message"
                className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-black/5"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          )}

          {/* Statement Controls */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-md py-gutter-md flex flex-col xl:flex-row xl:items-end xl:justify-between gap-gutter-md">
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

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                {rows.length} {rows.length === 1 ? 'entry' : 'entries'} · Chronological order
              </span>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.xlsx"
                onChange={(e) => handleImportFile(e.target.files?.[0])}
                className="sr-only"
              />
              <button
                type="button"
                disabled={importing}
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  upload
                </span>
                <span>{importing ? 'Importing...' : 'Import Statement'}</span>
              </button>
            </div>
          </div>

          <p className="font-label text-label-sm text-light-on-surface-variant">
            Click <strong>Import Statement</strong>, drag &amp; drop a <span className="font-mono">.csv</span> / <span className="font-mono">.xlsx</span> file onto the table, or place files in <span className="font-mono">server/data/statement-inbox/</span> for automatic import.
          </p>

          {/* Exact Bank Statement Grid Format */}
          <section
            aria-label="Statement Ledger"
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleImportFile(e.dataTransfer.files?.[0]);
            }}
            className={`bg-white p-gutter-md lg:p-gutter-lg border-2 transition-colors shadow-sm overflow-x-auto ${
              dragging ? 'border-dashed border-light-primary bg-light-surface-container-low/50' : 'border border-light-outline-variant'
            }`}
          >
            <table className="w-full min-w-[920px] border-collapse border border-[#222222] text-[13px] leading-[1.35] text-[#111111] font-sans">
              <thead>
                <tr className="bg-white">
                  <th className="border border-[#222222] px-2.5 py-2 text-left font-bold align-top w-[96px]">
                    Txn Date
                  </th>
                  <th className="border border-[#222222] px-2.5 py-2 text-left font-bold align-top w-[96px]">
                    Value Date
                  </th>
                  <th className="border border-[#222222] px-2.5 py-2 text-left font-bold align-top w-[230px]">
                    Description
                  </th>
                  <th className="border border-[#222222] px-2.5 py-2 text-left font-bold align-top w-[195px]">
                    Ref No./Cheque No.
                  </th>
                  <th className="border border-[#222222] px-2.5 py-2 text-left font-bold align-top w-[82px]">
                    Branch Code
                  </th>
                  <th className="border border-[#222222] px-2.5 py-2 text-right font-bold align-top w-[110px]">
                    Debit
                  </th>
                  <th className="border border-[#222222] px-2.5 py-2 text-right font-bold align-top w-[110px]">
                    Credit
                  </th>
                  <th className="border border-[#222222] px-2.5 py-2 text-right font-bold align-top w-[115px]">
                    Balance
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading && rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-[#222222] px-4 py-8 text-center text-[#555555]"
                    >
                      Loading statement...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-[#222222] px-4 py-8 text-center text-[#555555]"
                    >
                      No transactions found in the selected period.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => {
                    const isCredit = r.type === 'CREDIT';
                    return (
                      <tr key={r.id} className="align-top hover:bg-[#faf8f5] transition-colors">
                        <td className="border border-[#222222] px-2.5 py-2 font-bold tabular-nums whitespace-nowrap">
                          {formatDateSlash(r.date)}
                        </td>
                        <td className="border border-[#222222] px-2.5 py-2 font-bold tabular-nums whitespace-nowrap">
                          {formatDateSlash(r.value_date || r.date)}
                        </td>
                        <td className="border border-[#222222] px-2.5 py-2 font-bold whitespace-pre-line break-all">
                          {r.description}
                        </td>
                        <td className="border border-[#222222] px-2.5 py-2 font-bold whitespace-pre-line break-all">
                          {r.ref_no || r.id}
                        </td>
                        <td className="border border-[#222222] px-2.5 py-2 font-bold text-right tabular-nums whitespace-nowrap">
                          {r.branch_code || '—'}
                        </td>
                        <td className="border border-[#222222] px-2.5 py-2 font-bold text-right tabular-nums whitespace-nowrap">
                          {!isCredit ? formatPlainNumber(r.amount) : ''}
                        </td>
                        <td className="border border-[#222222] px-2.5 py-2 font-bold text-right tabular-nums whitespace-nowrap">
                          {isCredit ? formatPlainNumber(r.amount) : ''}
                        </td>
                        <td className="border border-[#222222] px-2.5 py-2 font-bold text-right tabular-nums whitespace-nowrap">
                          {formatPlainNumber(r.balance)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="bg-[#f5f3ef]">
                  <td
                    colSpan={5}
                    className="border border-[#222222] px-2.5 py-2 font-bold text-left"
                  >
                    Opening Balance: {formatPlainNumber(openingBalance)} &nbsp;|&nbsp; Period Totals ({formatDateSlash(fromDate)} – {formatDateSlash(toDate)})
                  </td>
                  <td className="border border-[#222222] px-2.5 py-2 font-bold text-right tabular-nums whitespace-nowrap">
                    {formatPlainNumber(periodDebit)}
                  </td>
                  <td className="border border-[#222222] px-2.5 py-2 font-bold text-right tabular-nums whitespace-nowrap">
                    {formatPlainNumber(periodCredit)}
                  </td>
                  <td className="border border-[#222222] px-2.5 py-2 font-bold text-right tabular-nums whitespace-nowrap">
                    {formatPlainNumber(closingBalance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>
        </div>
      </main>

      <ImportStatementModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={onImported}
      />
    </>
  );
}

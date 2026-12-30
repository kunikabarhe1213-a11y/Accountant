import { useRef, useState } from 'react';
import { api } from '../api.js';

const SAMPLE_CSV = [
  'Txn Date,Value Date,Description,Ref No./Cheque No.,Branch Code,Debit,Credit,Balance',
  '28/01/2026,28/01/2026,"TO TRANSFER-\nUPI/DR/100405999001/Sample Vendor","TRANSFER TO\n4897694162092 /",20800,"1,500.00","","75,542.88"',
  '28/01/2026,28/01/2026,"BY TRANSFER-\nUPI/CR/857587099002/Sample Client","TRANSFER FROM\n4897737162096 /",20800,"","10,000.00","85,542.88"',
].join('\r\n');

export default function ImportStatementModal({ open, onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [autoSetOpening, setAutoSetOpening] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);

  if (!open) return null;

  const resetAndClose = () => {
    setFile(null);
    setError('');
    setResult(null);
    setAutoSetOpening(false);
    setDragging(false);
    if (fileRef.current) fileRef.current.value = '';
    onClose();
  };

  const selectFile = (candidate) => {
    if (!candidate) return;
    const lower = (candidate.name || '').toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx')) {
      setError('Please select a .csv or .xlsx bank statement file.');
      setFile(null);
      return;
    }
    setError('');
    setResult(null);
    setFile(candidate);
  };

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-bank-statement.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    if (!file) {
      setError('Choose a .csv or .xlsx statement file first.');
      return;
    }
    setImporting(true);
    setError('');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api.importStatement({
          filename: file.name,
          dataBase64: String(reader.result || ''),
          autoSetOpening,
        });
        setResult(res);
        setFile(null);
        if (fileRef.current) fileRef.current.value = '';
        if (onImported) await onImported(res);
      } catch (err) {
        setError(err.message || 'Statement import failed.');
      } finally {
        setImporting(false);
      }
    };
    reader.onerror = () => {
      setImporting(false);
      setError('Could not read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 bg-light-inverse-surface/50 z-50 flex items-center justify-center p-gutter-md"
      onClick={(e) => {
        if (e.target === e.currentTarget && !importing) resetAndClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-stmt-title"
        className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-center justify-between">
          <div>
            <h2 id="import-stmt-title" className="font-title text-title-lg text-light-on-surface">
              Import Bank Statement
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Upload a CSV or Excel statement — duplicates are skipped automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        <input
          ref={fileRef}
          type="file"
          accept=".csv,.xlsx"
          onChange={(e) => selectFile(e.target.files?.[0])}
          className="sr-only"
        />

        {/* Dropzone */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            selectFile(e.dataTransfer.files?.[0]);
          }}
          className={`w-full rounded-md border-2 border-dashed px-gutter-md py-gutter-lg flex flex-col items-center justify-center gap-gutter-xs transition-colors ${
            dragging
              ? 'border-light-primary bg-light-surface-variant/40'
              : file
              ? 'border-credit/50 bg-credit-container/30'
              : 'border-light-outline-variant bg-surface-warm hover:bg-light-surface-container-low'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[30px] ${
              file ? 'text-credit' : 'text-light-primary'
            }`}
            aria-hidden="true"
          >
            {file ? 'task' : 'upload_file'}
          </span>
          {file ? (
            <>
              <span className="font-label text-label-lg text-light-on-surface">{file.name}</span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {(file.size / 1024).toFixed(1)} KB · Click to choose a different file
              </span>
            </>
          ) : (
            <>
              <span className="font-label text-label-lg text-light-on-surface">
                Click to select .csv or .xlsx file
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                or drag &amp; drop it here
              </span>
            </>
          )}
        </button>

        {/* Expected Columns */}
        <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Expected Columns
            </span>
            <button
              type="button"
              onClick={downloadSample}
              className="font-label text-label-sm text-light-primary hover:underline"
            >
              Download sample CSV
            </button>
          </div>
          <p className="font-mono text-[12px] text-light-on-surface">
            Txn Date, Value Date, Description, Ref No./Cheque No., Branch Code, Debit, Credit, Balance
          </p>
        </div>

        {/* Option */}
        <label className="flex items-center gap-gutter-sm cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoSetOpening}
            onChange={(e) => setAutoSetOpening(e.target.checked)}
            className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
          />
          <span className="font-body text-body-md text-light-on-surface">
            Update account opening balance from the first row
          </span>
        </label>

        {error && (
          <p className="font-body text-body-md text-debit" role="alert">
            {error}
          </p>
        )}

        {result && (
          <div
            role="status"
            className="rounded border border-credit/30 bg-credit-container px-gutter-md py-gutter-sm text-on-credit-container font-body text-body-md flex items-start gap-gutter-sm"
          >
            <span className="material-symbols-outlined text-[18px] mt-0.5 shrink-0">
              check_circle
            </span>
            <div>
              <p className="font-semibold">
                Imported {result.importedCount} new {result.importedCount === 1 ? 'entry' : 'entries'}
              </p>
              <p className="text-[13px]">
                {result.skippedCount} duplicate(s) skipped · Range: {result.dateRange.from} to{' '}
                {result.dateRange.to}
              </p>
            </div>
          </div>
        )}

        <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <button
            type="button"
            onClick={resetAndClose}
            disabled={importing}
            className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low disabled:opacity-60"
          >
            {result ? 'Done' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={importing || !file}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              upload
            </span>
            <span>{importing ? 'Importing...' : 'Import Statement'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}

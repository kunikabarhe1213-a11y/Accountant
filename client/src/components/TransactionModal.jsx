import { useEffect, useRef, useState } from 'react';

const MAX_BILL_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export default function TransactionModal({ open, initialType = 'CREDIT', editingTxn = null, onClose, onSave }) {
  const [type, setType] = useState('CREDIT');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('2026-01-27');
  const [valueDate, setValueDate] = useState('2026-01-27');
  const [refNo, setRefNo] = useState('');
  const [branchCode, setBranchCode] = useState('20800');
  const [description, setDescription] = useState('');
  const [reason, setReason] = useState('');
  const [selectedBill, setSelectedBill] = useState(null); // { filename, mimeType, size, dataBase64 }
  const [removeExistingBill, setRemoveExistingBill] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSubmitting(false);
    setSelectedBill(null);
    setRemoveExistingBill(false);
    setDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (editingTxn) {
      setType(editingTxn.type);
      setAmount(String(editingTxn.amount));
      setDate(editingTxn.date);
      setValueDate(editingTxn.value_date || editingTxn.date);
      setRefNo(editingTxn.ref_no || '');
      setBranchCode(editingTxn.branch_code || '');
      setDescription(editingTxn.description);
      setReason('');
    } else {
      setType(initialType);
      setAmount('');
      setDate('2026-01-27');
      setValueDate('2026-01-27');
      setRefNo('');
      setBranchCode('20800');
      setDescription('');
      setReason('');
    }
  }, [open, initialType, editingTxn]);

  if (!open) return null;

  const isEdit = Boolean(editingTxn);
  const isCredit = type === 'CREDIT';
  const billTitle = isCredit ? 'Credit Bill / Invoice' : 'Debit Bill / Receipt';
  const existingBill = !removeExistingBill && editingTxn?.bill ? editingTxn.bill : null;

  const handleFile = (file) => {
    if (!file) return;
    if (!ALLOWED_MIME.includes((file.type || '').toLowerCase())) {
      setError('Please upload a PDF, PNG, JPG, or WEBP bill file.');
      return;
    }
    if (file.size > MAX_BILL_BYTES) {
      setError('Bill file must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setError('');
      setRemoveExistingBill(false);
      setSelectedBill({
        filename: file.name,
        mimeType: file.type === 'image/jpg' ? 'image/jpeg' : file.type,
        size: file.size,
        dataBase64: String(reader.result || ''),
      });
    };
    reader.onerror = () => setError('Could not read the selected bill file.');
    reader.readAsDataURL(file);
  };

  const handleClearBill = () => {
    setSelectedBill(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (editingTxn?.bill) setRemoveExistingBill(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);

    if (!numericAmount || numericAmount <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!date) {
      setError('Select a transaction date.');
      return;
    }
    if (description.trim().length < 3) {
      setError('Enter a description (at least 3 characters).');
      return;
    }
    if (isEdit && reason.trim().length < 3) {
      setError('Enter a reason for editing this transaction.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onSave({
        id: editingTxn?.id,
        type,
        amount: numericAmount,
        date,
        valueDate: valueDate || date,
        refNo: refNo.trim(),
        branchCode: branchCode.trim(),
        description: description.trim(),
        reason: reason.trim(),
        bill: selectedBill || undefined,
        removeBill: !selectedBill && removeExistingBill ? true : undefined,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-light-inverse-surface/50 z-50 flex items-center justify-center p-gutter-md"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="txn-modal-title"
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-center justify-between">
          <h2 id="txn-modal-title" className="font-title text-title-lg text-light-on-surface">
            {isEdit
              ? `Edit ${editingTxn.id}`
              : isCredit
              ? 'Add Credit Transaction'
              : 'Add Debit Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Transaction Type</span>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => setType('CREDIT')}
                className={`px-gutter-md py-gutter-sm rounded border font-label text-label-lg flex items-center justify-center gap-gutter-xs transition-colors ${
                  isCredit
                    ? 'border-credit bg-credit-container text-on-credit-container'
                    : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add_circle
                </span>
                <span>Credit (+)</span>
              </button>
              <button
                type="button"
                onClick={() => setType('DEBIT')}
                className={`px-gutter-md py-gutter-sm rounded border font-label text-label-lg flex items-center justify-center gap-gutter-xs transition-colors ${
                  !isCredit
                    ? 'border-debit bg-debit-container text-on-debit-container'
                    : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  remove_circle
                </span>
                <span>Debit (−)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="txn-amount" className="font-label text-label-md text-light-on-surface">
                Amount (₹)
              </label>
              <input
                id="txn-amount"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="txn-date" className="font-label text-label-md text-light-on-surface">
                Txn Date
              </label>
              <input
                id="txn-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (!isEdit) setValueDate(e.target.value);
                }}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="txn-value-date" className="font-label text-label-md text-light-on-surface">
                Value Date
              </label>
              <input
                id="txn-value-date"
                type="date"
                value={valueDate}
                onChange={(e) => setValueDate(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="txn-ref" className="font-label text-label-md text-light-on-surface">
                Ref No. / Cheque No.
              </label>
              <input
                id="txn-ref"
                type="text"
                placeholder="e.g., TRANSFER TO 489769..."
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="txn-branch" className="font-label text-label-md text-light-on-surface">
                Branch Code
              </label>
              <input
                id="txn-branch"
                type="text"
                placeholder="e.g., 20800"
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="txn-description" className="font-label text-label-md text-light-on-surface">
              Description
            </label>
            <input
              id="txn-description"
              type="text"
              maxLength={255}
              placeholder={
                isCredit
                  ? 'e.g., Customer Payment — Acme Traders'
                  : 'e.g., Electricity Bill — BESCOM'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </div>

          {/* Type-specific Bill Upload */}
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <label
                htmlFor="txn-bill-input"
                className="font-label text-label-md text-light-on-surface flex items-center gap-1.5"
              >
                <span
                  className={`w-2 h-2 rounded-full ${isCredit ? 'bg-credit' : 'bg-debit'}`}
                  aria-hidden="true"
                />
                <span>Upload {billTitle}</span>
              </label>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Optional · PDF / PNG / JPG / WEBP (max 5 MB)
              </span>
            </div>

            <input
              ref={fileInputRef}
              id="txn-bill-input"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => handleFile(e.target.files?.[0])}
              className="sr-only"
            />

            {selectedBill ? (
              <div
                className={`rounded-md border p-gutter-sm flex items-center justify-between gap-gutter-sm ${
                  isCredit
                    ? 'border-credit/40 bg-credit-container/40'
                    : 'border-debit/40 bg-debit-container/40'
                }`}
              >
                <div className="flex items-center gap-gutter-sm min-w-0">
                  {selectedBill.mimeType.startsWith('image/') ? (
                    <img
                      src={selectedBill.dataBase64}
                      alt={selectedBill.filename}
                      className="w-11 h-11 rounded object-cover border border-light-outline-variant shrink-0 bg-white"
                    />
                  ) : (
                    <span className="w-11 h-11 rounded bg-white border border-light-outline-variant flex items-center justify-center shrink-0 text-debit">
                      <span className="material-symbols-outlined text-[24px]">picture_as_pdf</span>
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-light-on-surface truncate">
                      {selectedBill.filename}
                    </p>
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      {isCredit ? 'Credit Bill' : 'Debit Bill'} · {formatBytes(selectedBill.size)} · Ready to upload
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2 py-1 rounded text-light-primary font-label text-label-sm hover:bg-white/60"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleClearBill}
                    aria-label="Remove selected bill"
                    className="inline-flex items-center justify-center w-7 h-7 rounded text-light-on-surface-variant hover:bg-debit-container hover:text-debit"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </div>
              </div>
            ) : existingBill ? (
              <div
                className={`rounded-md border p-gutter-sm flex items-center justify-between gap-gutter-sm ${
                  isCredit
                    ? 'border-credit/40 bg-credit-container/30'
                    : 'border-debit/40 bg-debit-container/30'
                }`}
              >
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <span
                    className={`w-10 h-10 rounded bg-white border border-light-outline-variant flex items-center justify-center shrink-0 ${
                      isCredit ? 'text-credit' : 'text-debit'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {existingBill.mimeType === 'application/pdf' ? 'picture_as_pdf' : 'receipt_long'}
                    </span>
                  </span>
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-light-on-surface truncate">
                      {existingBill.filename}
                    </p>
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      Current {isCredit ? 'Credit Bill' : 'Debit Bill'} · {formatBytes(existingBill.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={existingBill.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 rounded text-light-on-surface font-label text-label-sm hover:bg-white/60"
                  >
                    View
                  </a>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2 py-1 rounded text-light-primary font-label text-label-sm hover:bg-white/60"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleClearBill}
                    aria-label="Remove attached bill"
                    className="inline-flex items-center justify-center w-7 h-7 rounded text-light-on-surface-variant hover:bg-debit-container hover:text-debit"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                className={`w-full rounded-md border border-dashed px-gutter-md py-gutter-md flex flex-col items-center justify-center gap-1 transition-colors ${
                  dragging
                    ? isCredit
                      ? 'border-credit bg-credit-container/50'
                      : 'border-debit bg-debit-container/50'
                    : isCredit
                    ? 'border-credit/40 bg-credit-container/20 hover:bg-credit-container/40'
                    : 'border-debit/40 bg-debit-container/20 hover:bg-debit-container/40'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[24px] ${
                    isCredit ? 'text-credit' : 'text-debit'
                  }`}
                  aria-hidden="true"
                >
                  upload_file
                </span>
                <span className="font-label text-label-md text-light-on-surface">
                  Click to attach {isCredit ? 'credit bill' : 'debit bill'} or drag &amp; drop
                </span>
              </button>
            )}
          </div>

          {isEdit && (
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="txn-reason" className="font-label text-label-md text-light-on-surface">
                Reason for Edit (Audit Log)
              </label>
              <input
                id="txn-reason"
                type="text"
                placeholder="e.g., Corrected invoice amount"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
          )}

          {error && (
            <p className="font-body text-body-md text-debit" role="alert">
              {error}
            </p>
          )}

          <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Saving...' : isEdit ? 'Update Transaction' : 'Save Transaction'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

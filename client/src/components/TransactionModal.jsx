import { useEffect, useState } from 'react';

export default function TransactionModal({ open, initialType = 'CREDIT', editingTxn = null, onClose, onSave }) {
  const [type, setType] = useState('CREDIT');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('2026-12-26');
  const [description, setDescription] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSubmitting(false);
    if (editingTxn) {
      setType(editingTxn.type);
      setAmount(String(editingTxn.amount));
      setDate(editingTxn.date);
      setDescription(editingTxn.description);
      setReason('');
    } else {
      setType(initialType);
      setAmount('');
      setDate('2026-12-26');
      setDescription('');
      setReason('');
    }
  }, [open, initialType, editingTxn]);

  if (!open) return null;

  const isEdit = Boolean(editingTxn);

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
        description: description.trim(),
        reason: reason.trim(),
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
        className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-center justify-between">
          <h2 id="txn-modal-title" className="font-title text-title-lg text-light-on-surface">
            {isEdit
              ? `Edit ${editingTxn.id}`
              : type === 'CREDIT'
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
                  type === 'CREDIT'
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
                  type === 'DEBIT'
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
                Transaction Date
              </label>
              <input
                id="txn-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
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
              placeholder="e.g., Customer Payment — Acme Traders"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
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

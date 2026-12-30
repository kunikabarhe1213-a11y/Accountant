import { useEffect, useState } from 'react';
import { formatRupee } from '../utils/format.js';

export default function DeleteModal({ txn, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (txn) {
      setReason('');
      setError('');
      setSubmitting(false);
    }
  }, [txn]);

  if (!txn) return null;

  const handleConfirm = async () => {
    if (reason.trim().length < 3) {
      setError('Please provide a reason for deleting this entry.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onConfirm(txn.id, reason.trim());
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to delete transaction.');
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
        aria-labelledby="delete-modal-title"
        className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-center justify-between">
          <h2 id="delete-modal-title" className="font-title text-title-lg text-light-on-surface">
            Delete Transaction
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

        <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex flex-col gap-0.5">
          <span className="font-mono text-mono-md text-light-on-surface-variant">{txn.id}</span>
          <span className="font-body text-body-md text-light-on-surface font-medium">{txn.description}</span>
          <span className={`font-label text-label-md tabular-nums ${txn.type === 'CREDIT' ? 'text-credit' : 'text-debit'}`}>
            {txn.type === 'CREDIT' ? '+' : '−'}
            {formatRupee(txn.amount)}
          </span>
        </div>

        <p className="font-body text-body-md text-light-on-surface-variant">
          The record will be retained in the audit history and all later balances will recalculate automatically.
        </p>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="delete-reason" className="font-label text-label-md text-light-on-surface">
            Reason for Deletion
          </label>
          <input
            id="delete-reason"
            type="text"
            placeholder="e.g., Duplicate entry"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
          {error && (
            <p className="font-body text-body-md text-debit" role="alert">
              {error}
            </p>
          )}
        </div>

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
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="px-gutter-md py-gutter-sm rounded bg-debit text-on-debit font-label text-label-lg hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? 'Deleting...' : 'Delete Entry'}
          </button>
        </footer>
      </div>
    </div>
  );
}

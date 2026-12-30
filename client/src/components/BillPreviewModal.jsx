function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BillPreviewModal({ txn, onClose }) {
  if (!txn || !txn.bill) return null;

  const isCredit = txn.type === 'CREDIT';
  const isPdf = txn.bill.mimeType === 'application/pdf';
  const billLabel = isCredit ? 'Credit Bill' : 'Debit Bill';

  return (
    <div
      className="fixed inset-0 bg-light-inverse-surface/60 z-50 flex items-center justify-center p-gutter-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${billLabel} preview`}
        className="w-full max-w-3xl max-h-[90vh] bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-xl flex flex-col overflow-hidden"
      >
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span
              className={`inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                isCredit
                  ? 'bg-credit-container text-on-credit-container'
                  : 'bg-debit-container text-on-debit-container'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                {isPdf ? 'picture_as_pdf' : 'receipt_long'}
              </span>
              {billLabel}
            </span>
            <div className="min-w-0">
              <p className="font-title text-title-md text-light-on-surface truncate">
                {txn.bill.filename}
              </p>
              <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                {txn.id} · {txn.description} · {formatBytes(txn.bill.size)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <a
              href={txn.bill.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-gutter-sm py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                open_in_new
              </span>
              <span>Open</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bill preview"
              className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-auto bg-light-surface-container-high/40 p-gutter-md flex items-center justify-center min-h-[340px]">
          {isPdf ? (
            <iframe
              src={txn.bill.url}
              title={txn.bill.filename}
              className="w-full h-[65vh] rounded border border-light-outline-variant bg-white"
            />
          ) : (
            <img
              src={txn.bill.url}
              alt={`${billLabel} for ${txn.id}`}
              className="max-w-full max-h-[65vh] rounded border border-light-outline-variant object-contain bg-white shadow-sm"
            />
          )}
        </div>
      </div>
    </div>
  );
}

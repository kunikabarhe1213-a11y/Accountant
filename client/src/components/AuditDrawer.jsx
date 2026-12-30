import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDateTime, formatRupee } from '../utils/format.js';

const ACTION_BADGE = {
  CREATE: 'bg-credit-container text-on-credit-container',
  UPDATE: 'bg-light-surface-variant text-light-primary',
  DELETE: 'bg-debit-container text-on-debit-container',
  RESTORE: 'bg-light-secondary-container text-light-on-secondary-container',
  ACCOUNT_UPDATE: 'bg-light-surface-container-high text-light-on-surface',
};

export default function AuditDrawer({ open, onClose, onRestored }) {
  const [logs, setLogs] = useState([]);
  const [deletedRows, setDeletedRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('history');

  const loadData = async () => {
    setLoading(true);
    try {
      const [auditRes, txnRes] = await Promise.all([
        api.getAuditLogs(100),
        api.getTransactions({ includeDeleted: true }),
      ]);
      setLogs(auditRes.logs || []);
      setDeletedRows(txnRes.deletedRows || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) loadData();
  }, [open]);

  if (!open) return null;

  const handleRestore = async (id) => {
    await api.restoreTransaction(id);
    await loadData();
    if (onRestored) onRestored();
  };

  return (
    <div
      className="fixed inset-0 bg-light-inverse-surface/50 z-50 flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Audit Trail"
        className="w-full max-w-lg bg-surface-warm border-l border-light-outline-variant h-full flex flex-col shadow-xl"
      >
        <header className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface">Audit Log &amp; Recovery</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Immutable ledger change history
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit log"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        <div className="px-gutter-lg py-gutter-sm border-b border-light-outline-variant bg-light-surface-container-lowest flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-gutter-md py-gutter-xs rounded font-label text-label-md transition-colors ${
              tab === 'history'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            Activity ({logs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('deleted')}
            className={`px-gutter-md py-gutter-xs rounded font-label text-label-md transition-colors ${
              tab === 'deleted'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
            }`}
          >
            Deleted Entries ({deletedRows.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-sm">
          {loading ? (
            <p className="font-body text-body-md text-light-on-surface-variant text-center py-8">
              Loading audit trail...
            </p>
          ) : tab === 'history' ? (
            logs.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant text-center py-8">
                No audit entries yet.
              </p>
            ) : (
              logs.map((log) => (
                <article
                  key={log.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-xs">
                      <span
                        className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                          ACTION_BADGE[log.action] || 'bg-light-surface-container text-light-on-surface'
                        }`}
                      >
                        {log.action}
                      </span>
                      {log.transaction_id && (
                        <span className="font-mono text-mono-md text-light-on-surface-variant">
                          {log.transaction_id}
                        </span>
                      )}
                    </div>
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>

                  {log.reason && (
                    <p className="font-body text-body-md text-light-on-surface">{log.reason}</p>
                  )}

                  <div className="flex items-center justify-between text-light-on-surface-variant font-label text-label-sm pt-1">
                    <span>By {log.actor_name}</span>
                    {log.after?.amount !== undefined && (
                      <span className="tabular-nums">
                        {log.after.type} · {formatRupee(log.after.amount)}
                      </span>
                    )}
                    {!log.after && log.before?.amount !== undefined && (
                      <span className="tabular-nums">
                        {log.before.type} · {formatRupee(log.before.amount)}
                      </span>
                    )}
                  </div>
                </article>
              ))
            )
          ) : deletedRows.length === 0 ? (
            <div className="text-center py-10 flex flex-col items-center gap-gutter-xs">
              <span className="material-symbols-outlined text-[32px] text-light-on-surface-variant">
                verified
              </span>
              <p className="font-title text-title-md text-light-on-surface">No deleted entries</p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Soft-deleted transactions appear here for audit recovery.
              </p>
            </div>
          ) : (
            deletedRows.map((row) => (
              <article
                key={row.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-mono text-mono-md text-light-on-surface-variant">{row.id}</span>
                  <span
                    className={`font-label text-label-md tabular-nums ${
                      row.type === 'CREDIT' ? 'text-credit' : 'text-debit'
                    }`}
                  >
                    {row.type === 'CREDIT' ? '+' : '−'}
                    {formatRupee(row.amount)}
                  </span>
                </div>
                <p className="font-body text-body-md text-light-on-surface font-medium">{row.description}</p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Reason: {row.delete_reason || '—'}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/60">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Deleted {formatDateTime(row.deleted_at)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRestore(row.id)}
                    className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-light-surface-container-low border border-light-outline-variant text-light-primary font-label text-label-md hover:bg-light-surface-variant transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]">restore</span>
                    Restore
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Navbar from './components/Navbar.jsx';
import TransactionModal from './components/TransactionModal.jsx';
import DeleteModal from './components/DeleteModal.jsx';
import BillPreviewModal from './components/BillPreviewModal.jsx';
import AuditDrawer from './components/AuditDrawer.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import TransactionsPage from './pages/TransactionsPage.jsx';
import BankStatementPage from './pages/BankStatementPage.jsx';
import LoginPage from './pages/LoginPage.jsx';

const VALID_PAGES = new Set(['dashboard', 'transactions', 'bank-statement']);

function getInitialPage() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_PAGES.has(hash) ? hash : 'dashboard';
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState(null);
  const [activePage, setActivePage] = useState(getInitialPage);

  // Dashboard state
  const [dashboard, setDashboard] = useState(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashError, setDashError] = useState('');

  // Transactions state
  const [txnData, setTxnData] = useState(null);
  const [txnLoading, setTxnLoading] = useState(false);
  const [txnError, setTxnError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [txnTypeFilter, setTxnTypeFilter] = useState('ALL');

  // Statement state
  const [stmtData, setStmtData] = useState(null);
  const [stmtLoading, setStmtLoading] = useState(false);
  const [stmtError, setStmtError] = useState('');
  const [stmtFrom, setStmtFrom] = useState('2026-01-23');
  const [stmtTo, setStmtTo] = useState('2026-01-27');
  const [stmtType, setStmtType] = useState('ALL');

  // Modals / Drawers / Toast
  const [txnModal, setTxnModal] = useState({ open: false, type: 'CREDIT', editing: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [billPreviewTxn, setBillPreviewTxn] = useState(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
    window.clearTimeout(window.__arthaToastTimer);
    window.__arthaToastTimer = window.setTimeout(() => setToast(null), 3500);
  }, []);

  // Hash navigation sync
  useEffect(() => {
    const onHashChange = () => setActivePage(getInitialPage());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((page) => {
    setActivePage(page);
    window.location.hash = page === 'dashboard' ? '' : `#/${page}`;
  }, []);

  // Initial auth check (auto-establishes demo admin session on first open unless explicitly logged out)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await api.me();
        if (!mounted) return;
        if (res.authenticated && res.user) {
          setUser(res.user);
        } else if (sessionStorage.getItem('arthaledger_logged_out') !== '1') {
          const demo = await api.demoLogin();
          if (mounted) setUser(demo.user);
        }
      } catch {
        // Leave unauthenticated -> login screen
      } finally {
        if (mounted) setAuthReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const fetchDashboard = useCallback(async () => {
    setDashLoading(true);
    setDashError('');
    try {
      const res = await api.getDashboard();
      setDashboard(res);
    } catch (err) {
      setDashError(err.message);
    } finally {
      setDashLoading(false);
    }
  }, []);

  const fetchTransactions = useCallback(async () => {
    setTxnLoading(true);
    setTxnError('');
    try {
      const res = await api.getTransactions({ search: searchQuery, type: txnTypeFilter });
      setTxnData(res);
    } catch (err) {
      setTxnError(err.message);
    } finally {
      setTxnLoading(false);
    }
  }, [searchQuery, txnTypeFilter]);

  const fetchStatement = useCallback(async () => {
    setStmtLoading(true);
    setStmtError('');
    try {
      const res = await api.getStatement({ from: stmtFrom, to: stmtTo, type: stmtType });
      setStmtData(res);
    } catch (err) {
      setStmtError(err.message);
    } finally {
      setStmtLoading(false);
    }
  }, [stmtFrom, stmtTo, stmtType]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchDashboard(), fetchTransactions(), fetchStatement()]);
  }, [fetchDashboard, fetchTransactions, fetchStatement]);

  // Load data when signed in or when filters change
  useEffect(() => {
    if (!user) return;
    fetchDashboard();
  }, [user, fetchDashboard]);

  useEffect(() => {
    if (!user) return;
    const t = window.setTimeout(() => {
      fetchTransactions();
    }, 120);
    return () => window.clearTimeout(t);
  }, [user, fetchTransactions]);

  useEffect(() => {
    if (!user) return;
    fetchStatement();
  }, [user, fetchStatement]);

  const handleSaveTransaction = async (payload) => {
    if (payload.id) {
      await api.updateTransaction(payload.id, payload);
      showToast(`Updated ${payload.id}. All balances recalculated.`);
    } else {
      const res = await api.createTransaction(payload);
      showToast(`Added ${res.transaction.id} to ledger.`);
    }
    await refreshAll();
  };

  const handleDeleteTransaction = async (id, reason) => {
    await api.deleteTransaction(id, reason);
    showToast(`Deleted ${id} (retained in Audit Log).`);
    await refreshAll();
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    sessionStorage.setItem('arthaledger_logged_out', '1');
    setUser(null);
    setDashboard(null);
    setTxnData(null);
    setStmtData(null);
  };

  const handleLoginSuccess = (signedInUser) => {
    sessionStorage.removeItem('arthaledger_logged_out');
    setUser(signedInUser);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-surface-warm flex items-center justify-center">
        <div className="flex flex-col items-center gap-gutter-sm">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-light-primary text-light-on-primary">
            <span className="material-symbols-outlined text-[22px]">account_balance_wallet</span>
          </span>
          <span className="font-label text-label-md text-light-on-surface-variant">
            Opening ArthaLedger...
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface-warm">
      <Navbar activePage={activePage} onNavigate={navigate} user={user} onLogout={handleLogout} />

      {activePage === 'dashboard' && (
        <DashboardPage
          data={dashboard}
          loading={dashLoading}
          error={dashError}
          onViewStatement={() => navigate('bank-statement')}
          onOpenAdd={(type = 'CREDIT') => setTxnModal({ open: true, type, editing: null })}
        />
      )}

      {activePage === 'transactions' && (
        <TransactionsPage
          data={txnData}
          loading={txnLoading}
          error={txnError}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          typeFilter={txnTypeFilter}
          onTypeFilterChange={setTxnTypeFilter}
          onClearFilters={() => {
            setSearchQuery('');
            setTxnTypeFilter('ALL');
          }}
          onAddCredit={() => setTxnModal({ open: true, type: 'CREDIT', editing: null })}
          onAddDebit={() => setTxnModal({ open: true, type: 'DEBIT', editing: null })}
          onEdit={(txn) => setTxnModal({ open: true, type: txn.type, editing: txn })}
          onDelete={(txn) => setDeleteTarget(txn)}
          onViewBill={(txn) => setBillPreviewTxn(txn)}
          onOpenAudit={() => setAuditOpen(true)}
        />
      )}

      {activePage === 'bank-statement' && (
        <BankStatementPage
          data={stmtData}
          loading={stmtLoading}
          error={stmtError}
          fromDate={stmtFrom}
          toDate={stmtTo}
          typeFilter={stmtType}
          onFromChange={setStmtFrom}
          onToChange={setStmtTo}
          onTypeChange={setStmtType}
          onPresetSelect={(from, to) => {
            setStmtFrom(from);
            setStmtTo(to);
          }}
          onImported={async (res) => {
            if (res?.dateRange?.from && res?.dateRange?.to) {
              const nextFrom = res.dateRange.from < stmtFrom ? res.dateRange.from : stmtFrom;
              const nextTo = res.dateRange.to > stmtTo ? res.dateRange.to : stmtTo;
              setStmtFrom(nextFrom);
              setStmtTo(nextTo);
            }
            showToast(`Statement imported: ${res.importedCount} new entries.`);
            await refreshAll();
          }}
        />
      )}

      {/* Modals & Audit Drawer */}
      <TransactionModal
        open={txnModal.open}
        initialType={txnModal.type}
        editingTxn={txnModal.editing}
        onClose={() => setTxnModal({ open: false, type: 'CREDIT', editing: null })}
        onSave={handleSaveTransaction}
      />

      <DeleteModal
        txn={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteTransaction}
      />

      <BillPreviewModal
        txn={billPreviewTxn}
        onClose={() => setBillPreviewTxn(null)}
      />

      <AuditDrawer
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        onRestored={async () => {
          showToast('Transaction restored and balances recalculated.');
          await refreshAll();
        }}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-light-inverse-surface text-light-inverse-on-surface border border-light-outline/40 shadow-lg font-body text-body-md"
        >
          <span
            className={`material-symbols-outlined text-[18px] ${
              toast.tone === 'error' ? 'text-dark-error' : 'text-[#9EE5B3]'
            }`}
          >
            {toast.tone === 'error' ? 'error' : 'check_circle'}
          </span>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

import { db, getActiveTransactions, getPrimaryAccount } from '../db.js';
import { computeLedgerBalances } from './ledger.js';

function getWebhookUrl() {
  return (process.env.GOOGLE_SHEET_WEBHOOK_URL || '').trim();
}

export function isSheetsSyncConfigured() {
  return Boolean(getWebhookUrl());
}

/**
 * Builds the full ledger snapshot sent to the Google Apps Script webhook.
 */
export function buildLedgerSnapshot() {
  const account = getPrimaryAccount();
  const activeTxns = getActiveTransactions();
  const ledger = computeLedgerBalances(account.opening_balance, activeTxns);

  const logs = db
    .prepare(
      'SELECT id, transaction_id, action, actor_name, reason, created_at FROM audit_logs ORDER BY id ASC LIMIT 500'
    )
    .all();

  return {
    action: 'SYNC_ALL',
    timestamp: new Date().toISOString(),
    account: {
      id: account.id,
      name: account.name,
      currency: account.currency,
      openingBalance: ledger.openingBalance,
      closingBalance: ledger.closingBalance,
      totalCredit: ledger.totalCredit,
      totalDebit: ledger.totalDebit,
    },
    transactions: ledger.rows.map((r) => ({
      id: r.id,
      date: r.date,
      description: r.description,
      type: r.type,
      amount: r.amount,
      balance: r.balance,
    })),
    auditLogs: logs,
  };
}

/**
 * Sends a snapshot or event to the configured Google Apps Script Web App URL.
 * Never throws unless throwOnError is true.
 */
export async function syncLedgerToGoogleSheet({ event = 'SYNC_ALL', throwOnError = false } = {}) {
  const url = getWebhookUrl();
  if (!url) {
    if (throwOnError) {
      throw new Error('GOOGLE_SHEET_WEBHOOK_URL is not configured.');
    }
    return { synced: false, reason: 'not_configured' };
  }

  const payload = {
    ...buildLedgerSnapshot(),
    event,
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timer);

    const text = await res.text().catch(() => '');
    if (!res.ok) {
      throw new Error(`Sheet webhook returned HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    return { synced: true, status: res.status, response: text.slice(0, 300) };
  } catch (err) {
    console.warn('[SheetsSync] Failed to sync ledger:', err.message);
    if (throwOnError) throw err;
    return { synced: false, reason: err.message };
  }
}

/**
 * Non-blocking fire-and-forget helper for CRUD routes.
 */
export function triggerSheetsSync(event) {
  if (!isSheetsSyncConfigured()) return;
  syncLedgerToGoogleSheet({ event, throwOnError: false }).catch(() => {});
}

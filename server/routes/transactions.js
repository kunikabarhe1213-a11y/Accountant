import { Router } from 'express';
import {
  db,
  getActiveTransactions,
  getNextTransactionIdentity,
  getPrimaryAccount,
} from '../db.js';
import { computeLedgerBalances, isValidISODate, toPaise, fromPaise } from '../utils/ledger.js';
import { triggerSheetsSync } from '../utils/sheetsSync.js';

const router = Router();

// GET /api/transactions?search=&type=ALL|CREDIT|DEBIT&includeDeleted=false
router.get('/', (req, res) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const typeFilter = String(req.query.type || 'ALL').toUpperCase();
  const includeDeleted = req.query.includeDeleted === 'true';

  const account = getPrimaryAccount();
  const activeTxns = getActiveTransactions();
  const ledger = computeLedgerBalances(account.opening_balance, activeTxns);

  // Display newest first while preserving true account running balance
  const newestFirst = [...ledger.rows].reverse();

  const filtered = newestFirst.filter((row) => {
    const typeOk = typeFilter === 'ALL' || !['CREDIT', 'DEBIT'].includes(typeFilter) || row.type === typeFilter;
    const searchOk =
      !search ||
      row.id.toLowerCase().includes(search) ||
      row.description.toLowerCase().includes(search);
    return typeOk && searchOk;
  });

  let deletedRows = [];
  if (includeDeleted) {
    deletedRows = db
      .prepare(
        `SELECT id, seq_num, account_id, date, description, type, amount, created_by, created_at, updated_at, deleted_at, delete_reason
         FROM transactions
         WHERE account_id = 'primary' AND deleted_at IS NOT NULL
         ORDER BY deleted_at DESC`
      )
      .all();
  }

  return res.json({
    summary: {
      activeCount: ledger.totalCount,
      totalCredit: ledger.totalCredit,
      totalDebit: ledger.totalDebit,
      openingBalance: ledger.openingBalance,
      closingBalance: ledger.closingBalance,
      creditCount: ledger.creditCount,
      debitCount: ledger.debitCount,
    },
    isFiltered: Boolean(search) || ['CREDIT', 'DEBIT'].includes(typeFilter),
    rows: filtered,
    deletedRows,
  });
});

// GET /api/transactions/:id
router.get('/:id', (req, res) => {
  const txn = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!txn) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }
  const history = db
    .prepare('SELECT * FROM audit_logs WHERE transaction_id = ? ORDER BY created_at DESC, id DESC')
    .all(req.params.id);
  return res.json({ transaction: txn, history });
});

// POST /api/transactions
router.post('/', (req, res) => {
  const type = String(req.body?.type || '').toUpperCase();
  const amountRaw = Number(req.body?.amount);
  const date = String(req.body?.date || '').trim();
  const description = String(req.body?.description || '').trim();

  if (!['CREDIT', 'DEBIT'].includes(type)) {
    return res.status(400).json({ error: 'Transaction type must be CREDIT or DEBIT.' });
  }
  if (!Number.isFinite(amountRaw) || amountRaw <= 0) {
    return res.status(400).json({ error: 'Enter an amount greater than zero.' });
  }
  if (!isValidISODate(date)) {
    return res.status(400).json({ error: 'Select a valid transaction date (YYYY-MM-DD).' });
  }
  if (description.length < 3 || description.length > 255) {
    return res.status(400).json({ error: 'Enter a description between 3 and 255 characters.' });
  }

  const amount = fromPaise(toPaise(amountRaw));
  const { seqNum, id } = getNextTransactionIdentity();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO transactions (
      id, seq_num, account_id, date, description, type, amount, created_by, created_at, updated_at
    ) VALUES (?, ?, 'primary', ?, ?, ?, ?, ?, ?, ?)
  `).run(id, seqNum, date, description, type, amount, req.user.id, now, now);

  db.prepare(`
    INSERT INTO audit_logs (
      transaction_id, action, actor_id, actor_name, reason, before_json, after_json, created_at
    ) VALUES (?, 'CREATE', ?, ?, ?, NULL, ?, ?)
  `).run(
    id,
    req.user.id,
    req.user.name,
    'New ledger entry added',
    JSON.stringify({ id, date, description, type, amount }),
    now
  );

  const account = getPrimaryAccount();
  const ledger = computeLedgerBalances(account.opening_balance, getActiveTransactions());
  const created = ledger.rows.find((r) => r.id === id);

  triggerSheetsSync('CREATE');

  return res.status(201).json({ transaction: created, closingBalance: ledger.closingBalance });
});

// PUT /api/transactions/:id
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!existing || existing.deleted_at) {
    return res.status(404).json({ error: 'Active transaction not found.' });
  }

  const type = String(req.body?.type || existing.type).toUpperCase();
  const amountRaw = Number(req.body?.amount ?? existing.amount);
  const date = String(req.body?.date || existing.date).trim();
  const description = String(req.body?.description ?? existing.description).trim();
  const reason = String(req.body?.reason || '').trim();

  if (!['CREDIT', 'DEBIT'].includes(type)) {
    return res.status(400).json({ error: 'Transaction type must be CREDIT or DEBIT.' });
  }
  if (!Number.isFinite(amountRaw) || amountRaw <= 0) {
    return res.status(400).json({ error: 'Enter an amount greater than zero.' });
  }
  if (!isValidISODate(date)) {
    return res.status(400).json({ error: 'Select a valid transaction date (YYYY-MM-DD).' });
  }
  if (description.length < 3 || description.length > 255) {
    return res.status(400).json({ error: 'Enter a description between 3 and 255 characters.' });
  }
  if (reason.length < 3) {
    return res.status(400).json({ error: 'Enter a reason for editing this transaction (at least 3 characters).' });
  }

  const amount = fromPaise(toPaise(amountRaw));
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE transactions
    SET type = ?, amount = ?, date = ?, description = ?, updated_at = ?
    WHERE id = ?
  `).run(type, amount, date, description, now, existing.id);

  db.prepare(`
    INSERT INTO audit_logs (
      transaction_id, action, actor_id, actor_name, reason, before_json, after_json, created_at
    ) VALUES (?, 'UPDATE', ?, ?, ?, ?, ?, ?)
  `).run(
    existing.id,
    req.user.id,
    req.user.name,
    reason,
    JSON.stringify({
      id: existing.id,
      date: existing.date,
      description: existing.description,
      type: existing.type,
      amount: existing.amount,
    }),
    JSON.stringify({ id: existing.id, date, description, type, amount }),
    now
  );

  const account = getPrimaryAccount();
  const ledger = computeLedgerBalances(account.opening_balance, getActiveTransactions());
  const updated = ledger.rows.find((r) => r.id === existing.id);

  triggerSheetsSync('UPDATE');

  return res.json({ transaction: updated, closingBalance: ledger.closingBalance });
});

// DELETE /api/transactions/:id (soft delete retained in audit history)
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!existing || existing.deleted_at) {
    return res.status(404).json({ error: 'Active transaction not found.' });
  }

  const reason = String(req.body?.reason || req.query.reason || '').trim();
  if (reason.length < 3) {
    return res.status(400).json({ error: 'Please provide a reason for deleting this entry (at least 3 characters).' });
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE transactions
    SET deleted_at = ?, delete_reason = ?, updated_at = ?
    WHERE id = ?
  `).run(now, reason, now, existing.id);

  db.prepare(`
    INSERT INTO audit_logs (
      transaction_id, action, actor_id, actor_name, reason, before_json, after_json, created_at
    ) VALUES (?, 'DELETE', ?, ?, ?, ?, NULL, ?)
  `).run(
    existing.id,
    req.user.id,
    req.user.name,
    reason,
    JSON.stringify({
      id: existing.id,
      date: existing.date,
      description: existing.description,
      type: existing.type,
      amount: existing.amount,
    }),
    now
  );

  const account = getPrimaryAccount();
  const ledger = computeLedgerBalances(account.opening_balance, getActiveTransactions());

  triggerSheetsSync('DELETE');

  return res.json({
    ok: true,
    deletedId: existing.id,
    closingBalance: ledger.closingBalance,
  });
});

// POST /api/transactions/:id/restore
router.post('/:id/restore', (req, res) => {
  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!existing || !existing.deleted_at) {
    return res.status(404).json({ error: 'Deleted transaction not found.' });
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE transactions
    SET deleted_at = NULL, delete_reason = NULL, updated_at = ?
    WHERE id = ?
  `).run(now, existing.id);

  db.prepare(`
    INSERT INTO audit_logs (
      transaction_id, action, actor_id, actor_name, reason, before_json, after_json, created_at
    ) VALUES (?, 'RESTORE', ?, ?, ?, NULL, ?, ?)
  `).run(
    existing.id,
    req.user.id,
    req.user.name,
    'Restored soft-deleted entry from audit trail',
    JSON.stringify({
      id: existing.id,
      date: existing.date,
      description: existing.description,
      type: existing.type,
      amount: existing.amount,
    }),
    now
  );

  const account = getPrimaryAccount();
  const ledger = computeLedgerBalances(account.opening_balance, getActiveTransactions());

  triggerSheetsSync('RESTORE');

  return res.json({ ok: true, closingBalance: ledger.closingBalance });
});

export default router;

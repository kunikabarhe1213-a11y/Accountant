import fs from 'node:fs';
import { Router } from 'express';
import {
  db,
  formatTransactionBill,
  getActiveTransactions,
  getNextTransactionIdentity,
  getPrimaryAccount,
} from '../db.js';
import { computeLedgerBalances, isValidISODate, toPaise, fromPaise } from '../utils/ledger.js';
import { triggerSheetsSync } from '../utils/sheetsSync.js';
import { deleteBillFile, resolveBillPath, saveBillFile } from '../utils/bills.js';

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
      row.description.toLowerCase().includes(search) ||
      (row.ref_no || '').toLowerCase().includes(search) ||
      (row.branch_code || '').toLowerCase().includes(search);
    return typeOk && searchOk;
  });

  let deletedRows = [];
  if (includeDeleted) {
    deletedRows = db
      .prepare(
        `SELECT id, seq_num, account_id, date, description, type, amount, created_by, created_at, updated_at, deleted_at, delete_reason, bill_filename, bill_mime, bill_size, bill_path
         FROM transactions
         WHERE account_id = 'primary' AND deleted_at IS NOT NULL
         ORDER BY deleted_at DESC`
      )
      .all()
      .map((row) => ({ ...row, bill: formatTransactionBill(row) }));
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
  return res.json({ transaction: { ...txn, bill: formatTransactionBill(txn) }, history });
});

// GET /api/transactions/:id/bill
router.get('/:id/bill', (req, res) => {
  const txn = db
    .prepare('SELECT id, bill_filename, bill_mime, bill_path FROM transactions WHERE id = ?')
    .get(req.params.id);
  if (!txn || !txn.bill_path) {
    return res.status(404).json({ error: 'No bill attached to this transaction.' });
  }
  const fullPath = resolveBillPath(txn.bill_path);
  if (!fullPath || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Bill file not found on disk.' });
  }
  const safeName = String(txn.bill_filename || 'bill').replace(/"/g, '');
  const isDownload = req.query.download === '1';
  res.setHeader('Content-Type', txn.bill_mime || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`
  );
  return res.sendFile(fullPath);
});

// POST /api/transactions
router.post('/', (req, res) => {
  const type = String(req.body?.type || '').toUpperCase();
  const amountRaw = Number(req.body?.amount);
  const date = String(req.body?.date || '').trim();
  const valueDate = String(req.body?.value_date || req.body?.valueDate || date).trim();
  const description = String(req.body?.description || '').trim();
  const refNo = String(req.body?.ref_no ?? req.body?.refNo ?? '').trim();
  const branchCode = String(req.body?.branch_code ?? req.body?.branchCode ?? '').trim();

  if (!['CREDIT', 'DEBIT'].includes(type)) {
    return res.status(400).json({ error: 'Transaction type must be CREDIT or DEBIT.' });
  }
  if (!Number.isFinite(amountRaw) || amountRaw <= 0) {
    return res.status(400).json({ error: 'Enter an amount greater than zero.' });
  }
  if (!isValidISODate(date)) {
    return res.status(400).json({ error: 'Select a valid transaction date (YYYY-MM-DD).' });
  }
  if (!isValidISODate(valueDate)) {
    return res.status(400).json({ error: 'Select a valid value date (YYYY-MM-DD).' });
  }
  if (description.length < 3 || description.length > 500) {
    return res.status(400).json({ error: 'Enter a description between 3 and 500 characters.' });
  }

  const amount = fromPaise(toPaise(amountRaw));
  const { seqNum, id } = getNextTransactionIdentity();
  const now = new Date().toISOString();

  let savedBill = null;
  if (req.body?.bill) {
    try {
      savedBill = saveBillFile(id, req.body.bill);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  }

  db.prepare(`
    INSERT INTO transactions (
      id, seq_num, account_id, date, value_date, description, ref_no, branch_code, type, amount, created_by, created_at, updated_at,
      bill_filename, bill_mime, bill_size, bill_path
    ) VALUES (?, ?, 'primary', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    seqNum,
    date,
    valueDate,
    description,
    refNo || null,
    branchCode || null,
    type,
    amount,
    req.user.id,
    now,
    now,
    savedBill ? savedBill.filename : null,
    savedBill ? savedBill.mimeType : null,
    savedBill ? savedBill.size : null,
    savedBill ? savedBill.storedName : null
  );

  db.prepare(`
    INSERT INTO audit_logs (
      transaction_id, action, actor_id, actor_name, reason, before_json, after_json, created_at
    ) VALUES (?, 'CREATE', ?, ?, ?, NULL, ?, ?)
  `).run(
    id,
    req.user.id,
    req.user.name,
    savedBill ? `New ${type.toLowerCase()} entry with bill (${savedBill.filename})` : 'New ledger entry added',
    JSON.stringify({ id, date, description, type, amount, billFilename: savedBill?.filename || null }),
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
  const valueDate = String(req.body?.value_date ?? req.body?.valueDate ?? existing.value_date ?? date).trim();
  const description = String(req.body?.description ?? existing.description).trim();
  const refNo = String(req.body?.ref_no ?? req.body?.refNo ?? existing.ref_no ?? '').trim();
  const branchCode = String(req.body?.branch_code ?? req.body?.branchCode ?? existing.branch_code ?? '').trim();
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
  if (!isValidISODate(valueDate)) {
    return res.status(400).json({ error: 'Select a valid value date (YYYY-MM-DD).' });
  }
  if (description.length < 3 || description.length > 500) {
    return res.status(400).json({ error: 'Enter a description between 3 and 500 characters.' });
  }
  if (reason.length < 3) {
    return res.status(400).json({ error: 'Enter a reason for editing this transaction (at least 3 characters).' });
  }

  const amount = fromPaise(toPaise(amountRaw));
  const now = new Date().toISOString();

  let billFilename = existing.bill_filename;
  let billMime = existing.bill_mime;
  let billSize = existing.bill_size;
  let billPath = existing.bill_path;
  let oldBillToDelete = null;

  if (req.body?.bill) {
    let savedBill;
    try {
      savedBill = saveBillFile(existing.id, req.body.bill);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    if (existing.bill_path) oldBillToDelete = existing.bill_path;
    billFilename = savedBill.filename;
    billMime = savedBill.mimeType;
    billSize = savedBill.size;
    billPath = savedBill.storedName;
  } else if (req.body?.removeBill && existing.bill_path) {
    oldBillToDelete = existing.bill_path;
    billFilename = null;
    billMime = null;
    billSize = null;
    billPath = null;
  }

  db.prepare(`
    UPDATE transactions
    SET type = ?, amount = ?, date = ?, value_date = ?, description = ?, ref_no = ?, branch_code = ?, updated_at = ?,
        bill_filename = ?, bill_mime = ?, bill_size = ?, bill_path = ?
    WHERE id = ?
  `).run(type, amount, date, valueDate, description, refNo || null, branchCode || null, now, billFilename, billMime, billSize, billPath, existing.id);

  if (oldBillToDelete) {
    deleteBillFile(oldBillToDelete);
  }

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
      billFilename: existing.bill_filename || null,
    }),
    JSON.stringify({ id: existing.id, date, description, type, amount, billFilename: billFilename || null }),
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

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './utils/crypto.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_DATA_DIR = process.env.VERCEL ? '/tmp' : path.join(__dirname, 'data');
if (!fs.existsSync(DEFAULT_DATA_DIR)) {
  fs.mkdirSync(DEFAULT_DATA_DIR, { recursive: true });
}

export const UPLOADS_DIR = path.join(DEFAULT_DATA_DIR, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_PATH = process.env.DB_PATH || path.join(DEFAULT_DATA_DIR, 'arthaledger.db');

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      opening_balance REAL NOT NULL DEFAULT 100000,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL DEFAULT 'Administrator',
      initials TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      seq_num INTEGER NOT NULL,
      account_id TEXT NOT NULL,
      date TEXT NOT NULL,
      description TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('CREDIT', 'DEBIT')),
      amount REAL NOT NULL CHECK (amount > 0),
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      delete_reason TEXT,
      bill_filename TEXT,
      bill_mime TEXT,
      bill_size INTEGER,
      bill_path TEXT,
      FOREIGN KEY (account_id) REFERENCES accounts(id)
    );

    CREATE INDEX IF NOT EXISTS idx_txn_account_date ON transactions(account_id, date, seq_num);
    CREATE INDEX IF NOT EXISTS idx_txn_deleted ON transactions(deleted_at);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id TEXT,
      action TEXT NOT NULL CHECK (action IN ('CREATE', 'UPDATE', 'DELETE', 'RESTORE', 'ACCOUNT_UPDATE')),
      actor_id TEXT,
      actor_name TEXT NOT NULL,
      reason TEXT,
      before_json TEXT,
      after_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS monthly_baseline (
      month_key TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      credit REAL NOT NULL DEFAULT 0,
      debit REAL NOT NULL DEFAULT 0
    );
  `);

  // Idempotent migration for existing databases missing bill columns
  const cols = new Set(db.prepare('PRAGMA table_info(transactions)').all().map((c) => c.name));
  if (!cols.has('bill_filename')) db.exec('ALTER TABLE transactions ADD COLUMN bill_filename TEXT;');
  if (!cols.has('bill_mime')) db.exec('ALTER TABLE transactions ADD COLUMN bill_mime TEXT;');
  if (!cols.has('bill_size')) db.exec('ALTER TABLE transactions ADD COLUMN bill_size INTEGER;');
  if (!cols.has('bill_path')) db.exec('ALTER TABLE transactions ADD COLUMN bill_path TEXT;');

  seedInitialData();
}

function seedInitialData() {
  const now = new Date().toISOString();

  // Seed default account
  const existingAccount = db.prepare('SELECT id FROM accounts WHERE id = ?').get('primary');
  if (!existingAccount) {
    db.prepare(`
      INSERT INTO accounts (id, name, subtitle, currency, opening_balance, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      'primary',
      'Primary Operating Account',
      'INR',
      'INR',
      100000,
      now
    );
  }

  // Seed admin user matching the Stitch design (Pavan Shimpi)
  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get('pavan@arthaledger.in');
  if (!existingUser) {
    const { salt, hash } = hashPassword('admin123');
    db.prepare(`
      INSERT INTO users (id, name, email, role, initials, password_hash, password_salt, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'user-admin',
      'Pavan Shimpi',
      'pavan@arthaledger.in',
      'Administrator',
      'PS',
      hash,
      salt,
      now
    );
  }

  // Seed Jan–Nov 2026 monthly baseline figures matching the Stitch dashboard chart
  const baselineCount = db.prepare('SELECT COUNT(*) as cnt FROM monthly_baseline').get().cnt;
  if (baselineCount === 0) {
    const baselines = [
      ['2026-01', 'Jan', 55000, 38000],
      ['2026-02', 'Feb', 62000, 41000],
      ['2026-03', 'Mar', 78000, 52000],
      ['2026-04', 'Apr', 48000, 36000],
      ['2026-05', 'May', 66000, 44000],
      ['2026-06', 'Jun', 70000, 49000],
      ['2026-07', 'Jul', 58000, 45000],
      ['2026-08', 'Aug', 74000, 42000],
      ['2026-09', 'Sep', 82000, 50000],
      ['2026-10', 'Oct', 90000, 54000],
      ['2026-11', 'Nov', 68000, 48000],
      ['2026-12', 'Dec', 0, 0],
    ];
    const insertBaseline = db.prepare(
      'INSERT INTO monthly_baseline (month_key, label, credit, debit) VALUES (?, ?, ?, ?)'
    );
    for (const row of baselines) {
      insertBaseline.run(...row);
    }
  }

  // Seed exact 10 December 2026 transactions from the Stitch design
  const txnCount = db.prepare('SELECT COUNT(*) as cnt FROM transactions').get().cnt;
  if (txnCount === 0) {
    const seedTxns = [
      [15, 'TXN-2026-000015', '2026-12-02', 'Courier & Dispatch Charges', 'DEBIT', 2500],
      [16, 'TXN-2026-000016', '2026-12-05', 'Service Income — Navaratna Mills', 'CREDIT', 25000],
      [17, 'TXN-2026-000017', '2026-12-09', 'Cloud Infrastructure — AWS', 'DEBIT', 4800],
      [18, 'TXN-2026-000018', '2026-12-12', 'Office Rent — December', 'DEBIT', 22000],
      [19, 'TXN-2026-000019', '2026-12-15', 'Consulting Fee — Kaveri Foods', 'CREDIT', 15000],
      [20, 'TXN-2026-000020', '2026-12-18', 'Internet & Fiber Lease', 'DEBIT', 1950],
      [21, 'TXN-2026-000021', '2026-12-20', 'Electricity Bill — BESCOM', 'DEBIT', 3850],
      [22, 'TXN-2026-000022', '2026-12-22', 'Annual Maintenance Retainer', 'CREDIT', 24500],
      [23, 'TXN-2026-000023', '2026-12-24', 'Office Supplies & Stationery', 'DEBIT', 2400],
      [24, 'TXN-2026-000024', '2026-12-25', 'Customer Payment — Apex Logistics', 'CREDIT', 18000],
    ];

    const insertTxn = db.prepare(`
      INSERT INTO transactions (
        id, seq_num, account_id, date, description, type, amount, created_by, created_at, updated_at
      ) VALUES (?, ?, 'primary', ?, ?, ?, ?, 'user-admin', ?, ?)
    `);

    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (
        transaction_id, action, actor_id, actor_name, reason, before_json, after_json, created_at
      ) VALUES (?, 'CREATE', 'user-admin', 'Pavan Shimpi', ?, NULL, ?, ?)
    `);

    for (const [seq, id, date, description, type, amount] of seedTxns) {
      const ts = `${date}T10:00:00.000Z`;
      insertTxn.run(id, seq, date, description, type, amount, ts, ts);
      insertAudit.run(
        id,
        'Initial ledger entry',
        JSON.stringify({ id, date, description, type, amount }),
        ts
      );
    }
  }
}

export function getNextTransactionIdentity() {
  const row = db.prepare('SELECT COALESCE(MAX(seq_num), 0) as maxSeq FROM transactions').get();
  const nextSeq = Number(row.maxSeq) + 1;
  const year = '2026';
  const id = `TXN-${year}-${String(nextSeq).padStart(6, '0')}`;
  return { seqNum: nextSeq, id };
}

export function getPrimaryAccount() {
  return db.prepare('SELECT * FROM accounts WHERE id = ?').get('primary');
}

export function formatTransactionBill(row) {
  if (!row || !row.bill_path) return null;
  return {
    filename: row.bill_filename || 'bill',
    mimeType: row.bill_mime || 'application/octet-stream',
    size: Number(row.bill_size) || 0,
    url: `/api/transactions/${encodeURIComponent(row.id)}/bill`,
  };
}

export function getActiveTransactions() {
  return db
    .prepare(
      `SELECT id, seq_num, account_id, date, description, type, amount, created_by, created_at, updated_at, deleted_at, delete_reason, bill_filename, bill_mime, bill_size, bill_path
       FROM transactions
       WHERE account_id = 'primary' AND deleted_at IS NULL
       ORDER BY date ASC, seq_num ASC, id ASC`
    )
    .all()
    .map((row) => ({
      id: row.id,
      seq_num: row.seq_num,
      account_id: row.account_id,
      date: row.date,
      description: row.description,
      type: row.type,
      amount: row.amount,
      created_by: row.created_by,
      created_at: row.created_at,
      updated_at: row.updated_at,
      deleted_at: row.deleted_at,
      delete_reason: row.delete_reason,
      bill: formatTransactionBill(row),
    }));
}

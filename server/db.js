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
      value_date TEXT,
      description TEXT NOT NULL,
      ref_no TEXT,
      branch_code TEXT,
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

  // Idempotent migration for existing databases missing bill or statement columns
  const cols = new Set(db.prepare('PRAGMA table_info(transactions)').all().map((c) => c.name));
  if (!cols.has('value_date')) db.exec('ALTER TABLE transactions ADD COLUMN value_date TEXT;');
  if (!cols.has('ref_no')) db.exec('ALTER TABLE transactions ADD COLUMN ref_no TEXT;');
  if (!cols.has('branch_code')) db.exec('ALTER TABLE transactions ADD COLUMN branch_code TEXT;');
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
      82060.61,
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

  // Seed Jan–Dec 2026 monthly baseline figures (Jan = 0 so live statement transactions aren't double-counted)
  const baselineCount = db.prepare('SELECT COUNT(*) as cnt FROM monthly_baseline').get().cnt;
  if (baselineCount === 0) {
    const baselines = [
      ['2026-01', 'Jan', 0, 0],
      ['2026-02', 'Feb', 0, 0],
      ['2026-03', 'Mar', 0, 0],
      ['2026-04', 'Apr', 0, 0],
      ['2026-05', 'May', 0, 0],
      ['2026-06', 'Jun', 0, 0],
      ['2026-07', 'Jul', 0, 0],
      ['2026-08', 'Aug', 0, 0],
      ['2026-09', 'Sep', 0, 0],
      ['2026-10', 'Oct', 0, 0],
      ['2026-11', 'Nov', 0, 0],
      ['2026-12', 'Dec', 0, 0],
    ];
    const insertBaseline = db.prepare(
      'INSERT INTO monthly_baseline (month_key, label, credit, debit) VALUES (?, ?, ?, ?)'
    );
    for (const row of baselines) {
      insertBaseline.run(...row);
    }
  }

  // Seed exact 18 transactions from the bank statement screenshot (23/01/2026 – 27/01/2026)
  // Opening balance: 82,060.61 | Total Debits: 48,951.56 | Total Credits: 43,933.83 | Closing: 77,042.88
  const txnCount = db.prepare('SELECT COUNT(*) as cnt FROM transactions').get().cnt;
  if (txnCount === 0) {
    const seedTxns = [
      [1, 'TXN-2026-000001', '2026-01-23', '2026-01-23', 'TO TRANSFER-\nUPI/DR/100401893500/DEEPAK T/NA/8233234516/WHATSAP-', 'TRANSFER TO\n4897694162092 /', '20800', 'DEBIT', 5000.00],
      [2, 'TXN-2026-000002', '2026-01-23', '2026-01-23', 'CHEQUE WDL-\nCHEQUE TRANSFER TO- 741429', 'TRANSFER FROM\n44262645943\nMr. Gaurav Madhukar Sh /\n741429', '20800', 'DEBIT', 8300.00],
      [3, 'TXN-2026-000003', '2026-01-23', '2026-01-23', 'TO TRANSFER-\nINB-', '114248342105CHV9397403\nTRANSFER TO\n4599234162099 /', '99922', 'DEBIT', 3444.46],
      [4, 'TXN-2026-000004', '2026-01-24', '2026-01-24', 'TO TRANSFER-\nINB-', '60124700244352122881CHV9406668\nTRANSFER TO\n4694624162094 /', '99922', 'DEBIT', 282.45],
      [5, 'TXN-2026-000005', '2026-01-24', '2026-01-24', 'TO TRANSFER-\nUPI/DR/100402994753/95791422/NA/9579142223/TrainTi-', 'TRANSFER TO\n4897695162091 /', '20800', 'DEBIT', 3500.00],
      [6, 'TXN-2026-000006', '2026-01-24', '2026-01-24', 'BY TRANSFER-\nUPI/CR/857587080548/SUMAGO I/HDFC/gorade.son/KV tr-', 'TRANSFER FROM\n4897737162096 /', '1', 'CREDIT', 20000.00],
      [7, 'TXN-2026-000007', '2026-01-24', '2026-01-24', 'TO TRANSFER-\nINB-', 'S7j4rEI1ZI0XUDCHV9474089\nTRANSFER TO\n4899787162092 /', '99922', 'DEBIT', 8933.83],
      [8, 'TXN-2026-000008', '2026-01-24', '2026-01-24', 'TO TRANSFER-\nUPI/DR/100403595818/sumitbha/NA/sumitbhaga/TABLES A-', 'TRANSFER TO\n4897695162091 /', '20800', 'DEBIT', 650.00],
      [9, 'TXN-2026-000009', '2026-01-24', '2026-01-24', 'TO TRANSFER-\nIMPS/602419526777/MAHB-xx544-/-', 'TRANSFER TO\n4698296162094 /', '20800', 'DEBIT', 300.00],
      [10, 'TXN-2026-000010', '2026-01-24', '2026-01-24', 'TO TRANSFER-\nUPI/DR/100403887024/TUSHAR /NA/9717668471/MetaAds-', 'TRANSFER TO\n4897695162091 /', '20800', 'DEBIT', 3000.00],
      [11, 'TXN-2026-000011', '2026-01-25', '2026-01-25', 'TO TRANSFER-\nUPI/DR/100404394666/MAHESH N/NA/surve.mahe/INFLUEN-', 'TRANSFER TO\n4897696162090 /', '20800', 'DEBIT', 7000.00],
      [12, 'TXN-2026-000012', '2026-01-25', '2026-01-25', 'TO TRANSFER-\nUPI/DR/100404887706/Sakshi S/NA/8459363375/INFLUEN-', 'TRANSFER TO\n4897696162090 /', '20800', 'DEBIT', 1000.00],
      [13, 'TXN-2026-000013', '2026-01-25', '2026-01-25', 'TO TRANSFER-\nUPI/DR/100404891347/VIKRAM S/NA/itsmevikrm/INFLUEN-', 'TRANSFER TO\n4897696162090 /', '20800', 'DEBIT', 5000.00],
      [14, 'TXN-2026-000014', '2026-01-26', '2026-01-26', 'TO TRANSFER-\nUPI/DR/100405935203/Q5627760/NA/q562776071/Miscell-', 'TRANSFER TO\n4897690162095 /', '20800', 'DEBIT', 180.00],
      [15, 'TXN-2026-000015', '2026-01-27', '2026-01-27', 'TO TRANSFER-\nIMPS/602707917481/AIRP-xx181-/Travelmi-', 'TRANSFER TO\n4698288162094 /', '20800', 'DEBIT', 1300.00],
      [16, 'TXN-2026-000016', '2026-01-27', '2026-01-27', 'TO TRANSFER-\nINB BILL_RMKVS Payments-', 'CSBIQKC19MRA97CHV9558939\nTRANSFER TO\n3199590162094 /', '99922', 'DEBIT', 1060.82],
      [17, 'TXN-2026-000017', '2026-01-27', '2026-01-27', 'BY TRANSFER-\nUPI/CR/602714251611/J T KARA/KKBK/7262002211/NA-', 'TRANSFER FROM\n4897733162090 /', '20800', 'CREDIT', 15000.00],
      [18, 'TXN-2026-000018', '2026-01-27', '2026-01-27', 'BY TRANSFER-\nINB Refund of CHV9474089-', 'S7j4rEI1ZI0XUD1CXA3340801\nTRANSFER FROM\n4899799162098 /', '99922', 'CREDIT', 8933.83],
    ];

    const insertTxn = db.prepare(`
      INSERT INTO transactions (
        id, seq_num, account_id, date, value_date, description, ref_no, branch_code, type, amount, created_by, created_at, updated_at
      ) VALUES (?, ?, 'primary', ?, ?, ?, ?, ?, ?, ?, 'user-admin', ?, ?)
    `);

    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (
        transaction_id, action, actor_id, actor_name, reason, before_json, after_json, created_at
      ) VALUES (?, 'CREATE', 'user-admin', 'Pavan Shimpi', ?, NULL, ?, ?)
    `);

    for (const [seq, id, date, valueDate, description, refNo, branchCode, type, amount] of seedTxns) {
      const ts = `${date}T10:${String(seq).padStart(2, '0')}:00.000Z`;
      insertTxn.run(id, seq, date, valueDate, description, refNo, branchCode, type, amount, ts, ts);
      insertAudit.run(
        id,
        'Imported bank statement entry',
        JSON.stringify({ id, date, valueDate, description, refNo, branchCode, type, amount }),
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
      `SELECT id, seq_num, account_id, date, value_date, description, ref_no, branch_code, type, amount, created_by, created_at, updated_at, deleted_at, delete_reason, bill_filename, bill_mime, bill_size, bill_path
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
      value_date: row.value_date || row.date,
      description: row.description,
      ref_no: row.ref_no || '',
      branch_code: row.branch_code || '',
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

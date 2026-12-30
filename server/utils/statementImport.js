import ExcelJS from 'exceljs';
import {
  db,
  getActiveTransactions,
  getNextTransactionIdentity,
  getPrimaryAccount,
} from '../db.js';
import { fromPaise, toPaise } from './ledger.js';
import { triggerSheetsSync } from './sheetsSync.js';

/**
 * RFC-4180 CSV parser supporting quoted multi-line fields (like SBI statement exports).
 */
export function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  const clean = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

function normalizeHeader(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseAmount(raw) {
  if (raw === null || raw === undefined) return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.abs(raw) : 0;
  const cleaned = String(raw)
    .replace(/₹|INR|Rs\.?/gi, '')
    .replace(/,/g, '')
    .replace(/−/g, '-')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') return 0;
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? Math.abs(num) : 0;
}

function parseDateValue(raw) {
  if (!raw) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  if (typeof raw === 'number' && raw > 25000 && raw < 80000) {
    // Excel serial date
    const epoch = new Date(Date.UTC(1899, 11, 30));
    epoch.setUTCDate(epoch.getUTCDate() + Math.floor(raw));
    return epoch.toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  // YYYY-MM-DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  // DD MMM YYYY (e.g., 23 Jan 2026)
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return null;
}

function findColumnMap(headerRow) {
  const map = {};
  headerRow.forEach((col, idx) => {
    const key = normalizeHeader(col);
    if (!key) return;
    if (map.date === undefined && (key === 'txndate' || key === 'transactiondate' || key === 'date')) {
      map.date = idx;
    } else if (map.valueDate === undefined && (key === 'valuedate' || key === 'valdate')) {
      map.valueDate = idx;
    } else if (
      map.description === undefined &&
      (key === 'description' || key === 'narration' || key === 'particulars' || key === 'details')
    ) {
      map.description = idx;
    } else if (
      map.refNo === undefined &&
      (key.includes('refno') || key.includes('chequeno') || key === 'reference' || key === 'transactionid')
    ) {
      map.refNo = idx;
    } else if (map.branchCode === undefined && key.includes('branch')) {
      map.branchCode = idx;
    } else if (map.debit === undefined && (key.includes('debit') || key.includes('withdrawal'))) {
      map.debit = idx;
    } else if (map.credit === undefined && (key.includes('credit') || key.includes('deposit'))) {
      map.credit = idx;
    } else if (map.balance === undefined && key.includes('balance')) {
      map.balance = idx;
    }
  });
  return map;
}

function extractEntriesFromMatrix(matrix) {
  let headerIdx = -1;
  let colMap = null;

  for (let i = 0; i < Math.min(matrix.length, 30); i++) {
    const candidate = findColumnMap(matrix[i]);
    if (
      candidate.date !== undefined &&
      candidate.description !== undefined &&
      (candidate.debit !== undefined || candidate.credit !== undefined)
    ) {
      headerIdx = i;
      colMap = candidate;
      break;
    }
  }

  if (headerIdx === -1 || !colMap) {
    throw new Error(
      'Could not find statement headers. Expected columns like Txn Date, Description, Debit, Credit, Balance.'
    );
  }

  const parsed = [];
  let detectedOpeningBalance = null;

  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const row = matrix[i];
    if (!row || row.length === 0) continue;

    const date = parseDateValue(row[colMap.date]);
    if (!date) continue;

    const description = String(row[colMap.description] ?? '').trim();
    if (!description || /opening balance brought forward|period totals|closing balance/i.test(description)) {
      if (/opening balance/i.test(description) && colMap.balance !== undefined) {
        const ob = parseAmount(row[colMap.balance]);
        if (ob > 0 && detectedOpeningBalance === null) detectedOpeningBalance = ob;
      }
      continue;
    }

    const debit = colMap.debit !== undefined ? parseAmount(row[colMap.debit]) : 0;
    const credit = colMap.credit !== undefined ? parseAmount(row[colMap.credit]) : 0;
    if (debit <= 0 && credit <= 0) continue;

    const type = credit > 0 ? 'CREDIT' : 'DEBIT';
    const amount = fromPaise(toPaise(credit > 0 ? credit : debit));
    const valueDate =
      (colMap.valueDate !== undefined ? parseDateValue(row[colMap.valueDate]) : null) || date;
    const refNo = colMap.refNo !== undefined ? String(row[colMap.refNo] ?? '').trim() : '';
    const branchCode =
      colMap.branchCode !== undefined ? String(row[colMap.branchCode] ?? '').trim() : '';
    const rowBalance = colMap.balance !== undefined ? parseAmount(row[colMap.balance]) : 0;

    // Infer opening balance from the very first valid row if the sheet has no OPENING line
    if (detectedOpeningBalance === null && rowBalance > 0) {
      const balPaise = toPaise(rowBalance);
      const amtPaise = toPaise(amount);
      detectedOpeningBalance = fromPaise(type === 'CREDIT' ? balPaise - amtPaise : balPaise + amtPaise);
    }

    parsed.push({
      date,
      valueDate,
      description,
      refNo,
      branchCode,
      type,
      amount,
    });
  }

  if (parsed.length === 0) {
    throw new Error('No valid transaction rows found in the uploaded statement.');
  }

  return { entries: parsed, detectedOpeningBalance };
}

function cellToPrimitive(val) {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val;
  if (typeof val === 'object') {
    if ('result' in val) return val.result;
    if ('text' in val) return val.text;
    if (Array.isArray(val.richText)) return val.richText.map((p) => p.text).join('');
  }
  return val;
}

export async function parseStatementBuffer(buffer, filename) {
  const lower = String(filename || '').toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const matrix = parseCSV(buffer.toString('utf8'));
    return extractEntriesFromMatrix(matrix);
  }
  if (lower.endsWith('.xlsx')) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const sheet = wb.worksheets[0];
    if (!sheet) throw new Error('Excel workbook contains no worksheets.');
    const matrix = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const vals = [];
      for (let c = 1; c <= row.cellCount; c++) {
        vals.push(cellToPrimitive(row.getCell(c).value));
      }
      matrix.push(vals);
    });
    return extractEntriesFromMatrix(matrix);
  }
  throw new Error('Unsupported statement format. Please upload a .csv or .xlsx file.');
}

function fingerprint(entry) {
  const normDesc = String(entry.description || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const normRef = String(entry.refNo || entry.ref_no || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return `${entry.date}|${entry.type}|${toPaise(entry.amount)}|${normDesc}|${normRef}`;
}

export async function importStatementBuffer({
  buffer,
  filename,
  actor = { id: 'system-auto', name: 'Auto Importer' },
  autoSetOpening = false,
}) {
  const { entries, detectedOpeningBalance } = await parseStatementBuffer(buffer, filename);

  const existing = getActiveTransactions();
  const existingSet = new Set(existing.map(fingerprint));
  const account = getPrimaryAccount();

  const toInsert = [];
  let skippedCount = 0;

  for (const e of entries) {
    const fp = fingerprint(e);
    if (existingSet.has(fp)) {
      skippedCount += 1;
      continue;
    }
    existingSet.add(fp);
    toInsert.push(e);
  }

  const now = new Date().toISOString();
  const dates = entries.map((e) => e.date).sort();
  const fromDate = dates[0];
  const toDate = dates[dates.length - 1];

  let nextSeq = getNextTransactionIdentity().seqNum;

  db.exec('BEGIN IMMEDIATE;');
  try {
    if (autoSetOpening && detectedOpeningBalance !== null && Number.isFinite(detectedOpeningBalance)) {
      db.prepare('UPDATE accounts SET opening_balance = ?, updated_at = ? WHERE id = ?').run(
        detectedOpeningBalance,
        now,
        account.id
      );
    }

    const insertTxn = db.prepare(`
      INSERT INTO transactions (
        id, seq_num, account_id, date, value_date, description, ref_no, branch_code, type, amount, created_by, created_at, updated_at
      ) VALUES (?, ?, 'primary', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (
        transaction_id, action, actor_id, actor_name, reason, before_json, after_json, created_at
      ) VALUES (?, 'CREATE', ?, ?, ?, NULL, ?, ?)
    `);

    for (const e of toInsert) {
      const seqNum = nextSeq++;
      const year = e.date.slice(0, 4) || '2026';
      const id = `TXN-${year}-${String(seqNum).padStart(6, '0')}`;
      insertTxn.run(
        id,
        seqNum,
        e.date,
        e.valueDate,
        e.description,
        e.refNo || null,
        e.branchCode || null,
        e.type,
        e.amount,
        actor.id,
        now,
        now
      );
      insertAudit.run(
        id,
        actor.id,
        actor.name,
        `Auto-imported from statement (${filename})`,
        JSON.stringify({ id, ...e }),
        now
      );
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  if (toInsert.length > 0) {
    triggerSheetsSync('STATEMENT_IMPORT');
  }

  return {
    filename,
    parsedCount: entries.length,
    importedCount: toInsert.length,
    skippedCount,
    detectedOpeningBalance,
    dateRange: { from: fromDate, to: toDate },
  };
}

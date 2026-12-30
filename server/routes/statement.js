import { Router } from 'express';
import { getActiveTransactions, getPrimaryAccount } from '../db.js';
import { computeStatement, isValidISODate } from '../utils/ledger.js';
import { importStatementBuffer } from '../utils/statementImport.js';
import { getInboxStatus } from '../utils/statementWatcher.js';

const router = Router();

function buildStatementFromQuery(query) {
  const fromDate = isValidISODate(query.from) ? query.from : '2026-01-23';
  const toDate = isValidISODate(query.to) ? query.to : '2026-01-27';
  const filterType = String(query.type || 'ALL').toUpperCase();

  if (fromDate > toDate) {
    return { error: '"From" date cannot be after "To" date.' };
  }

  const account = getPrimaryAccount();
  const activeTxns = getActiveTransactions();
  const statement = computeStatement(account.opening_balance, activeTxns, fromDate, toDate, filterType);
  return { account, statement };
}

router.get('/', (req, res) => {
  const result = buildStatementFromQuery(req.query);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({
    account: {
      id: result.account.id,
      name: result.account.name,
      currency: result.account.currency,
    },
    ...result.statement,
  });
});

// GET /api/statement/inbox-status
router.get('/inbox-status', (_req, res) => {
  return res.json(getInboxStatus());
});

// POST /api/statement/import
router.post('/import', async (req, res) => {
  try {
    const filename = String(req.body?.filename || '').trim();
    const dataBase64 = String(req.body?.dataBase64 || '');
    const autoSetOpening = Boolean(req.body?.autoSetOpening);

    if (!filename || !dataBase64) {
      return res.status(400).json({ error: 'Statement filename and file contents are required.' });
    }

    const match = dataBase64.match(/^data:[^;]+;base64,(.+)$/s);
    const buffer = Buffer.from(match ? match[1] : dataBase64, 'base64');
    if (buffer.length === 0) {
      return res.status(400).json({ error: 'Uploaded statement file is empty.' });
    }

    const result = await importStatementBuffer({
      buffer,
      filename,
      actor: { id: req.user.id, name: req.user.name },
      autoSetOpening,
    });

    return res.status(201).json({ ok: true, ...result });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to import bank statement.' });
  }
});

export default router;

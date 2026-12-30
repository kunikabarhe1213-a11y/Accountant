import { Router } from 'express';
import { db, getPrimaryAccount } from '../db.js';
import { fromPaise, toPaise } from '../utils/ledger.js';
import { isSheetsSyncConfigured, syncLedgerToGoogleSheet } from '../utils/sheetsSync.js';

const router = Router();

router.get('/', (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const logs = db
    .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT ?')
    .all(limit)
    .map((row) => ({
      ...row,
      before: row.before_json ? JSON.parse(row.before_json) : null,
      after: row.after_json ? JSON.parse(row.after_json) : null,
    }));
  return res.json({ logs });
});

router.patch('/account', (req, res) => {
  const existing = getPrimaryAccount();
  const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  const openingRaw =
    req.body?.openingBalance !== undefined ? Number(req.body.openingBalance) : existing.opening_balance;

  if (name.length < 2) {
    return res.status(400).json({ error: 'Account name must be at least 2 characters.' });
  }
  if (!Number.isFinite(openingRaw) || openingRaw < 0) {
    return res.status(400).json({ error: 'Opening balance must be zero or greater.' });
  }

  const openingBalance = fromPaise(toPaise(openingRaw));
  const now = new Date().toISOString();

  db.prepare('UPDATE accounts SET name = ?, opening_balance = ?, updated_at = ? WHERE id = ?').run(
    name,
    openingBalance,
    now,
    'primary'
  );

  db.prepare(`
    INSERT INTO audit_logs (
      transaction_id, action, actor_id, actor_name, reason, before_json, after_json, created_at
    ) VALUES (NULL, 'ACCOUNT_UPDATE', ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id,
    req.user.name,
    String(req.body?.reason || 'Updated account configuration').trim(),
    JSON.stringify({ name: existing.name, openingBalance: existing.opening_balance }),
    JSON.stringify({ name, openingBalance }),
    now
  );

  return res.json({ account: { id: 'primary', name, openingBalance } });
});

router.get('/sync-sheet/status', (_req, res) => {
  return res.json({ configured: isSheetsSyncConfigured() });
});

router.post('/sync-sheet', async (_req, res) => {
  try {
    const result = await syncLedgerToGoogleSheet({ event: 'MANUAL_SYNC', throwOnError: true });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Failed to sync with Google Sheets.' });
  }
});

export default router;

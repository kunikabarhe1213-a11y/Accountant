import { Router } from 'express';
import { getActiveTransactions, getPrimaryAccount } from '../db.js';
import { computeStatement, isValidISODate } from '../utils/ledger.js';
import { generateExcelStatement, generatePdfStatement } from '../utils/export.js';

const router = Router();

function buildStatementFromQuery(query) {
  const fromDate = isValidISODate(query.from) ? query.from : '2026-12-01';
  const toDate = isValidISODate(query.to) ? query.to : '2026-12-26';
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

router.get('/export/excel', async (req, res, next) => {
  try {
    const result = buildStatementFromQuery(req.query);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    const buffer = await generateExcelStatement(result.statement, result.account);
    const filename = `ArthaLedger_Statement_${result.statement.fromDate}_to_${result.statement.toDate}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(buffer);
  } catch (err) {
    return next(err);
  }
});

router.get('/export/pdf', async (req, res, next) => {
  try {
    const result = buildStatementFromQuery(req.query);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    const buffer = await generatePdfStatement(result.statement, result.account);
    const filename = `ArthaLedger_Statement_${result.statement.fromDate}_to_${result.statement.toDate}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(buffer);
  } catch (err) {
    return next(err);
  }
});

export default router;

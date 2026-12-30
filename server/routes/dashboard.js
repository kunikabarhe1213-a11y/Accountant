import { Router } from 'express';
import { db, getActiveTransactions, getPrimaryAccount } from '../db.js';
import { computeLedgerBalances, fromPaise, toPaise } from '../utils/ledger.js';

const router = Router();

router.get('/', (_req, res) => {
  const account = getPrimaryAccount();
  const activeTxns = getActiveTransactions();
  const ledger = computeLedgerBalances(account.opening_balance, activeTxns);

  const outflowRatio =
    ledger.totalCredit > 0 ? Math.min(999, (ledger.totalDebit / ledger.totalCredit) * 100) : ledger.totalDebit > 0 ? 100 : 0;

  // Build 12-month chart combining baseline history + live ledger entries
  const baselines = db
    .prepare('SELECT month_key, label, credit, debit FROM monthly_baseline ORDER BY month_key ASC')
    .all();

  const liveByMonth = new Map();
  for (const row of ledger.rows) {
    const monthKey = row.date.slice(0, 7);
    if (!liveByMonth.has(monthKey)) {
      liveByMonth.set(monthKey, { creditPaise: 0, debitPaise: 0 });
    }
    const bucket = liveByMonth.get(monthKey);
    if (row.type === 'CREDIT') bucket.creditPaise += toPaise(row.amount);
    else bucket.debitPaise += toPaise(row.amount);
  }

  const monthlyOverview = baselines.map((b) => {
    const live = liveByMonth.get(b.month_key) || { creditPaise: 0, debitPaise: 0 };
    return {
      monthKey: b.month_key,
      label: b.label,
      credit: fromPaise(toPaise(b.credit) + live.creditPaise),
      debit: fromPaise(toPaise(b.debit) + live.debitPaise),
      isCurrent: b.month_key === '2026-12',
    };
  });

  // Latest 10 active entries, newest first, preserving true running account balance
  const recentTransactions = [...ledger.rows].reverse().slice(0, 10);

  return res.json({
    account: {
      id: account.id,
      name: account.name,
      subtitle: account.subtitle,
      currency: account.currency,
      openingBalance: ledger.openingBalance,
    },
    summary: {
      openingBalance: ledger.openingBalance,
      availableBalance: ledger.closingBalance,
      totalCredit: ledger.totalCredit,
      totalDebit: ledger.totalDebit,
      creditCount: ledger.creditCount,
      debitCount: ledger.debitCount,
      totalCount: ledger.totalCount,
      netCashflow: ledger.netCashflow,
      outflowPercent: Number(outflowRatio.toFixed(1)),
    },
    monthlyOverview,
    recentTransactions,
  });
});

export default router;

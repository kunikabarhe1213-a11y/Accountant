export function toPaise(amount) {
  return Math.round(Number(amount) * 100);
}

export function fromPaise(paise) {
  return Number((paise / 100).toFixed(2));
}

export function formatINR(num) {
  const value = Number(num) || 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
}

export function formatSignedINR(num, type) {
  if (type === 'CREDIT') return '+₹' + formatINR(num);
  if (type === 'DEBIT') return '−₹' + formatINR(num);
  return '₹' + formatINR(num);
}

export function formatDateDDMMYYYY(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : iso;
}

export function isValidISODate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

function compareChronological(a, b) {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  const seqA = Number(a.seq_num ?? 0);
  const seqB = Number(b.seq_num ?? 0);
  if (seqA !== seqB) return seqA - seqB;
  return String(a.id).localeCompare(String(b.id));
}

/**
 * Computes exact running balance using integer paise to prevent float drift.
 * Input transactions must be active (deleted_at IS NULL).
 * Returns rows sorted chronologically ASC, totals, and closing balance.
 */
export function computeLedgerBalances(openingBalance, transactions) {
  const sorted = [...transactions].sort(compareChronological);
  let runningPaise = toPaise(openingBalance);
  let totalCreditPaise = 0;
  let totalDebitPaise = 0;
  let creditCount = 0;
  let debitCount = 0;

  const rows = sorted.map((t) => {
    const amtPaise = toPaise(t.amount);
    if (t.type === 'CREDIT') {
      runningPaise += amtPaise;
      totalCreditPaise += amtPaise;
      creditCount += 1;
    } else {
      runningPaise -= amtPaise;
      totalDebitPaise += amtPaise;
      debitCount += 1;
    }
    return {
      ...t,
      amount: fromPaise(amtPaise),
      balance: fromPaise(runningPaise),
    };
  });

  return {
    rows,
    openingBalance: fromPaise(toPaise(openingBalance)),
    totalCredit: fromPaise(totalCreditPaise),
    totalDebit: fromPaise(totalDebitPaise),
    netCashflow: fromPaise(totalCreditPaise - totalDebitPaise),
    closingBalance: fromPaise(runningPaise),
    creditCount,
    debitCount,
    totalCount: rows.length,
  };
}

/**
 * Computes an official bank statement for [fromDate, toDate] inclusive.
 * Opening balance brought forward includes ALL active transactions prior to fromDate.
 * Period totals reflect all active transactions within [fromDate, toDate].
 * Filter type (`ALL` | `CREDIT` | `DEBIT`) filters displayed rows while preserving true running balances.
 */
export function computeStatement(openingBalance, transactions, fromDate, toDate, filterType = 'ALL') {
  const sorted = [...transactions].sort(compareChronological);
  let periodOpeningPaise = toPaise(openingBalance);
  const inRange = [];

  for (const t of sorted) {
    const amtPaise = toPaise(t.amount);
    if (t.date < fromDate) {
      periodOpeningPaise += t.type === 'CREDIT' ? amtPaise : -amtPaise;
    } else if (t.date <= toDate) {
      inRange.push(t);
    }
  }

  let runningPaise = periodOpeningPaise;
  let periodCreditPaise = 0;
  let periodDebitPaise = 0;
  let creditCount = 0;
  let debitCount = 0;

  const withBalance = inRange.map((t) => {
    const amtPaise = toPaise(t.amount);
    if (t.type === 'CREDIT') {
      runningPaise += amtPaise;
      periodCreditPaise += amtPaise;
      creditCount += 1;
    } else {
      runningPaise -= amtPaise;
      periodDebitPaise += amtPaise;
      debitCount += 1;
    }
    return {
      ...t,
      amount: fromPaise(amtPaise),
      balance: fromPaise(runningPaise),
    };
  });

  const normalizedFilter = ['CREDIT', 'DEBIT'].includes(filterType) ? filterType : 'ALL';
  const visibleRows = withBalance.filter((t) => normalizedFilter === 'ALL' || t.type === normalizedFilter);

  return {
    fromDate,
    toDate,
    filterType: normalizedFilter,
    openingBalance: fromPaise(periodOpeningPaise),
    periodCredit: fromPaise(periodCreditPaise),
    periodDebit: fromPaise(periodDebitPaise),
    closingBalance: fromPaise(runningPaise),
    creditCount,
    debitCount,
    totalInRange: withBalance.length,
    rows: visibleRows,
  };
}

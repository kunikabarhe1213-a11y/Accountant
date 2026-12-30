# ArthaLedger — Private Ledger

A full-stack dynamic accounting management web application built from the uploaded Stitch design system (**warm cream / espresso / terracotta** palette with **Manrope**, **Instrument Sans**, and **Source Code Pro** typography).

## Features

- **Dashboard (`Financial Overview`)**: Asymmetric Hero Balance Plaque (Available Balance, Opening, Credits count & total, Debits count & total), Credit vs Debit outflow comparison bars, dynamic 12-month bar chart with hover tooltips, and the latest 10 active transactions with true running balances.
- **Transactions (`Ledger Register`)**: Live search by Transaction ID or description, type filter (`All` / `Credit` / `Debit`), Add Credit/Debit modal, Edit modal requiring an audit reason, Soft-Delete modal requiring a reason (retains record and recalculates all running balances automatically), and an **Audit Log & Recovery** drawer with one-click Restore.
- **Bank Statement (`Official Statement`)**: Date range (`From` / `To`), quick period presets (`Dec 2026`, `7 Days`, `1–15 Dec`), entry type filter (`All` / `Credit` / `Debit`), chronological ledger starting with **Opening Balance Brought Forward**, Period Totals & Closing Balance footer, and real server-generated **Excel (`.xlsx`)** and **PDF (`.pdf`)** downloads.
- **Authentication**: Scrypt password hashing with HTTP-only session cookies (`POST /api/auth/login`, `/logout`, `/me`, `/demo`). Opens directly into the seeded Primary Operating Account (`Pavan Shimpi / Administrator`). Signing out transitions to the login screen (`pavan@arthaledger.in` / `admin123`).
- **Database**: Built-in `node:sqlite` (`server/data/arthaledger.db`) with integer-paise arithmetic in the ledger engine so there is zero floating-point drift.

## Project Structure

```
accountant/
├── package.json
├── tailwind.config.js
├── postcss.config.js
├── vite.config.js
├── server/
│   ├── index.js                 # Express 5 server + static dist hosting
│   ├── db.js                    # SQLite schema & seed data (10 Dec 2026 entries)
│   ├── middleware/auth.js       # Session cookies & requireAuth guard
│   ├── utils/
│   │   ├── crypto.js            # scrypt password hashing & tokens
│   │   ├── ledger.js            # Integer-paise running balance & statement engine
│   │   └── export.js            # Excel (.xlsx) & PDF (.pdf) generators
│   └── routes/
│       ├── auth.js
│       ├── dashboard.js
│       ├── transactions.js
│       ├── statement.js
│       └── audit.js
└── client/
    ├── index.html
    └── src/
        ├── main.jsx
        ├── index.css
        ├── api.js
        ├── utils/format.js
        ├── App.jsx
        ├── components/
        │   ├── Navbar.jsx
        │   ├── TransactionModal.jsx
        │   ├── DeleteModal.jsx
        │   └── AuditDrawer.jsx
        └── pages/
            ├── LoginPage.jsx
            ├── DashboardPage.jsx
            ├── TransactionsPage.jsx
            └── BankStatementPage.jsx
```

## Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Development (API on :4000 + Vite HMR on :5173)
npm run dev

# 3. Production build & single-server start (:4000)
npm run build
npm start
```

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/auth/me` | Current session user |
| `POST` | `/api/auth/login` | Sign in with email & password |
| `POST` | `/api/auth/demo` | Start demo admin session |
| `POST` | `/api/auth/logout` | Destroy session |
| `GET` | `/api/dashboard` | Summary KPIs, 12-month chart, latest 10 rows |
| `GET` | `/api/transactions` | Search, filter (`ALL`/`CREDIT`/`DEBIT`), list entries |
| `GET` | `/api/transactions/:id` | Single entry + audit history |
| `POST` | `/api/transactions` | Create Credit/Debit transaction |
| `PUT` | `/api/transactions/:id` | Edit transaction (requires `reason`) |
| `DELETE` | `/api/transactions/:id` | Soft-delete transaction (requires `reason`) |
| `POST` | `/api/transactions/:id/restore` | Restore soft-deleted entry |
| `GET` | `/api/statement` | Official bank statement for `from`..`to` |
| `GET` | `/api/statement/export/excel` | Download `.xlsx` statement |
| `GET` | `/api/statement/export/pdf` | Download `.pdf` statement |
| `GET` | `/api/audit` | Audit trail activity log |
| `PATCH` | `/api/audit/account` | Update account name / opening balance |

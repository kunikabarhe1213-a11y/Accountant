import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initDatabase } from './db.js';
import { requireAuth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import transactionsRoutes from './routes/transactions.js';
import statementRoutes from './routes/statement.js';
import auditRoutes from './routes/audit.js';
import { startStatementWatcher } from './utils/statementWatcher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lightweight zero-dependency .env loader for local runs
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
}

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(express.json({ limit: '10mb' }));

// Lightweight security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ArthaLedger API', timestamp: new Date().toISOString() });
});

// Public auth routes
app.use('/api/auth', authRoutes);

// Protected accounting routes
app.use('/api/dashboard', requireAuth, dashboardRoutes);
app.use('/api/transactions', requireAuth, transactionsRoutes);
app.use('/api/statement', requireAuth, statementRoutes);
app.use('/api/audit', requireAuth, auditRoutes);

// Serve built React frontend in local production
if (!process.env.VERCEL) {
  const clientDist = path.join(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }
}

// 404 handler for unknown API routes
app.use('/api/{*splat}', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[ArthaLedger Error]', err);
  res.status(500).json({ error: err.message || 'Internal server error.' });
});

if (!process.env.VERCEL) {
  startStatementWatcher();
  app.listen(PORT, () => {
    console.log(`ArthaLedger API running at http://localhost:${PORT}`);
  });
}

export default app;

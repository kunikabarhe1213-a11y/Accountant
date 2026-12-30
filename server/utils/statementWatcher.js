import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { importStatementBuffer } from './statementImport.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const INBOX_DIR = path.join(__dirname, '..', 'data', 'statement-inbox');
const PROCESSED_DIR = path.join(INBOX_DIR, 'processed');
const FAILED_DIR = path.join(INBOX_DIR, 'failed');

let watcherTimer = null;
let lastImportStatus = null;

export function getInboxStatus() {
  return {
    enabled: !process.env.VERCEL,
    inboxPath: INBOX_DIR,
    lastImport: lastImportStatus,
  };
}

function ensureDirs() {
  for (const dir of [INBOX_DIR, PROCESSED_DIR, FAILED_DIR]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
}

async function scanInboxOnce() {
  let entries;
  try {
    entries = fs.readdirSync(INBOX_DIR, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const lower = entry.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx')) continue;

    const fullPath = path.join(INBOX_DIR, entry.name);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');

    try {
      const buffer = fs.readFileSync(fullPath);
      const result = await importStatementBuffer({
        buffer,
        filename: entry.name,
        actor: { id: 'system-inbox', name: 'Auto Statement Inbox' },
        autoSetOpening: false,
      });
      lastImportStatus = { ok: true, at: new Date().toISOString(), ...result };
      fs.renameSync(fullPath, path.join(PROCESSED_DIR, `${stamp}_${entry.name}`));
      console.log(
        `[StatementInbox] Auto-imported ${result.importedCount} entries (${result.skippedCount} skipped) from ${entry.name}`
      );
    } catch (err) {
      lastImportStatus = {
        ok: false,
        at: new Date().toISOString(),
        filename: entry.name,
        error: err.message,
      };
      try {
        fs.renameSync(fullPath, path.join(FAILED_DIR, `${stamp}_${entry.name}`));
        fs.writeFileSync(path.join(FAILED_DIR, `${stamp}_${entry.name}.error.txt`), err.message);
      } catch {
        // Ignore move errors
      }
      console.warn(`[StatementInbox] Failed to import ${entry.name}: ${err.message}`);
    }
  }
}

export function startStatementWatcher(intervalMs = 4000) {
  if (process.env.VERCEL || watcherTimer) return;
  ensureDirs();
  scanInboxOnce().catch(() => {});
  watcherTimer = setInterval(() => {
    scanInboxOnce().catch(() => {});
  }, intervalMs);
  if (watcherTimer.unref) watcherTimer.unref();
  console.log(`[StatementInbox] Watching ${INBOX_DIR} for .csv / .xlsx statements`);
}

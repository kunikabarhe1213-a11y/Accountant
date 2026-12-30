import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { UPLOADS_DIR } from '../db.js';

export const ALLOWED_BILL_TYPES = new Map([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
  ['application/pdf', '.pdf'],
]);

export const MAX_BILL_BYTES = 5 * 1024 * 1024; // 5 MB

export function sanitizeOriginalFilename(name) {
  const base = path.basename(String(name || 'bill')).replace(/[^\w.\- ()]/g, '_').trim();
  return base.slice(0, 120) || 'bill';
}

export function saveBillFile(txnId, billPayload) {
  if (!billPayload || typeof billPayload !== 'object') {
    throw new Error('Invalid bill attachment payload.');
  }

  const rawData = String(billPayload.dataBase64 || '');
  let mimeType = String(billPayload.mimeType || '').toLowerCase();
  let base64Body = rawData;

  const dataUrlMatch = rawData.match(/^data:([^;]+);base64,(.+)$/s);
  if (dataUrlMatch) {
    if (!mimeType) mimeType = dataUrlMatch[1].toLowerCase();
    base64Body = dataUrlMatch[2];
  }

  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';

  const ext = ALLOWED_BILL_TYPES.get(mimeType);
  if (!ext) {
    throw new Error('Only PDF, PNG, JPG, or WEBP bills are supported.');
  }

  if (!base64Body) {
    throw new Error('Uploaded bill file is empty.');
  }

  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0) {
    throw new Error('Uploaded bill file is empty.');
  }
  if (buffer.length > MAX_BILL_BYTES) {
    throw new Error('Bill file must be 5 MB or smaller.');
  }

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  const safeTxn = String(txnId).replace(/[^A-Za-z0-9_-]/g, '');
  const storedName = `${safeTxn}_${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(UPLOADS_DIR, storedName);
  fs.writeFileSync(fullPath, buffer);

  return {
    filename: sanitizeOriginalFilename(billPayload.filename || `bill${ext}`),
    mimeType,
    size: buffer.length,
    storedName,
  };
}

export function resolveBillPath(storedName) {
  if (!storedName) return null;
  const safeName = path.basename(String(storedName));
  return path.join(UPLOADS_DIR, safeName);
}

export function deleteBillFile(storedName) {
  const fullPath = resolveBillPath(storedName);
  if (!fullPath) return;
  try {
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  } catch (err) {
    console.warn('[Bills] Failed to delete old bill file:', err.message);
  }
}

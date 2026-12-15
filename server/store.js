// Tiny JSON-file store for tolls + receipts (data/tolls.json, gitignored).
// Fine for a single-process demo; swap for a real DB in production.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'data');
const dbPath = path.join(dataDir, 'tolls.json');

let db = { tolls: [] };
if (fs.existsSync(dbPath)) {
  try {
    db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    if (!Array.isArray(db.tolls)) db = { tolls: [] };
  } catch {
    db = { tolls: [] };
  }
}

function save() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

export function listTolls() {
  return db.tolls;
}

export function getToll(id) {
  return db.tolls.find((t) => t.id === id) || null;
}

export function createToll({ title, url, price, payee, currency }) {
  const toll = {
    id: crypto.randomBytes(5).toString('hex'),
    title,
    url: url || '',
    price, // string, human units of `currency` (e.g. "0.05")
    payee,
    currency, // asset label: "XLM" | "USDC"
    createdAt: new Date().toISOString(),
    attempts: 0, // unpaid 402 challenges issued
    receipts: [], // { txHash, amount, payer?, at }
  };
  db.tolls.unshift(toll);
  save();
  return toll;
}

export function recordAttempt(id) {
  const t = getToll(id);
  if (t) {
    t.attempts += 1;
    save();
  }
}

export function recordReceipt(id, receipt) {
  const t = getToll(id);
  if (!t) return null;
  t.receipts.unshift(receipt);
  save();
  return t;
}

export function tollStats(toll) {
  const earnings = toll.receipts.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  return {
    id: toll.id,
    title: toll.title,
    url: toll.url,
    price: toll.price,
    currency: toll.currency,
    payee: toll.payee,
    createdAt: toll.createdAt,
    attempts: toll.attempts,
    calls: toll.receipts.length, // paid calls
    earnings: Number(earnings.toFixed(7)).toString(),
    receipts: toll.receipts,
  };
}

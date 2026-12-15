// Demo key management: fresh Stellar TESTNET keypairs, generated on first run
// and persisted to .env (gitignored). Secrets are never printed or returned
// by any API — only public keys leave this module.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Keypair } from '@stellar/stellar-sdk';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envPath = path.join(root, '.env');

function readEnvFile() {
  const out = {};
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) out[m[1]] = m[2].trim();
    }
  }
  return out;
}

function appendEnv(entries) {
  const lines = Object.entries(entries).map(([k, v]) => `${k}=${v}`);
  fs.appendFileSync(envPath, lines.join('\n') + '\n', { mode: 0o600 });
}

/**
 * Ensure MPP_SECRET_KEY, SELLER_SECRET and BUYER_SECRET exist.
 * Real environment variables win over .env. Missing values are generated
 * (testnet-only demo keys) and appended to .env.
 */
export function ensureKeys() {
  const file = readEnvFile();
  const get = (k) => process.env[k] || file[k];
  const generated = {};

  if (!get('MPP_SECRET_KEY')) generated.MPP_SECRET_KEY = crypto.randomBytes(32).toString('hex');
  if (!get('SELLER_SECRET')) generated.SELLER_SECRET = Keypair.random().secret();
  if (!get('BUYER_SECRET')) generated.BUYER_SECRET = Keypair.random().secret();
  if (Object.keys(generated).length) appendEnv(generated);

  const seller = Keypair.fromSecret(get('SELLER_SECRET') || generated.SELLER_SECRET);
  const buyer = Keypair.fromSecret(get('BUYER_SECRET') || generated.BUYER_SECRET);
  return {
    mppSecretKey: get('MPP_SECRET_KEY') || generated.MPP_SECRET_KEY,
    seller,
    buyer,
  };
}

const HORIZON = 'https://horizon-testnet.stellar.org';

/** Fund a testnet account via Friendbot if it does not exist yet. */
export async function ensureFunded(publicKey, label) {
  const res = await fetch(`${HORIZON}/accounts/${publicKey}`);
  if (res.ok) return { label, publicKey, funded: 'already' };
  const fb = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`);
  if (!fb.ok) throw new Error(`Friendbot funding failed for ${label}: HTTP ${fb.status}`);
  return { label, publicKey, funded: 'friendbot' };
}

export async function accountBalance(publicKey) {
  try {
    const res = await fetch(`${HORIZON}/accounts/${publicKey}`);
    if (!res.ok) return null;
    const data = await res.json();
    const native = data.balances?.find((b) => b.asset_type === 'native');
    return native ? native.balance : null;
  } catch {
    return null;
  }
}

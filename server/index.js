// Tollgate server — no-code pay-per-call tollbooth for the agent economy.
//
// Sellers create a toll (title, URL, price, payee). Anyone — human or AI
// agent — who GETs /t/:id without paying receives a real HTTP 402 Machine
// Payments Protocol (MPP) challenge; a compliant client pays via a Soroban
// SAC transfer on Stellar TESTNET (@stellar/mpp charge mode, pull) and the
// retry unlocks the gated content. No facilitator, no API keys, no accounts.
//
// Currency: testnet XLM SAC by default because Friendbot can fund a fresh
// buyer wallet automatically. Set TOLLGATE_CURRENCY=USDC to charge the
// testnet USDC SAC instead (buyer then needs a USDC trustline + Circle
// faucet funds — see README).
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Mppx, stellar, Store } from '@stellar/mpp/charge/server';
import { XLM_SAC_TESTNET, USDC_SAC_TESTNET } from '@stellar/mpp';
import { StrKey } from '@stellar/stellar-sdk';
import { ensureKeys, ensureFunded, accountBalance } from './keys.js';
import { listTolls, getToll, createToll, recordAttempt, recordReceipt, tollStats } from './store.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 4021);
const CURRENCY_LABEL = (process.env.TOLLGATE_CURRENCY || 'XLM').toUpperCase();
const CURRENCY_SAC = CURRENCY_LABEL === 'USDC' ? USDC_SAC_TESTNET : XLM_SAC_TESTNET;
// Filled in once the Soroban toll-registry contract is deployed (see README).
const REGISTRY_CONTRACT_ID = process.env.TOLLGATE_REGISTRY_CONTRACT_ID || null;

const keys = ensureKeys();
const app = express();
app.use(express.json({ limit: '64kb' }));

// One Mppx instance per payee (recipient is fixed per charge method).
// Store.memory() gives replay protection within this single process.
const mppxByPayee = new Map();
function mppxFor(payee) {
  if (!mppxByPayee.has(payee)) {
    mppxByPayee.set(
      payee,
      Mppx.create({
        secretKey: keys.mppSecretKey,
        methods: [
          stellar.charge({
            recipient: payee,
            currency: CURRENCY_SAC,
            network: 'stellar:testnet',
            store: Store.memory(),
          }),
        ],
      }),
    );
  }
  return mppxByPayee.get(payee);
}

function gatedContent(toll) {
  // Demo payload standing in for the seller's gated API/content. Tollgate
  // deliberately does NOT proxy arbitrary seller URLs in this demo (SSRF);
  // production would fetch/serve the seller's endpoint after settlement.
  return {
    unlocked: true,
    toll: toll.title,
    message: `Payment settled on Stellar testnet. This is the gated content behind "${toll.title}".`,
    sellerUrl: toll.url || null,
    data: {
      sample: 'pay-per-call dataset row',
      generatedAt: new Date().toISOString(),
      note: 'Demo payload — in production this response is the seller\u2019s API/content.',
    },
  };
}

async function sendWebResponse(res, webRes) {
  res.status(webRes.status);
  webRes.headers.forEach((value, name) => res.setHeader(name, value));
  res.send(Buffer.from(await webRes.arrayBuffer()));
}

// ---------- API ----------
app.get('/api/health', (_req, res) => res.json({ ok: true, network: 'stellar:testnet', currency: CURRENCY_LABEL }));

app.get('/api/demo', async (_req, res) => {
  res.json({
    network: 'stellar:testnet',
    currency: CURRENCY_LABEL,
    currencySac: CURRENCY_SAC,
    seller: keys.seller.publicKey(),
    buyer: keys.buyer.publicKey(),
    buyerBalanceXlm: await accountBalance(keys.buyer.publicKey()),
    registryContractId: REGISTRY_CONTRACT_ID,
  });
});

app.get('/api/tolls', (_req, res) => res.json({ tolls: listTolls().map(tollStats) }));

function handleCreateToll(req, res) {
  const { title, url, price, payee } = req.body || {};
  const priceNum = Number(price);
  if (!title || typeof title !== 'string' || title.trim().length < 2)
    return res.status(400).json({ error: 'title is required (min 2 chars)' });
  if (!Number.isFinite(priceNum) || priceNum <= 0 || priceNum > 10)
    return res.status(400).json({ error: `price must be a number > 0 and <= 10 (${CURRENCY_LABEL} per call, testnet)` });
  const payeeKey = (payee || keys.seller.publicKey()).trim();
  if (!StrKey.isValidEd25519PublicKey(payeeKey))
    return res.status(400).json({ error: 'payee must be a valid Stellar public key (G…)' });
  if (url && !/^https?:\/\//i.test(url))
    return res.status(400).json({ error: 'url must start with http:// or https://' });
  const toll = createToll({
    title: title.trim(),
    url: (url || '').trim(),
    price: priceNum.toString(),
    payee: payeeKey,
    currency: CURRENCY_LABEL,
  });
  res.status(201).json({ toll: tollStats(toll), tollUrl: `/t/${toll.id}`, pageUrl: `/toll/${toll.id}` });
}
app.post('/tolls', handleCreateToll);
app.post('/api/tolls', handleCreateToll);

app.get('/api/tolls/:id', (req, res) => {
  const toll = getToll(req.params.id);
  if (!toll) return res.status(404).json({ error: 'toll not found' });
  res.json({ toll: tollStats(toll) });
});

app.get('/api/tolls/:id/stats', (req, res) => {
  const toll = getToll(req.params.id);
  if (!toll) return res.status(404).json({ error: 'toll not found' });
  res.json(tollStats(toll));
});

// ---------- The toll itself: 402 until paid ----------
app.get('/t/:id', async (req, res) => {
  const toll = getToll(req.params.id);
  if (!toll) return res.status(404).json({ error: 'toll not found' });
  try {
    const webReq = new Request(`http://${req.headers.host || `localhost:${PORT}`}${req.originalUrl}`, {
      method: 'GET',
      headers: req.headers,
    });
    const result = await mppxFor(toll.payee).charge({
      amount: toll.price,
      // Description rides in the WWW-Authenticate header: ASCII only.
      description: `Tollgate: ${toll.title.replace(/[^\x20-\x7E]/g, '-')}`.slice(0, 120),
      externalId: toll.id,
    })(webReq);

    if (result.status === 402) {
      recordAttempt(toll.id);
      return sendWebResponse(res, result.challenge);
    }

    // Paid. Attach the MPP receipt header, extract the settlement tx hash
    // from it, record the receipt, then serve the gated content.
    const provisional = result.withReceipt(Response.json(gatedContent(toll)));
    let txHash = null;
    const receiptHeader = provisional.headers.get('payment-receipt');
    if (receiptHeader) {
      try {
        txHash = JSON.parse(Buffer.from(receiptHeader, 'base64url').toString('utf8')).reference || null;
      } catch { /* leave null; receipt header still forwarded */ }
    }
    recordReceipt(toll.id, {
      txHash,
      amount: toll.price,
      currency: toll.currency,
      at: new Date().toISOString(),
      explorer: txHash ? `https://stellar.expert/explorer/testnet/tx/${txHash}` : null,
    });
    const final = result.withReceipt(
      Response.json({ ...gatedContent(toll), receipt: { txHash, amount: toll.price, currency: toll.currency } }),
    );
    return sendWebResponse(res, final);
  } catch (err) {
    console.error('toll payment error:', err?.message || err);
    return res.status(500).json({ error: 'payment verification failed', detail: String(err?.message || err) });
  }
});

// ---------- Buyer-agent simulator ----------
let simulating = false;
app.post('/api/simulate/:id', (req, res) => {
  const toll = getToll(req.params.id);
  if (!toll) return res.status(404).json({ error: 'toll not found' });
  if (simulating) return res.status(409).json({ error: 'a buyer-agent run is already in progress' });
  simulating = true;
  const child = spawn(process.execPath, [path.join(root, 'server/buyer-agent.js'), toll.id, `http://localhost:${PORT}`], {
    cwd: root,
    env: process.env,
  });
  const transcript = [];
  let final = null;
  let buffer = '';
  const timer = setTimeout(() => child.kill('SIGKILL'), 90_000);
  child.stdout.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line);
        if ('done' in parsed) final = parsed;
        else transcript.push(parsed);
      } catch {
        transcript.push({ step: 'log', detail: line });
      }
    }
  });
  let stderr = '';
  child.stderr.on('data', (c) => (stderr += c.toString()));
  child.on('close', (code) => {
    clearTimeout(timer);
    simulating = false;
    if (!final) {
      return res.status(500).json({ error: 'buyer agent failed', code, transcript, detail: stderr.slice(-500) });
    }
    res.json({ transcript, txHash: final.txHash, status: final.status, content: final.content, stats: tollStats(getToll(toll.id)) });
  });
});

// ---------- Frontend (built by Vite into dist/) ----------
const distDir = path.join(root, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api\/|t\/|tolls).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
} else {
  app.get('/', (_req, res) =>
    res.type('text').send('Tollgate API is running. Build the frontend with `npm run build`, or use `npm run demo`.'),
  );
}

async function main() {
  // Fund demo wallets on testnet (no-op if already funded). Payees that
  // sellers type in themselves are their own responsibility.
  for (const [label, kp] of [['seller', keys.seller], ['buyer', keys.buyer]]) {
    try {
      const r = await ensureFunded(kp.publicKey(), label);
      console.log(`${label}: ${kp.publicKey()} (${r.funded})`);
    } catch (err) {
      console.warn(`warning: could not fund ${label} wallet: ${err.message}`);
    }
  }
  if (listTolls().length === 0) {
    const demo = createToll({
      title: 'Lagos traffic dataset — per-call API',
      url: 'https://example.com/lagos-traffic',
      price: '0.05',
      payee: keys.seller.publicKey(),
      currency: CURRENCY_LABEL,
    });
    console.log(`seeded demo toll: /t/${demo.id} (page /toll/${demo.id})`);
  }
  app.listen(PORT, () => {
    console.log(`Tollgate listening on http://localhost:${PORT}  (Stellar testnet, ${CURRENCY_LABEL} SAC ${CURRENCY_SAC})`);
  });
}
main();

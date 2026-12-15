// Buyer-agent simulator: an autonomous agent that hits a toll, receives the
// HTTP 402 MPP challenge, pays on Stellar testnet, and unlocks the content.
//
// Runs as its own process (spawned by POST /api/simulate/:id, or directly:
//   npm run buyer -- <tollId> [baseUrl]
// ) so the mppx client's global-fetch polyfill never touches the server.
//
// Emits one JSON object per line on stdout: transcript steps, then a final
// { done: true, txHash, status, content } line. The buyer secret is read
// from .env (see keys.js) and never printed.
import { Mppx, stellar } from '@stellar/mpp/charge/client';
import { ensureKeys, ensureFunded } from './keys.js';

const tollId = process.argv[2];
const baseUrl = (process.argv[3] || 'http://localhost:4021').replace(/\/$/, '');
if (!tollId) {
  console.error('usage: node server/buyer-agent.js <tollId> [baseUrl]');
  process.exit(2);
}
const url = `${baseUrl}/t/${tollId}`;
const log = (step, detail) => console.log(JSON.stringify({ step, detail }));

const { buyer } = ensureKeys();
log('buyer', `Buyer agent wallet (testnet): ${buyer.publicKey()}`);
const funding = await ensureFunded(buyer.publicKey(), 'buyer');
log('funding', funding.funded === 'friendbot' ? 'Funded via Friendbot (testnet XLM)' : 'Wallet already funded on testnet');

// 1. Plain request — expect the 402 MPP challenge.
log('request', `GET ${url}  (no payment credential)`);
const unpaid = await fetch(url, { headers: { accept: 'application/json' } });
const challengeHeader = unpaid.headers.get('www-authenticate') || '';
log('challenge', `HTTP ${unpaid.status} Payment Required`);
if (challengeHeader) log('challenge', `WWW-Authenticate: ${challengeHeader.slice(0, 220)}${challengeHeader.length > 220 ? '…' : ''}`);
if (unpaid.status !== 402) {
  log('error', `Expected 402, got ${unpaid.status}. Is the toll id correct and the server running?`);
  console.log(JSON.stringify({ done: false, status: unpaid.status }));
  process.exit(1);
}

// 2. Install the MPP client: fetch now answers 402 challenges by signing a
//    Soroban SAC transfer on Stellar testnet and retrying with the credential.
Mppx.create({
  methods: [
    stellar.charge({
      keypair: buyer,
      mode: 'pull',
      onProgress: (event) => {
        if (event.type === 'challenge') log('pay', `Challenge parsed: pay ${event.amount} of SAC ${event.currency} to ${event.recipient}`);
        else if (event.type === 'signing') log('pay', 'Signing Soroban SAC transfer authorization…');
        else if (event.type === 'signed') log('pay', 'Signed. Retrying request with MPP credential — server verifies + broadcasts on testnet…');
        else log('pay', `MPP client event: ${event.type}${event.hash ? ` ${event.hash}` : ''}`);
      },
    }),
  ],
});

log('request', `GET ${url}  (MPP client armed — will pay on 402)`);
const paid = await fetch(url, { headers: { accept: 'application/json' } });
const bodyText = await paid.text();
let content = null;
try { content = JSON.parse(bodyText); } catch { content = { raw: bodyText.slice(0, 500) }; }

let txHash = content?.receipt?.txHash || null;
const receiptHeader = paid.headers.get('payment-receipt');
if (!txHash && receiptHeader) {
  try {
    const receipt = JSON.parse(Buffer.from(receiptHeader, 'base64url').toString('utf8'));
    txHash = receipt.reference || null;
  } catch { /* receipt header not JSON-decodable; content receipt already checked */ }
}

log('result', `HTTP ${paid.status} — content ${paid.status === 200 ? 'UNLOCKED' : 'still locked'}`);
if (txHash) log('result', `Settlement tx: ${txHash}`);
console.log(JSON.stringify({ done: paid.status === 200, status: paid.status, txHash, content }));
process.exit(paid.status === 200 ? 0 : 1);

# Tollgate — pay-per-call for the agent economy, on Stellar

**Agents can't fill in signup forms. Charge them per call instead.**

Tollgate is a no-code pay-per-call tollbooth: anyone — creator, data seller,
small API owner, newsletter writer — pastes a URL, sets a price per call, and
gets a toll link in under a minute. An AI agent (or human) who hits the link
unpaid receives an **HTTP 402 Machine Payments Protocol (MPP)** challenge,
pays via a Soroban SAC token transfer on Stellar, and the retry unlocks the
content. No account, no API key, no facilitator. The seller watches calls,
earnings and on-chain receipts on a dashboard.

Built for **Stellar Hacks: Full Orbit** (Dec 2026). **Testnet only** — demo
funds have no value.

## Run it (one command)

Requirements: Node.js ≥ 22. No accounts, no API keys, no paid tools.

```bash
npm install
npm run demo        # builds the frontend, starts server on http://localhost:4021
```

On first run the server:

1. Generates fresh Stellar **testnet** seller + buyer-agent keypairs and an
   MPP secret, saved to `.env` (gitignored, never printed or served).
2. Funds both wallets via Friendbot.
3. Seeds a demo toll ("Lagos traffic dataset — per-call API", 0.05 XLM/call).

Then open http://localhost:4021, or go straight to the proof:

```bash
curl -si http://localhost:4021/t/<tollId>          # → HTTP 402 + MPP challenge
curl -s -X POST http://localhost:4021/api/simulate/<tollId>   # buyer agent pays + unlocks
```

Other scripts: `npm run build` (frontend build + server syntax check),
`npm start` (serve without rebuilding), `npm run dev:ui` (Vite dev server on
:5173, proxying the API), `npm run buyer -- <tollId>` (buyer agent CLI).

## What you can do in the UI

- **Home** — pitch, create-a-toll form (title, URL, price, payee), live tolls.
- **Toll page** (`/toll/:id`) — price, pay-with-demo-wallet button (labelled
  testnet demo wallet), agent instructions with copyable curl snippet,
  receipts with explorer links.
- **Dashboard** (`/dashboard`) — tolls, paid calls, 402 challenges, earnings,
  per-toll receipts, and a **Run buyer agent** button that executes the full
  402 → pay → unlock loop with a live transcript and settlement tx hash.

## How it works

```
Seller creates toll ──► toll link /t/:id
Agent GET /t/:id (unpaid) ──► 402 + WWW-Authenticate: Payment … (MPP challenge)
Agent signs Soroban SAC transfer, retries with MPP credential
Server (@stellar/mpp charge, pull mode) verifies + broadcasts on testnet
──► 200 + gated content + Payment-Receipt header (tx hash)
Dashboard records call, earnings, receipt → Stellar Expert link
```

- **Server** (`server/index.js`, Express): `POST /tolls` create,
  `GET /t/:id` 402-until-paid, `GET /api/tolls/:id/stats`,
  `POST /api/simulate/:id` buyer-agent loop, `GET /api/tolls`,
  `GET /api/demo`, `GET /api/health`. One `Mppx` instance per payee
  (recipient is fixed per charge method) with `Store.memory()` replay
  protection.
- **Buyer agent** (`server/buyer-agent.js`): separate process so the mppx
  client's global-fetch polyfill never touches the server. Plain request
  first (shows the raw 402), then arms `@stellar/mpp/charge/client` and
  retries — payment, settlement and unlock happen for real on testnet.
- **Frontend** (`src/`, Vite + React): served by the same Express process
  from `dist/` after build.
- **Store** (`server/store.js`): JSON file at `data/tolls.json` (gitignored).
  Single-process demo store — swap for a real DB in production.
- **Keys** (`server/keys.js`): generated testnet keypairs in `.env`;
  only public keys ever leave the server.

### Currency: XLM by default, USDC supported

Default charge currency is the **testnet native XLM SAC**
(`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`) because
Friendbot can fund a fresh buyer wallet automatically, so the demo is truly
one-command. Set `TOLLGATE_CURRENCY=USDC` to charge the **testnet USDC SAC**
(`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`) instead — the
buyer wallet then needs a USDC trustline and testnet USDC from the Circle
faucet (manual step, per Stellar's MPP charge guide), and payees need a
USDC trustline to receive.

### Dependency note (verified Dec 14, 2026)

`@stellar/mpp@0.7.1` declares a peer of `@stellar/stellar-sdk ^15.1.0`, but
current testnet RPC (protocol 30) changed the `getLedgerEntries` response
shape, which breaks SDK 15's `getAccount` ("Account not found" for funded
accounts). SDK 17.5 in turn breaks @stellar/mpp's client XDR handling.
`@stellar/stellar-sdk@16.4.1` works with both, so it is pinned via npm
`overrides`. `viem` is pinned to 2.51.3 for the same peer-resolution reason
(mppx 0.6.x). This is the exact combination the evidence below was produced
with.

## Proof it settles on-chain

See [EVIDENCE.md](./EVIDENCE.md) — two real testnet MPP settlements with
transcripts, e.g. tx
`31782d8349c73fde15a1e7f1e339e7c47ff78b87d44d7a7353d3195ec6ea58ad`
(0.05 XLM, buyer agent → demo seller, Horizon `successful=true`, ledger
6241672):
https://stellar.expert/explorer/testnet/tx/31782d8349c73fde15a1e7f1e339e7c47ff78b87d44d7a7353d3195ec6ea58ad

## Soroban toll-registry contract

- Registry contract ID (testnet):
  `CBVV5POT6T7BMTUL5TA3MTVQQ6XLJ5364WSWPACWU47ZJY3VAP7DSFKH`
  https://stellar.expert/explorer/testnet/contract/CBVV5POT6T7BMTUL5TA3MTVQQ6XLJ5364WSWPACWU47ZJY3VAP7DSFKH
- Deploy tx: `0654d406b650b75456fdc107adae6db3f634411e44c2648a82becbc18c2ea233`;
  `register_toll` tx: `2d7ce8258be2fae2904e96ecb67152c0918e06e73ded24c59c3611b327d86f7c`;
  `record_receipt` tx: `efd38db8c9f7f14cf4e78e277b434ef50f7602a467eec5db3b7a75b1058c001b`.
  Full record in [DEPLOYMENT.md](./DEPLOYMENT.md). Set
  `TOLLGATE_REGISTRY_CONTRACT_ID` in `.env` to display it on the dashboard.
- Contract source lives in `contracts/` (toll registration + receipt
  anchoring). The server does not depend on it for payment settlement —
  MPP charge settles directly via the SAC transfer.

## Honest limitations

- **Testnet only.** No mainnet, no real money, no custody.
- **Gated content is a demo payload.** Tollgate does not proxy the seller's
  URL after payment in this demo (deliberate: arbitrary-URL proxying is an
  SSRF surface). Production would fetch/serve the seller's endpoint (or
  redirect with a signed token) after settlement. The payment, challenge,
  verification and receipt flow are all real.
- **Human payment uses the built-in demo wallet**, clearly labelled in the
  UI. A production human flow would connect the payer's own Stellar wallet;
  agents already pay from their own keypair via the MPP client.
- **No seller accounts/auth.** Anyone who can reach the server can create
  tolls and run the buyer simulator (which spends the demo wallet's testnet
  funds). Fine for a local demo; not a hosted multi-tenant service yet.
- **In-memory replay store + JSON file store** are single-process. A
  multi-instance deployment needs a shared atomic store for MPP replay
  protection (per @stellar/mpp docs) and a real database.
- **Price cap** of 10 units/call is a demo guardrail.
- Payees other than the demo seller must have a funded testnet account
  (and a trustline, if charging USDC) to receive payment.

## Environment variables (all optional)

See `.env.example`. `PORT` (default 4021), `TOLLGATE_CURRENCY` (`XLM`|`USDC`),
`TOLLGATE_REGISTRY_CONTRACT_ID`, and optionally your own testnet
`SELLER_SECRET` / `BUYER_SECRET` / `MPP_SECRET_KEY`. Secrets live only in
`.env` (gitignored) — never commit them.

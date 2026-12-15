# Tollgate — DoraHacks Stellar Hacks: Full Orbit submission draft

Prepared 2026-12-14 from `~/workspace/tollgate/README.md`, `EVIDENCE.md`,
`DEPLOYMENT.md` + public web research. Nothing submitted, no login attempted.

## 0. Form fields: NOT publicly visible

**The exact DoraHacks submission-form fields for this event could not be read
publicly.** The event URL cited in search results/mirrors,
`https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail`, returned
HTTP 405 to a text fetch (that does not prove a login barrier in a live
browser). Search indexes mirrors of the event description, not the BUIDL
form; `site:dorahacks.io` returned nothing. So below: requirements/judging/
dates/prizes are **publicly confirmed** (mirrored event copy crawled
2026-12-14); the field checklist mixes those with **standard DoraHacks BUIDL
fields inferred from other events** (name, description, github link, demo
link, demo video, track, team, logo/cover). Organizer custom questions are
unknown until the live form is opened — copy verbatim, check whether answers
lock at first submit (true on some DoraHacks events; unverified here).

Confirmed event facts:
- Open theme, no required tech: "Anything on Stellar: a payments app, a DeFi
  tool, an agent, a game, developer tooling…" 2026 mixtape includes agent
  payments: "x402 and MPP payments are live on mainnet", "Agents got wallets."
- Dates: pre-registration Dec 10, 2026 16:00 UTC; submissions Dec 14 16:00 UTC
  – Dec 29 20:00 UTC (17:00 WAT Dec 14 – 21:00 WAT Dec 29).
- Prizes: $10,000 in XLM, top ten: $3,000/$2,000/$1,250/$1,000/$750, then
  6th–10th $400 each. No separate tracks in public copy — one open pool.
- Requirements: (1) public open-source repo (GitHub/GitLab/Bitbucket), full
  source, clear README, disclose unfinished/mocked parts; (2) runs on Stellar
  testnet or mainnet, include contract IDs/tx hashes; (3) clear run
  instructions (setup, env vars no secrets, one demo command) in README
  "How to run" or AGENTS.md — live link also works; (4) demo video OPTIONAL;
  (5) submitting = agreeing to Official Rules
  (`https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules`).
- Judging /100: Working product 30, Innovation 25, Market fit 25, Code
  quality 20. "Only work done during the hackathon is scored"; unconfirmable
  = not done; ties → higher Working product.

**Timing flag:** Tollgate built Dec 14, 2026; settlement 1 timestamped
2026-12-14T07:06:52Z — after Dec 10 pre-registration, before Dec 14 16:00 UTC
submission-open. Which moment starts the scoring window is not verifiable
publicly here. Check Official Rules in live browser before asserting
in-window timing; draft copy below only says "built for Full Orbit (Dec
2026)" with evidence dates.

## 1. Title

**Tollgate** — expanded if allowed: *Tollgate — pay-per-call for the agent
economy, on Stellar*

## 2. Tagline (pick one)

1. Recommended (62 chars): `Agents can't fill in signup forms. Charge them per call.`
2. `No-code pay-per-call tollbooth: paste a URL, set a price, agents pay via MPP on Stellar.`
3. `Turn any URL into a pay-per-call link agents can pay — no account, no API key.`

## 3. Descriptions

### Short (~240 chars)

> Tollgate is a no-code pay-per-call tollbooth on Stellar. Paste a URL, set a
> price per call, get a toll link. Unpaid agents get an HTTP 402 MPP
> challenge, pay via a Soroban SAC transfer, and the retry unlocks the
> content. No account, no API key, no facilitator.

### One sentence (~150 chars)

> No-code pay-per-call for the agent economy: sellers set a price per call,
> agents pay via HTTP 402 + Machine Payments Protocol on Stellar, content
> unlocks on settlement.

### Long (project description field)

> ## Agents can't fill in signup forms. Charge them per call instead.
>
> Tollgate is a no-code pay-per-call tollbooth built for Stellar Hacks: Full
> Orbit. Anyone — creator, data seller, small API owner, newsletter writer —
> pastes a URL, sets a price per call, and gets a toll link in under a
> minute. An AI agent (or human) hitting the link unpaid receives an **HTTP
> 402 Machine Payments Protocol (MPP)** challenge, signs a Soroban SAC token
> transfer on Stellar, and retries with the MPP credential. The server
> verifies and broadcasts the settlement, and the content unlocks with a
> `Payment-Receipt` header carrying the tx hash. No account, no API key, no
> facilitator. The seller watches calls, earnings and on-chain receipts on a
> dashboard.
>
> **Why now:** 2026 is the year agents got wallets — MPP/x402 payments went
> live on Stellar — but selling to agents still means building your own 402
> endpoint, verification, replay protection and receipts. Tollgate packages
> that into a form a non-developer can use and a link any MPP-capable agent
> can pay.
>
> **How it works:** seller creates toll → link `/t/:id`; unpaid request →
> `402` + `WWW-Authenticate: Payment …` (method `stellar`, intent `charge`);
> agent signs SAC transfer, retries with credential; server (`@stellar/mpp`
> charge, pull mode) verifies + broadcasts on testnet → `200` + content +
> receipt. Dashboard records call/earnings/receipt with Stellar Expert
> links. A built-in **buyer-agent simulator** runs the full 402 → pay →
> unlock loop from its own testnet wallet with a live transcript.
>
> **Proof (Stellar testnet, Dec 14, 2026):**
> - Settlement 1, demo toll "Lagos traffic dataset — per-call API", 0.05 XLM,
>   Horizon successful=true, ledger 6241672:
>   `31782d8349c73fde15a1e7f1e339e7c47ff78b87d44d7a7353d3195ec6ea58ad`
>   https://stellar.expert/explorer/testnet/tx/31782d8349c73fde15a1e7f1e339e7c47ff78b87d44d7a7353d3195ec6ea58ad
> - Settlement 2, created toll "Weather nowcast API", 0.02 XLM:
>   `8923518582d858a0687865258eef5879a14c9ef45286438044ac17173d36a7af`
>   https://stellar.expert/explorer/testnet/tx/8923518582d858a0687865258eef5879a14c9ef45286438044ac17173d36a7af
> - Soroban toll-registry (toll registration + receipt anchoring; attests
>   receipts, does not move funds — settlement is the MPP SAC transfer):
>   `CBVV5POT6T7BMTUL5TA3MTVQQ6XLJ5364WSWPACWU47ZJY3VAP7DSFKH`
>   https://stellar.expert/explorer/testnet/contract/CBVV5POT6T7BMTUL5TA3MTVQQ6XLJ5364WSWPACWU47ZJY3VAP7DSFKH
>   Deploy/register/receipt txs in DEPLOYMENT.md; 5 contract tests pass.
>
> **Currency:** default is testnet native XLM SAC
> (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`) so Friendbot
> can fund a fresh buyer wallet and the demo is one-command.
> `TOLLGATE_CURRENCY=USDC` charges the testnet USDC SAC
> (`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`); needs USDC
> trustline + Circle-faucet testnet USDC.
>
> **Run it** (Node ≥ 22; no accounts, API keys or paid tools):
> `npm install && npm run demo` → http://localhost:4021. First run generates
> testnet seller + buyer-agent keypairs and MPP secret into gitignored
> `.env`, funds via Friendbot, seeds a demo toll. `curl -si
> http://localhost:4021/t/<tollId>` shows the raw 402; dashboard "Run buyer
> agent" (or `POST /api/simulate/<tollId>`) pays and unlocks on testnet.
>
> **Built with:** Node/Express, Vite + React, `@stellar/mpp` charge (pull
> mode, in-memory replay store), `@stellar/stellar-sdk`, Soroban/Rust
> registry (soroban-sdk 30). Documented pin: stellar-sdk 16.4.1 via npm
> overrides (SDK 15 breaks on protocol-30 testnet RPC; SDK 17.5 breaks
> @stellar/mpp 0.7.1 client XDR) — see README.
>
> **Honest limitations:** testnet only, no real money/custody. Gated content
> is a demo payload — Tollgate does not proxy the seller URL after payment
> (deliberate: arbitrary-URL proxying is an SSRF surface; production would
> serve the endpoint or redirect with a signed token). Challenge, payment,
> verification and receipt flow are real. Human payment uses a labelled
> built-in demo wallet (production: payer's own wallet; agents already pay
> from their own keypair). No seller accounts/auth yet — local demo, not
> hosted multi-tenant. In-memory replay + JSON file store are single-process
> (production needs shared atomic replay store + real DB). 10 units/call
> price cap. Non-demo payees need funded testnet account (+ trustline for
> USDC).
>
> **Who it's for:** the long tail agents will buy from — dataset owners,
> small API providers, creators, newsletter writers, local data sellers (demo
> toll: "Lagos traffic dataset") — who will never integrate a payment SDK
> but can paste a URL and set a price. Roadmap: seller auth, real content
> delivery, human wallet connect, shared store/DB, mainnet USDC.

### Bullets (if form asks what/how separately)

- What: no-code toll links charging agents (and humans) per call.
- How: HTTP 402 + MPP charge on Stellar; SAC transfer settles; retry unlocks;
  receipt tx hash returned + dashboarded.
- Proof: two testnet settlements + deployed Soroban registry (above);
  one-command demo with buyer-agent simulator.
- Status: working testnet demo; demo payload, demo wallet, no auth, JSON
  store — disclosed.

## 4. Tags / tracks

- Track: none required publicly (open pool). If forced, prefer whichever
  exists: `Payments` → `AI Agents`/`Agent Payments` → `Developer Tooling`.
  Not DeFi/ZK.
- Tags: Payments, AI Agents, Agent Payments, MPP, Machine Payments Protocol,
  HTTP 402, Soroban, Stablecoins (USDC supported), Developer Tools, Creator
  Economy. Avoid x402 (not implemented), DeFi, ZK, RWA.
- Ecosystem: Stellar, Soroban, testnet. Stack: Node.js, Express, React, Vite,
  @stellar/mpp, @stellar/stellar-sdk, Rust, Soroban.

## 5. Fields checklist

✅ ready · ⏳ parent/Dammy to supply · ❓ field/label unverified

| Field | Status | Input |
|---|---|---|
| Project name ❓ | ✅ | Tollgate |
| Tagline ❓ | ✅ | §2.1 |
| Short description ❓ | ✅ | §3 short / one-sentence |
| Long description ❓ | ✅ | §3 long (strip markdown if plain-text) |
| Public repo URL — confirmed requirement | ⏳ | Not in source files. Must be public, README+EVIDENCE+DEPLOYMENT committed; verify .env/data/deployer identity gitignored+absent |
| Demo/live link ❓ (live link accepted) | ⏳ | None known; local localhost:4021 via npm run demo unless hosted |
| Demo video ❓ — confirmed optional | ⏳ | Optional; 60–90s create→402→pay→receipt capture would help |
| Contract ID + tx hashes — confirmed | ✅ | Registry + 2 settlements, §3 |
| Run instructions — confirmed | ✅ | npm install && npm run demo; Node ≥22; in README |
| Track/category ❓ | ✅ | §4 order |
| Tags ❓ | ✅ | §4 |
| Logo/cover/screenshots ❓ | ⏳ | None in repo; prep logo + home/toll/dashboard shots |
| Team members ❓ | ⏳ | Solo assumed; confirm DoraHacks usernames |
| Social/contact links ❓ | ⏳ | Supply at form time |
| Organizer custom questions ❓ | ❓ | Unknown until live form; copy verbatim, check locking, answer from §3/§6 |
| Rules agreement — confirmed | ⏳ | Read rules tab first; verify timing flag + winner ID/tax terms (mirrors mention Didit + W-8BEN/W-9 in 14 days) |
| Built-during-hackathon ❓ | ✅ draft | "Built Dec 14, 2026 for Full Orbit: MPP charge server, React UI, buyer-agent simulator, Soroban registry; two testnet settlements same day (hashes in description)." Adjust after window check |

Pre-submit: fresh clone runs with no .env; no secrets anywhere; explorer
links open; README limitations = form copy; deadline Dec 29 20:00 UTC
(21:00 WAT) per mirrors — confirm live, don't submit final hour.

## 6. Judging alignment

- **Working product 30:** one-command, no accounts/keys, seeded toll,
  buyer-agent simulator doing a real 402→pay→unlock on testnet, 2 settlement
  hashes + registry contract to verify, dashboard receipts. Limits disclosed
  up front — requirements prefer honest WIP; unconfirmable = not done.
- **Innovation 25:** twist is packaging for 2026's agent-payments track:
  MPP demos are dev-integrated endpoints; Tollgate makes the seller side
  no-code (paste URL, set price, link any agent can pay) + Soroban registry
  anchoring tolls/receipts. "Tollbooth layer for the agent economy", not a
  new protocol claim.
- **Market fit 25:** creators, data sellers, small APIs, newsletters who
  can't run signup/API-key funnels agents can't complete; Lagos traffic
  dataset demo grounds local-data-seller story; per-call fits agent
  consumption; Stellar low fees + USDC fit micropayments.
- **Code quality 20:** legible split (server / separate buyer-agent process
  with stated reason / React UI / labelled demo-grade JSON store), documented
  env vars, gitignored secrets, contract tests + deployment record, SDK pin
  explained not hidden, production gaps enumerated as roadmap.

## 7. Sources

Local README/EVIDENCE/DEPLOYMENT (all hashes copied from these). Event
mirrors crawled 2026-12-14: moonhub.tools/hackathons/stellar-hacks-full-orbit-3e3e1efdf3fc,
hackathonradar.com/database/hackathon/stellar-hacks-full-orbit-2026,
lumenloop.com/events/stellar-hacks-full-orbit,
devgrantsdaily.com/items/2026-12-11-stellar-hacks-full-orbit.
DoraHacks URL as cited there; text fetch 405, form not publicly readable.
Generic BUIDL fields inferred from other DoraHacks events only.

## 8. Update Dec 14 (verified by coordinator)
- Live demo: https://tollgate-khaki.vercel.app (HTTP 200; /api/health ok, stellar:testnet, XLM) — deployed from a copy by parent; verify buyer-agent flow on live URL before submitting.
- Demo video: demo/tollgate-demo-1080p.mp4 (1920x1080, 95.7s, audio) + demo/tollgate-demo-720p.mp4. Animated real-flow reconstruction with Piper voiceover (no headless browser for screen capture); transcript-check in demo/. Upload to YouTube/Drive for DoraHacks link at Dammy gate.
- Additional real settlements Dec 14: local simulate tx 5bd76a93736ee80ec15b73f9319b0a9b36fc586f745f43675f554153943d31ca; fresh-clone test tx 0908ee088993a46a1bbf1524aa9c084d22643130c4f4c9caccdc9ff4db4b4f8e (fresh wallets, seeded toll, 402->pay->200).
- Fresh-clone test PASSED Dec 14: copy excluding node_modules/dist/.env/data, npm install, npm run demo (PORT=4022), health ok, seeded toll, unpaid 402, simulate 200 unlocked.
- Polish Dec 14: kinetic 402 flow strip, gradient hero, motion/hover states; build passes.
- Remaining gates: public GitHub repo push (Dammy), video upload link, live DoraHacks form fields + Official Rules timing check, submit (target Dec 18, deadline Dec 29 21:00 WAT).

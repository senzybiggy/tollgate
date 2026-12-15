# Tollgate — TollRegistry deployment (Stellar TESTNET)

Deployed 2026-12-14. Testnet only; no mainnet keys were used. The deployer
is a fresh testnet keypair generated with `stellar keys generate` and funded
via Friendbot. Its secret/seed lives only in the gitignored local stellar
config (`contracts/.stellar/identity/tollgate-deployer.toml`, mode 600) —
never commit or share it.

## Contract

- **Contract ID:** `CBVV5POT6T7BMTUL5TA3MTVQQ6XLJ5364WSWPACWU47ZJY3VAP7DSFKH`
- **Network:** Stellar testnet (`Test SDF Network ; September 2015`), RPC `https://soroban-testnet.stellar.org`
- **Deployer / toll owner:** `GB2ASK5LLTBRBZIX2EEPTTS6ZKNVTXUFSEAEZPYXWDPMUBZY5NQ2QKNO`
- **Wasm hash:** `adc184b6f9e4d24fa673a00cbfa009e1544fe7f4d31235b09e34649ddcafcd09`
- **Explorer:** https://stellar.expert/explorer/testnet/contract/CBVV5POT6T7BMTUL5TA3MTVQQ6XLJ5364WSWPACWU47ZJY3VAP7DSFKH

## Transactions (all SUCCESS on testnet)

| Step | Tx hash |
|---|---|
| Friendbot funding | `1c59e647f02ddbffd43879505b439225723730b1b0ee8f7e53cc408813784351` |
| Upload Wasm | `6f893ef9b487e583fd860fc6cb95708f29717976a607d8ccfaa4d2d0e5febeaa` |
| Deploy (create contract) | `0654d406b650b75456fdc107adae6db3f634411e44c2648a82becbc18c2ea233` |
| `register_toll` (toll id 1) | `2d7ce8258be2fae2904e96ecb67152c0918e06e73ded24c59c3611b327d86f7c` |
| `record_receipt` (smoke test) | `efd38db8c9f7f14cf4e78e277b434ef50f7602a467eec5db3b7a75b1058c001b` |

## Smoke-test toll (id 1)

- Endpoint: `https://example.com/tollgate/demo`
- `endpoint_hash` (SHA-256 of URL): `a90431aaa788b851cbae9faba126445fa701958aff691a0bfe232bb74b35c200`
- `price`: `100000` (stroops, i.e. 0.01 XLM)
- `asset`: `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` (native XLM SAC on testnet)
- After smoke test: `receipt_count = 1`, `total_earned = 100000` (verified via `get_toll` simulation)

## Interface

- `register_toll(owner, endpoint_hash: BytesN<32>, price: i128, asset) -> u64` — owner auth, `price > 0`, ids start at 1, emits `TollRegistered`
- `record_receipt(toll_id, payer, amount: i128, tx_ref_hash: BytesN<32>) -> u64` — toll-owner auth, `amount > 0`, updates totals, emits `ReceiptRecorded`, returns new receipt count
- Views: `get_toll(toll_id)`, `toll_count()`, `receipt_count(toll_id)`, `total_earned(toll_id)`
- Errors: `TollNotFound = 1`, `InvalidPrice = 2`, `InvalidAmount = 3`, `Overflow = 4`

Note: the registry records receipts attested by the toll owner; it does not
move funds and does not itself verify an external payment.

## Tooling / build

- rustc/cargo 1.100.1, `wasm32v1-none` target, soroban-sdk 30.0.0 (Protocol 30)
- stellar-cli 30.0.1 (official binary release) — used for `keys generate` and `contract build`
- Tests: `cargo test` in `contracts/` — 5 passed (register, receipt+totals, unknown toll, invalid price/amount, unauthorized)
- Build: `stellar contract build` in `contracts/` → `target/wasm32v1-none/release/toll_registry.wasm` (6,476 bytes optimized)

### Deploy-path caveat

On this VM all egress goes through an HTTP proxy that the stellar-cli binary
does not honour (`client error (Connect)` on every RPC call, even via a local
proxy bridge), so the upload/deploy/invoke transactions above were submitted
with `@stellar/stellar-sdk` 17.5.0 (Node fetch honours the proxy), signing
with the same `stellar keys generate` identity. On a normal network,
`stellar contract deploy --wasm target/wasm32v1-none/release/toll_registry.wasm --source-account tollgate-deployer --network testnet`
from `contracts/` does the same thing.

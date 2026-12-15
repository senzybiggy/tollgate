# TollRegistry (Soroban)

On-chain registry of paid API tolls for Tollgate. See `../DEPLOYMENT.md`
for the testnet contract ID and transaction hashes.

```bash
cargo test              # 5 unit tests
stellar contract build  # -> target/wasm32v1-none/release/toll_registry.wasm
```

- `register_toll(owner, endpoint_hash, price, asset) -> u64` (owner auth)
- `record_receipt(toll_id, payer, amount, tx_ref_hash) -> u64` (toll-owner auth)
- Views: `get_toll`, `toll_count`, `receipt_count`, `total_earned`

The contract records owner-attested receipts; it does not move funds or
verify external payments itself.

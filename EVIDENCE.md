# Tollgate — testnet payment evidence

Real Machine Payments Protocol (MPP) charge-mode settlements on Stellar
**testnet**, produced by the built-in buyer-agent simulator
(`POST /api/simulate/:id`) on 2026-12-14. Verify on Horizon / Stellar Expert.

- Network: `stellar:testnet`
- Currency SAC (native XLM): `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`
- Demo seller (payee): `GCEIZHERASBT7C2GXNDVCOWNB6LO52J63WKWD6JHI2MX2OR4UVOVYXG3`
- Buyer agent: `GCCHIGFW5ONB5XO7DCHMYUULGXPYKTH2FVLUFBDYLPTGSY5WZXVPHWD3`

## Settlement 1 — demo toll "Lagos traffic dataset — per-call API" (0.05 XLM)

- Tx hash: `31782d8349c73fde15a1e7f1e339e7c47ff78b87d44d7a7353d3195ec6ea58ad`
- Explorer: https://stellar.expert/explorer/testnet/tx/31782d8349c73fde15a1e7f1e339e7c47ff78b87d44d7a7353d3195ec6ea58ad
- Horizon: successful=true, ledger 6241672, created_at 2026-12-14T07:06:52Z,
  source_account = buyer agent above, operation_count 1, fee_charged 6942 stroops.

Transcript:

```
buyer    Buyer agent wallet (testnet): GCCHIGFW5ONB5XO7DCHMYUULGXPYKTH2FVLUFBDYLPTGSY5WZXVPHWD3
funding  Wallet already funded on testnet
request  GET http://localhost:4021/t/41fb1a450c  (no payment credential)
challenge HTTP 402 Payment Required
challenge WWW-Authenticate: Payment id="vM64dbSqgLpIxLjGvaAoVA_Dfo4I_L6YqcuCS7MJ238", realm="localhost", method="stellar", intent="charge", request="eyJhbW91bnQiOiI1MDAwMDAiLCJjdXJyZW5jeSI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJ…
request  GET http://localhost:4021/t/41fb1a450c  (MPP client armed — will pay on 402)
pay      Challenge parsed: pay 0.0500000 of SAC CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC to GCEIZHERASBT7C2GXNDVCOWNB6LO52J63WKWD6JHI2MX2OR4UVOVYXG3
pay      Signing Soroban SAC transfer authorization…
pay      Signed. Retrying request with MPP credential — server verifies + broadcasts on testnet…
result   HTTP 200 — content UNLOCKED
result   Settlement tx: 31782d8349c73fde15a1e7f1e339e7c47ff78b87d44d7a7353d3195ec6ea58ad
```

## Settlement 2 — created toll "Weather nowcast API" (0.02 XLM)

- Tx hash: `8923518582d858a0687865258eef5879a14c9ef45286438044ac17173d36a7af`
- Explorer: https://stellar.expert/explorer/testnet/tx/8923518582d858a0687865258eef5879a14c9ef45286438044ac17173d36a7af

Transcript:

```
buyer    Buyer agent wallet (testnet): GCCHIGFW5ONB5XO7DCHMYUULGXPYKTH2FVLUFBDYLPTGSY5WZXVPHWD3
funding  Wallet already funded on testnet
request  GET http://localhost:4021/t/cc4bae7c64  (no payment credential)
challenge HTTP 402 Payment Required
request  GET http://localhost:4021/t/cc4bae7c64  (MPP client armed — will pay on 402)
pay      Challenge parsed: pay 0.0200000 of SAC CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC to GCEIZHERASBT7C2GXNDVCOWNB6LO52J63WKWD6JHI2MX2OR4UVOVYXG3
pay      Signing Soroban SAC transfer authorization…
pay      Signed. Retrying request with MPP credential — server verifies + broadcasts on testnet…
result   HTTP 200 — content UNLOCKED
result   Settlement tx: 8923518582d858a0687865258eef5879a14c9ef45286438044ac17173d36a7af
```

## Unpaid challenge (curl)

```
$ curl -si http://localhost:4021/t/41fb1a450c
HTTP/1.1 402 Payment Required
www-authenticate: Payment id="…", realm="localhost", method="stellar", intent="charge", request="…", description="Tollgate: Lagos traffic dataset - per-call API", expires="…"
{"type":"https://paymentauth.org/problems/payment-required","title":"Payment Required","status":402,…}
```

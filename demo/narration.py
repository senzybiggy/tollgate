"""Tollgate demo narration segments. Scene i is built to match segment i duration."""
SEGMENTS = [
    # 0 hook
    "AI agents can't fill in signup forms. They can't create accounts, verify emails, or wait for an API key. So how do you charge one? You put up a tollgate.",
    # 1 create toll
    "This is Tollgate: pay-per-call for the agent economy, on Stellar. Paste a URL, name your content, set a price. Here, a Lagos traffic dataset at five hundredths of an X L M per call. One click, and the toll is live in under a minute.",
    # 2 402 challenge
    "Now watch an agent arrive. It requests the toll link, unpaid, and gets exactly what it needs: an H T T P four oh two challenge, using the Machine Payments Protocol. Price, recipient, network. No login page, just machine-readable payment terms.",
    # 3 agent pays
    "The buyer agent reads the challenge, signs a Stellar testnet payment, and retries with its credential. The server verifies and settles the transfer on chain. No facilitator takes a cut, and no API key ever changed hands.",
    # 4 unlocked 200
    "And there it is: H T T P two hundred. The content unlocks, with a payment receipt carrying the real settlement transaction hash, already visible on the Stellar testnet explorer.",
    # 5 dashboard + registry
    "The seller's dashboard ticks up: paid calls, earnings, challenges issued, and every receipt linked to the explorer. Tolls are also anchored in a Soroban registry contract, so the record lives on chain, not just in a database.",
    # 6 end card
    "Tollgate. No account. No API key. No facilitator. Just a link that agents can pay. This demo runs on Stellar testnet, so the funds aren't real, but the payment flow is.",
]

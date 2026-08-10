# BaseFlow

AI agents that discover, compare, and pay for services on Base.

BaseFlow is a Base-native marketplace demo where an AI agent takes a
natural-language request, finds matching service providers, recommends
the best option by price and latency, and settles payment on-chain in
USDC — with no manual checkout flow.

Built for the **Base Builder Grant Program**.

## What this demo does

- Connects a browser wallet (MetaMask, OKX, etc.) and switches to Base
  Sepolia automatically
- Displays a live "order book" of competing services for a sample
  request (CSV analysis)
- Lets the agent recommend the cheapest matching provider
- Sends a real on-chain USDC payment via `ethers.js`, with the
  transaction hash linked on BaseScan
- Supports Base Builder Code attribution (ERC-8021) via the official
  `ox/erc8021` library, so transactions can be attributed to this app

## Status

🚧 Early MVP / demo. Payments currently go directly to a provider
wallet for demonstration; `contracts/BaseFlowMarketplace.sol` contains
the planned escrow contract (`registerProvider`, `registerService`,
`payForService`, `withdrawEarnings`) for the next iteration.

## Stack

- React + Vite
- Tailwind CSS
- ethers.js
- Solidity (Base Sepolia)
- `ox/erc8021` for Builder Code attribution

## Running locally

```bash
npm install
npm run dev
```

## Configuration

- `src/App.jsx` — set `MARKETPLACE_ADDRESS` once the escrow contract is
  deployed, and `BUILDER_CODE` once registered on base.dev
- `index.html` — replace the `base-app-verification` meta tag content
  with your real verification string from dashboard.base.org before
  registering your app domain

## License

TBD — to be selected before public production release.

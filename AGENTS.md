# MerkleFi

Transaction bundler and execution layer on Arbitrum, Robinhood Chain, and Base. Up to 7 actions in one transaction: send, swap, add/remove liquidity, wrap/unwrap, create token, create pool, vault deposit/withdraw.

Network: Arbitrum Sepolia, chain ID 421614. Active addresses live in DEPLOYMENTS.md and sdk/src/constants.ts. Those two must always agree.

## Layout

    contracts/          Active Solidity only
    contracts/adapters/ DEX adapters: UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3
    contracts/archive/  Superseded contracts, kept for reference, do not deploy
    contracts/mocks/    Test mocks
    frontend-next/      Next.js app: bundler, coin-manager, batch-sender
    sdk/                @merklefi/sdk, published on npm
    sdk/examples/       Runnable SDK examples
    scripts/deploy/     Deploy scripts for active contracts
    scripts/setup/      Relayer, paymaster, and delegation setup
    scripts/test/       Smoke tests
    assets/             Brand assets, transparent PNG and favicon
    _archive/           Local archive, gitignored, never import from here

## Active contracts

- MerkleBundler - bundle execution
- MerklePaymaster - ERC-4337 v0.7 paymaster, gas paid in USDC, 10% markup
- MerklePaymasterV3 - ERC-4337 v0.6 paymaster, same markup
- Merkle7702Account - EIP-7702 delegation implementation
- MerkleTokenFactory and MerkleToken - token creation
- BatchSender - batch transfers outside the bundler

USDC gas works through the Merkle local wallet. External wallets use EOA mode and pay gas in ETH. MetaMask-delegated wallets cannot sign UserOps through MerkleFi.

## Commands

    npx hardhat compile
    cd frontend-next; npx tsc --noEmit; npm run build; cd ..
    cd sdk; npx tsc --noEmit; cd ..

## Rules

- Never commit .env files. Private keys stay in .env and frontend-next/.env.local.
- Write .sol files without BOM. In PowerShell use WriteAllText with UTF8Encoding false, never Set-Content -Encoding utf8.
- Code, comments, and docs in English.
- No dummy data. Real addresses from sdk/src/constants.ts, real balances and prices via RPC.
- Contract verification happens once, at the end, when all features are final.
- Superseded code goes to contracts/archive/ or _archive/, it is not deleted.

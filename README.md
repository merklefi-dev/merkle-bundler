# MerkleFi

The execution layer for Arbitrum, Robinhood Chain, and Base.

Live app: https://usemerklefi.xyz

MerkleFi sits between users and DEX infrastructure. Instead of sending one transaction per step, approving every contract, and holding ETH just to pay gas, you describe the outcome and MerkleFi executes it: routes are found across DEXes, token pulls and approvals are handled in the background, multiple actions settle in a single transaction, and gas can be paid in USDC.

It works for crypto and tokenized stocks in the same flow.

## Surfaces

| Surface | What it does |
| :--- | :--- |
| Bundle Builder | Up to 7 actions in 1 transaction: send, swap, add/remove liquidity, wrap/unwrap, create token, create pool, vault deposit/withdraw |
| Coin Creator | Create a token, its pool, and initial liquidity in one click |
| Coin Manager | Scan every token you created, including coins created outside MerkleFi, import them for a one-time fee, then manage supply, logo, metadata, and ownership |
| Earn | Find vault, lending, and LP positions across venues and chains, deposit and withdraw in the same flow |
| Bridge | Move native ETH between Arbitrum and Robinhood Chain |
| Merkle Sweeper | Sweep dust balances from many tokens into one asset |
| Batch Sender | Send to thousands of addresses, chunked automatically at 1,000 per transaction |
| Vanity Generator | Grind a custom wallet address in your browser with CPU and GPU, then upgrade it to pay gas in USDC |
| SDK | The same execution engine as an npm package for builders and searchers |
| Gas in USDC | ERC-4337 paymaster plus EIP-7702 delegation, no ETH needed to start |
| Smart Wallet | Local non-custodial wallet, EIP-7702 upgrade, and vanity address management in one place |

## How execution works

1. You pick actions in the app, or call the SDK.
2. The route finder quotes every registered DEX adapter and picks the best route. Auto mode shows only the best route, manual mode lets you choose the DEX.
3. Token pulls and approvals are prepared automatically. You never sign a separate approve transaction for a bundle.
4. Actions execute in order inside one transaction. Atomic mode reverts everything if one action fails. Non-atomic mode keeps the actions that succeeded.
5. LP position NFTs are minted directly to your wallet, never held by the bundler.

### Actions

| Enum | Action | Notes |
| :--- | :--- | :--- |
| 0 | SEND | Token or ETH to an address |
| 1 | SWAP | Routed across the DEX adapters registered on the selected chain: five on Arbitrum Sepolia, Uniswap V3 on the other two testnets |
| 2 | ADD_LIQUIDITY | Pool and fee tier discovered automatically |
| 3 | REMOVE_LIQUIDITY | amountA is the LP NFT tokenId |
| 4 | WRAP | ETH to WETH |
| 5 | UNWRAP | WETH to ETH |
| 6 | PULL | Internal. Prepared by the app and SDK, not a user action |
| 7 | CREATE_POOL | Pair discovered or created on the chosen DEX |
| 8 | DEPOSIT_VAULT | Any ERC-4626 vault, tokenA is the vault, tokenB is the deposit token |
| 9 | WITHDRAW_VAULT | amountA is shares, tokenA is the vault |
| 10 | CREATE_TOKEN | Name, symbol, supply, decimals, mintable, logo URI |
| 11 | SUPPLY | Supply tokenA to a lending market through its adapter |
| 12 | SUPPLY_COLLATERAL | Supply tokenA as collateral |
| 13 | BORROW | Borrow tokenA against supplied collateral |
| 14 | REPAY | Repay borrowed tokenA, amountA ALL repays the full debt |
| 15 | WITHDRAW_LENDING | Withdraw supplied tokenA, amountA ALL withdraws everything |
| 16 | WITHDRAW_COLLATERAL | Withdraw collateral tokenA, amountA ALL withdraws everything |
| 17 | CLAIM_FEES | Claim LP fees, amountA is the LP NFT tokenId |
| 18 | CLAIM_REWARDS | Claim rewards through the adapter |

Lending actions route through a registered lending adapter (Morpho, Aave V3). The market is passed in data: abi.encode(MarketParams) for Morpho, abi.encode(asset) for Aave.

All actions share one struct: actionType, adapter, tokenA, tokenB, to, amountA, amountB, deadline, data.

### Example flows

    CREATE_TOKEN -> CREATE_POOL -> ADD_LIQUIDITY      token launch in 1 transaction
    SWAP WETH -> USDC -> DEPOSIT_VAULT                enter a vault in 1 transaction
    SWAP -> SWAP -> SEND                              chained route, settled once
    SEND x7                                           seven recipients, 1 bundle

## Gas in USDC: wallet, delegation, paymaster

New users hold USDC, not ETH. Three pieces make that work.

### 1. Merkle local wallet

A non-custodial wallet generated in the browser. The private key is created locally and stored in the user's own local storage. It is never sent to a server, and no wallet-connect step is needed to start. This wallet is the account that signs UserOps.

External wallets can also connect and execute directly, paying gas in ETH. USDC gas currently runs through the local wallet, because it is the account MerkleFi can delegate and sponsor end to end. The full delegation and paymaster flow is live on Arbitrum Sepolia; the other testnets have paymaster contracts deployed while their delegation flow is being wired up.

### 2. EIP-7702 delegation

A plain EOA cannot be validated by the ERC-4337 EntryPoint, cannot execute a batch as a smart account, and cannot hook into a paymaster. EIP-7702 fixes that without changing the address: the EOA signs an authorization that delegates its code to Merkle7702Account. Same address, same balances, but the account now behaves like a smart account: it validates UserOp signatures and executes calls.

Delegation is required for the paymaster path. Without it there is no smart account for the EntryPoint to validate, and no account the paymaster can sponsor.

A fresh wallet delegates to Merkle7702Account on its first bundle. The user only signs the EIP-7702 authorization, the MerkleFi relayer submits one type 4 transaction that applies the delegation and the USDC approve to the paymaster, and pays its gas, so a fresh wallet holding only USDC can start. Delegation is one time. After that, every bundle can run through the paymaster. Preflight rejects any sender that is not delegated to Merkle7702Account.

### 3. Paymaster flow

1. The app builds a UserOp: the delegated account calls the bundler with the packed actions.
2. Preflight simulation validates the account, the paymaster, and the execution before anything is relayed. A bundle that would fail is rejected here, so paymaster funds are never spent on failed transactions.
3. The relayer submits the UserOp to the EntryPoint (v0.7).
4. The EntryPoint asks MerklePaymaster to validate. The paymaster checks the user holds enough USDC and has approved it, then fronts the ETH for gas from its EntryPoint deposit.
5. The bundle executes. The user repays the gas cost plus a 7% markup on gas only in USDC. ETH value fronted for the bundle, such as wrap or tip value, is repaid at par with no markup.
6. The bundle tip is settled as part of the same execution.

Paymaster deposits are held in the EntryPoint under the paymaster, kept small, topped up by a keeper, and withdrawable by the owner. USDC collected by the paymaster is withdrawable to treasury.

A legacy ERC-4337 v0.6 paymaster is still live for older smart accounts. New flow uses v0.7 with EIP-7702 delegation.
## Route and vault discovery

MerkleFi does not run its own pools or vaults. It finds the best existing ones:

- Pool finder reads liquidity across all fee tiers and all registered DEXes, no manual pair registration.
- Vault finder ranks ERC-4626 vaults by on-chain TVL for pairs including tokenized stocks such as NVDAx, SPYx, and TSLAx against USDC.
- Your vault positions are detected automatically, no manual vault address entry.

## Fees

- Bundle tip: 0.000005 ETH base plus 0.0000005 ETH per action, user can raise it. Priority tiers add 10% of the estimated priority cost to the tip.
- Create token fee: 0.01 ETH to treasury, prevents spam.
- Paymaster markup: 7% on gas, repaid in USDC.
- Batch Sender fee: 0.000005 ETH per recipient, up to 1,000 recipients per chunk.
- Import coin fee: 0.005 ETH one-time to manage a coin created outside MerkleFi.
- Bridge fee: 5 bps app fee on top of the bridge provider quote.
- Vanity Generator: patterns up to 4 characters are free. 5 characters is $29, 6 is $79, 7 is $129, 8 is $299, one-time per wallet, payable in USDC or ETH.

## Deployments

Mainnet contracts are not deployed yet. The app runs on three testnets, and mainnet chain IDs map to their testnet counterparts: Arbitrum Sepolia (421614), Robinhood Chain Testnet (46630), and Base Sepolia (84532). Each chain has its own bundler, paymaster, token factory, batch sender, coin registry, metadata registry, and LP locker. Arbitrum Sepolia additionally routes across five DEX adapters (Uniswap V3, Camelot V3, Camelot V2, PancakeSwap V3, SushiSwap V3) and lends through Morpho and Aave V3. Robinhood and Base currently route through Uniswap V3.

Full addresses per chain: DEPLOYMENTS.md. Source of truth in code: frontend-next/src/lib/contracts.ts and deployments/*.json.

## SDK

Published package: @merklefi/sdk. Direct execution only. Paymaster and ERC-4337 stay in the frontend, not in npm.

    npm install @merklefi/sdk ethers

    import { executeBundle, ACTIONS, USDC, WETH } from "@merklefi/sdk";

    const result = await executeBundle(signer, [
      { actionType: ACTIONS.SEND, tokenA: USDC, to: me, amountA: ethers.parseUnits("10", 18), deadline },
      { actionType: ACTIONS.SWAP, tokenA: WETH, tokenB: USDC, amountA: ethers.parseEther("0.01"), deadline },
    ], { atomic: true });

Token pulls and approvals are prepared by the SDK. Max 7 actions per bundle.

Verified from npm in a fresh folder: SEND 10 USDC + SWAP 0.01 WETH, atomic, tx [STRIPPED 66 bytes].

Guides: sdk/QUICKSTART.md for the 5 minute path, sdk/BUNDLER-TUTORIAL.md for the full action reference, sdk/examples/ for runnable examples.

## Test results

Arbitrum Sepolia, all actions covered:

- 450 bundle run, 2026-12-17: PASS 450/450. Atomic 225/225, non-atomic 225/225. Direct 360, paymaster 90.
- 50 bundle run, 2026-12-13: PASS 50/50. Direct 40/40, paymaster 10/10.
- Paymaster: 10/10 UserOp bundles pass, average cost about 0.000095 ETH per bundle.
- External coin scan, 2027-01-02: test coins deployed outside the factory on all three testnets (MARB, MROB, MBASE) are auto-detected in Coin Manager import on their own chain. Arbitrum scans via Etherscan, Robinhood and Base via Blockscout.

## Repository layout

    contracts/          active contracts, mocks/, archive/ for superseded versions
    scripts/            deploy/, setup/, and test/, kept for mainnet redeploy
    sdk/                @merklefi/sdk source, examples, guides
    frontend-next/      web app: bundle builder, coin manager, earn, bridge, batch sender, sweeper, smart wallet, docs
    DEPLOYMENTS.md      every deployed address, current and historical

## Roadmap

- Mainnet launch on Arbitrum, Robinhood Chain, and Base
- Telegram bot surface for swap and perps execution
- Airdrop rescue and AI assistant tools
- MRKL governance token, revenue share for holders

## Links

- GitHub: https://github.com/merklefi-dev
- X: https://x.com/MerkleFI
- npm: https://www.npmjs.com/package/@merklefi/sdk

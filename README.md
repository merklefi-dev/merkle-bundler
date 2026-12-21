# MerkleFi

One bundle for every transaction — crypto and tokenized stocks.

Pick up to 5 actions, sign 1 transaction, done.

## What is MerkleFi?

MerkleFi is a transaction bundler on Arbitrum. It lets you combine multiple DeFi actions into a single transaction.

Instead of sending 5 separate transactions for send, swap, add liquidity, create pool, and create token, you send 1 bundle and MerkleFi executes all of them.

It works for crypto and tokenized stocks in the same bundle.

## Products

### 1. MerkleBundler (Core)

Bundle up to 5 actions in 1 transaction.

Supported actions (11 total):
- SEND — send token to an address
- SWAP — swap token A to token B
- ADD_LIQUIDITY — add liquidity to a pool (in code: `ADD_LIQUIDITY`, NOT `ADD_LP`)
- REMOVE_LIQUIDITY — remove liquidity from a position (in code: `REMOVE_LIQUIDITY`, NOT `REMOVE_LP`)
- WRAP — wrap ETH to WETH
- UNWRAP — unwrap WETH to ETH
- PULL — move tokens from wallet into the Bundler, MUST run first before SWAP / ADD_LIQUIDITY
- CREATE_POOL — create a new pool
- DEPOSIT_VAULT — deposit token to an ERC4626 vault, receive shares
- WITHDRAW_VAULT — redeem shares from a vault, receive token back
- CREATE_TOKEN — create a new token

Features:
- Atomic mode ON: if 1 action fails, all revert
- Atomic mode OFF: failed action is skipped, rest continue
- Dynamic TIP: baseTip + perActionTip per action
- Dynamic route finder across 5 DEXes
- Batch Sender: send to up to 5 addresses in 1 bundle, more addresses are auto-split into multiple bundles

Live on Arbitrum Sepolia:
- Bundler: `0x651dC64435a64F9e9E59A9a2aFA140C4A2B05565`
- LP position NFTs are minted directly to the user wallet (V8 fix, verified on-chain)

### 2. MerkleTokenFactory

Create your own token in 1 transaction.

- Name, symbol, supply, decimals, mintable, logo URI
- Creation fee `0.001 ETH` goes to treasury
- Token is immediately usable in Bundler (swap, LP, send)

Live on Arbitrum Sepolia:
- Token Factory: `0xC2F679445aa4d950959455B36a490872A4Dbd0d7`

### 3. MerklePaymaster (ERC-4337)

Pay gas with USDC, not ETH.

- User creates a UserOp via Smart Account
- Paymaster fronts ETH for gas
- User repays gas + 15% markup in USDC
- Paymaster deposit is held in EntryPoint, topped up from treasury, and withdrawable by owner

Live on Arbitrum Sepolia:
- Paymaster V3: `0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d`
- Smart Account V0.6: `0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2`
- EntryPoint V0.6: `0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789`

### 4. MerklePoolFinder

Finds the best route for swap and LP.

- Checks all fee tiers: 100, 500, 3000, 10000
- Checks all DEXes: UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3
- Picks the pool with the best liquidity and price
- Runs off-chain in the SDK, validated on-chain by the Bundler

No manual pair registration. Pairs are discovered automatically from DEX factories.

Live on Arbitrum Sepolia:
- `sdk/src/pool.ts` — `findBestPool(tokenA, tokenB)` reads on-chain liquidity

### 5. MerkleVault

Deposit and withdraw via Bundler, in the same bundle as swap and LP.

- Finds the best vault for your pair by on-chain TVL
- Deposit and withdraw are first-class Bundler actions, not adapter hacks
- Works with any ERC4626 vault
- Tested with MockVault on Sepolia: deposit 1 USDC -> 1 shares, withdraw 1 shares -> 1 USDC

Live on Arbitrum Sepolia:
- Bundler actions: `DEPOSIT_VAULT` (8), `WITHDRAW_VAULT` (9)
- `sdk/src/vault.ts` — `findBestVault(pair, amount)` reads on-chain TVL

### 6. Merkle Batch Sender (Tools)

Send to many addresses without spamming transactions.

- 1 SEND = 1 address = 1 action
- Max 5 addresses per bundle
- Paste 100 addresses, the frontend auto-splits into 20 bundles (5+5+5...)
- 1 click from user, multiple bundles executed behind the scenes
- Works for ETH and ERC20 tokens

## How It Works

### Without Paymaster (EOA)

1. User picks up to 5 actions in the frontend
2. Frontend calls `previewBundleCost(userCount, 0, createCount)` to get TIP
3. User signs 1 transaction: `executeActions(actions, atomic, ZeroAddress, 0)` with `value = tip + extraEth`
4. Bundler executes actions in order, in 1 transaction
5. `extraEth` is only needed for SEND ETH + WRAP

### With Paymaster (Smart Account + ERC-4337)

1. User picks up to 5 actions in the frontend
2. Frontend builds a UserOp: Smart Account calls Bundler `executeActions`
3. `paymasterAndData` is 84 bytes: `[paymaster address][actionCount][estimatedGasFee]`
4. Smart Account must be sponsored by Paymaster
5. EntryPoint calls Paymaster to validate, Paymaster fronts ETH for gas
6. User repays gas + 15% markup in USDC from Smart Account balance
7. TIP is still paid in ETH from Smart Account

UserOp gas limits used in production tests:
- `callGasLimit: 2,000,000`
- `verificationGasLimit: 500,000`
- `preVerificationGas: 50,000`
- `maxFeePerGas: 1 gwei`
- `maxPriorityFee: 0.1 gwei`

These limits keep the Paymaster max cost low (~7.3 USDC per UserOp) while leaving 2-3x headroom over real gas used (~500k-800k per bundle).

### Action Struct (V9)

All actions use the same 9-field struct, in fixed order:

```
actionType, adapter, tokenA, tokenB, to, amountA, amountB, deadline, data
```

| Enum | Action |
| :--- | :--- |
| 0 | SEND |
| 1 | SWAP |
| 2 | ADD_LIQUIDITY |
| 3 | REMOVE_LIQUIDITY |
| 4 | WRAP |
| 5 | UNWRAP |
| 6 | PULL |
| 7 | CREATE_POOL |
| 8 | DEPOSIT_VAULT |
| 9 | WITHDRAW_VAULT |
| 10 | CREATE_TOKEN |

Data encoding:

| Action | Encoding |
| :--- | :--- |
| SWAP | `encode([uint24], [3000])` |
| ADD_LIQUIDITY | `encode([uint24, int24, int24], [3000, -887220, 887220])` |
| CREATE_POOL | `encode([uint24, uint160], [10000, sqrtPriceX96 from slot0()])` |
| CREATE_TOKEN | `encode([string, string, uint256, uint8, bool, string], [name, symbol, supply, 18, false, ""])` |
| Others | `0x` |

Notes:
- REMOVE_LIQUIDITY `amountA` is the LP NFT `tokenId`
- WITHDRAW_VAULT `amountA` is shares, `tokenA` is vault address
- DEPOSIT_VAULT `tokenA` is vault address, `tokenB` is deposit token

### TIP

```
tip = baseTip + (actionCount * perActionTip) + gasShare
baseTip = 0.000005 ETH
perActionTip = 0.0000005 ETH
minTip = 0.000005 ETH
```

User can set TIP above minimum only. TIP is paid to treasury.

### Revenue Model

1. Token Factory fee -> treasury
2. Bundle TIP -> treasury
3. Paymaster markup 15% -> treasury

## Example Flows

### 1. Create Token -> Create Pool -> Add Liquidity (1 click)

```
CREATE_TOKEN (MyToken) -> CREATE_POOL (MyToken-USDC) -> ADD_LIQUIDITY (MyToken-USDC)
atomic = true
```

If any step fails, all revert. No half-created token + empty pool.

### 2. Swap + Vault Deposit

```
SWAP (WETH -> USDC) -> DEPOSIT_VAULT (USDC -> Vault)
atomic = true
```

### 3. Batch Send

```
SEND (USDC -> Alice) -> SEND (USDC -> Bob) -> SEND (USDC -> Carol) -> SEND (USDC -> Dave) -> SEND (USDC -> Eve)
atomic = true, 5 addresses, 1 bundle
```

### 4. Pay Gas in USDC (0 ETH user)

```
Smart Account (0 ETH, 100 USDC) -> UserOp -> Paymaster fronts ETH -> Bundle executes -> User repays gas + 15% in USDC
```

## Test Results

### Bundler V8 450-Bundle Test (2026-12-17, Arbitrum Sepolia)

```
DONE 450 bundles: PASS 450/450 FAIL 0/450
Atomic: 225/225 | Non-atomic: 225/225
Direct: 360 PASS / 0 FAIL | Paymaster: 90 PASS / 0 FAIL
Paymaster deposit used: 0.00972 ETH (0.58416 -> 0.57444 ETH)
ALL ACTIONS COVERED
```

| Action | Count |
| :--- | :--- |
| SEND | 225x |
| SWAP | 231x |
| ADD_LP | 236x |
| REMOVE_LP | 1x |
| WRAP | 414x |
| UNWRAP | 201x |
| CREATE_POOL | 1x |
| DEPOSIT_VAULT | 200x |
| WITHDRAW_VAULT | 1x |
| CREATE_TOKEN | 193x |

### Bundler V7 50-Bundle Test (2026-12-13, Arbitrum Sepolia)

```
DONE 50 bundles: PASS 50/50 FAIL 0/50
Atomic: 25/25 | Non-atomic: 25/25
Direct: 40/40 | Paymaster: 10/10
Paymaster deposit used: 0.00095 ETH (0.6 -> 0.59904 ETH)
ALL ACTIONS COVERED
```

| Action | Count |
| :--- | :--- |
| SEND | 22x |
| SWAP | 15x |
| ADD_LIQUIDITY | 19x |
| REMOVE_LIQUIDITY | 1x |
| WRAP | 42x |
| UNWRAP | 22x |
| CREATE_POOL | 1x |
| DEPOSIT_VAULT | 16x |
| WITHDRAW_VAULT | 1x |
| CREATE_TOKEN | 17x |

Run it:

```bash
npx tsx scripts/test/test-50-bundles.ts
```

### Paymaster V3 Test

- 10/10 UserOp bundles PASS
- Average Paymaster cost per bundle: ~0.000095 ETH
- 0.6 ETH deposit covers ~6300 Paymaster bundles on Sepolia

## Deployments

Network: Arbitrum Sepolia (Testnet) - Chain ID: 421614

| Contract | Address |
| :--- | :--- |
| MerkleBundler | `0x651dC64435a64F9e9E59A9a2aFA140C4A2B05565` |
| MerklePaymaster (ERC-4337 v0.7) | `0xdb1ed3c50f52D4248Df2839AD6a33fE97Fa43735` |
| MerklePaymasterV3 (ERC-4337 v0.6) | `0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d` |
| Merkle7702Account (EIP-7702 impl) | `0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1` |
| EntryPoint V0.7 | `0x0000000071727De22E5E9d8BAf0edAc6f37da032` |
| EntryPoint V0.6 | `0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789` |
| Token Factory | `0xC2F679445aa4d950959455B36a490872A4Dbd0d7` |
| Treasury | `0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426` |
| WETH | `0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a` |
| USDC (mock, 18 decimals) | `0xe323ABa063199b4F7fa29c981De1e37557ac634F` |

Full deployment history: see `DEPLOYMENTS.md`

## SDK

Published package: `@merklefi/sdk@0.1.5` — DIRECT only. Paymaster / ERC-4337 stays in frontend, NOT in npm.

```bash
npm init -y
npm install @merklefi/sdk@0.1.5 ethers dotenv
```

Verified from a fresh folder (NOT local SDK source):

```js
import { executeBundle } from "@merklefi/sdk";
// Both forms work in 0.1.5 - positional and object:
await executeBundle(signer, actions, { atomic: true });
await executeBundle(signer, actions, { atomic: false });
await executeBundle({ signer, actions, atomic: true });
```

- SEND `0.0001 ETH` NON-ATOMIC: Arbiscan `Success`, Block `337869129`, `Successes: []` is expected in `0.1.1` for NON-ATOMIC, check Arbiscan `Status` + Internal Transfers instead
- SEND `0.0001 ETH` ATOMIC: Arbiscan `Success`, `Successes: [ true ]`, `Atomic: true`
- Quickstart verified from npm 0.1.5 in a fresh folder: SEND 10 USDC + SWAP 0.01 WETH atomic, tx `[STRIPPED 66 bytes]`
- Tip for 1 action: `0.0000055 ETH` (`0.000005` base + `0.0000005` per action)

Local development (if you are editing the SDK itself):

```bash
cd sdk
npm run build
node ../scripts/test/sdk-smoke.mjs
```

- `sdk/src/pool.ts` — PoolFinder
- `sdk/src/vault.ts` — VaultFinder
- `sdk/src/constants.ts` — Real on-chain addresses, no dummy data
- Full tutorial: `sdk/BUNDLER-TUTORIAL.md`

## Frontend V2

Bundle builder app, aligned with landing page font and colors.

- Tools: Merkle Bundler, Coin Creator, Coin Manager, Batch Sender
- Docs: full
- TIP slider with minimum 0.000005 ETH
- One-click flow: CREATE_TOKEN -> CREATE_POOL -> ADD_LIQUIDITY

## Roadmap

- Mainnet launch (Arbitrum)
- Arbitrum Buildathon Sao Paulo 2027
- More DEX adapters + chains
- Next tools (planned, NOT in SDK `0.1.5` yet):
  - Batch Sender (frontend, already in Tools): frontend auto-splits >5 addresses into multiple bundles of 5. Native batch send for 100+ addresses in 1 bundle is future scope.
  - Telegram bot
  - Merkle AI assistant
  - Airdrop Rescue (atomic claim via Merkle tree + vesting, for compromised wallets)

## Links

- GitHub: https://github.com/merklefi-dev
- X: https://x.com/MerkleFI

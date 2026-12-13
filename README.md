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

Supported actions:
- SEND — send token to an address
- SWAP — swap token A to token B
- ADD_LP — add liquidity to a pool
- REMOVE_LP — remove liquidity from a position
- WRAP — wrap ETH to WETH
- UNWRAP — unwrap WETH to ETH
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
- Bundler V7: `0x35906D5aC4Dd02D748dcef54E80CF33db7D8EC50`

### 2. MerkleTokenFactory

Create your own token in 1 transaction.

- Name, symbol, supply, decimals, mintable, logo URI
- Creation fee goes to treasury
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
- Bundler V7 actions: `DEPOSIT_VAULT` (8), `WITHDRAW_VAULT` (9)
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

### Action Struct (V7)

All actions use the same 9-field struct, in fixed order:

```
actionType, adapter, tokenA, tokenB, to, amountA, amountB, deadline, data
```

| Enum | Action |
| :--- | :--- |
| 0 | SEND |
| 1 | SWAP |
| 2 | ADD_LP |
| 3 | REMOVE_LP |
| 4 | WRAP |
| 5 | UNWRAP |
| 6 | Reserved |
| 7 | CREATE_POOL |
| 8 | DEPOSIT_VAULT |
| 9 | WITHDRAW_VAULT |
| 10 | CREATE_TOKEN |

Data encoding:

| Action | Encoding |
| :--- | :--- |
| SWAP | `encode([uint24], [3000])` |
| ADD_LP | `encode([uint24, int24, int24], [3000, -887220, 887220])` |
| CREATE_POOL | `encode([uint24, uint160], [10000, sqrtPriceX96 from slot0()])` |
| CREATE_TOKEN | `encode([string, string, uint256, uint8, bool, string], [name, symbol, supply, 18, false, ""])` |
| Others | `0x` |

Notes:
- REMOVE_LP `amountA` is the LP NFT `tokenId`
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
CREATE_TOKEN (MyToken) -> CREATE_POOL (MyToken-USDC) -> ADD_LP (MyToken-USDC)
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
| ADD_LP | 19x |
| REMOVE_LP | 1x |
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
| MerkleBundlerV7 | `0x35906D5aC4Dd02D748dcef54E80CF33db7D8EC50` |
| MerklePaymasterV3 | `0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d` |
| Smart Account V0.6 | `0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2` |
| EntryPoint V0.6 | `0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789` |
| Token Factory | `0xC2F679445aa4d950959455B36a490872A4Dbd0d7` |
| Treasury | `0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426` |
| WETH | `0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a` |
| USDC (mock, 18 decimals) | `0xe323ABa063199b4F7fa29c981De1e37557ac634F` |

Full deployment history: see `docs/DEPLOYMENT.md`

## SDK

```bash
npm install
npx tsx scripts/test/test-50-bundles.ts
```

- `sdk/src/pool.ts` — PoolFinder
- `sdk/src/vault.ts` — VaultFinder
- `sdk/src/constants.ts` — Real on-chain addresses, no dummy data

## Frontend V2

Bundle builder app, aligned with landing page font and colors.

- Tools: Merkle Bundler, Coin Creator, Coin Manager, Batch Sender
- Docs: full
- TIP slider with minimum 0.000005 ETH
- One-click flow: CREATE_TOKEN -> CREATE_POOL -> ADD_LP

## Roadmap

- Mainnet launch (Arbitrum)
- Arbitrum Buildathon Sao Paulo 2027
- More DEX adapters + chains
- V8: native batch send for 100+ addresses in 1 bundle (future, not in V7 scope)

## Links

- GitHub: https://github.com/merklefi-dev
- X: https://x.com/MerkleFI

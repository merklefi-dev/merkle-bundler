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

Features:
- Atomic mode ON: if 1 action fails, all revert
- Atomic mode OFF: failed action is skipped, rest continue
- Dynamic TIP: baseTip + perActionTip per action
- Dynamic route finder across 5 DEXes

Live on Arbitrum Sepolia:
- Bundler V6: `0xac684F956ED2b95Fb0555f4F1fC650fAa3fE6AB3`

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
- User repays gas + 10% markup in USDC
- Keeper auto top-ups Paymaster deposit when it drops below 50%, by swapping treasury USDC to ETH

Live on Arbitrum Sepolia:
- Paymaster V2: `0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf`
- Smart Account V0.6: `0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2`

### 4. MerklePoolFinder

Finds the best route for swap and LP.

- Checks all fee tiers: 100, 500, 3000, 10000
- Checks all DEXes: UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3
- Picks the pool with the best liquidity and price
- Runs off-chain in the SDK, validated on-chain by the Bundler

No manual pair registration. Pairs are discovered automatically from DEX factories.

Live on Arbitrum Sepolia:
- `sdk/pool.ts` — `findBestPool(tokenA, tokenB)` reads on-chain liquidity

### 5. MerkleVault

Deposit and withdraw via Bundler, in the same bundle as swap and LP.

- Finds the best vault for your pair by on-chain TVL
- Deposit and withdraw are first-class Bundler actions, not adapter hacks
- Works with any ERC4626 vault
- Tested with MockVault on Sepolia: deposit 1 USDC -> 1 shares, withdraw 1 shares -> 1 USDC

Live on Arbitrum Sepolia:
- Bundler V6 actions: `DEPOSIT_VAULT` (8), `WITHDRAW_VAULT` (9)
- `sdk/vault.ts` — `findBestVault(pair, amount)` reads on-chain TVL

## How It Works

### Without Paymaster (EOA)

```
Pick actions -> SDK finds best route -> Sign 1 tx -> Bundler executes all
```

### With Paymaster (Smart Account, ERC-4337)

```
Pick actions -> SDK finds best route -> Create UserOp -> Smart Account calls Bundler -> Paymaster pays gas in USDC -> Bundler executes all
```

### Example Bundle

```
1. SWAP WETH -> USDC
2. SWAP USDC -> NVDAx
```

2 actions, 1 transaction, 1 signature.

### Example Vault Bundle

```
1. SWAP WETH -> USDC
2. DEPOSIT_VAULT USDC -> MockVault
```

2 actions, 1 transaction, 1 signature.

## Adapters

| DEX | Adapter |
| :--- | :--- |
| UniswapV3 | `0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23` |
| CamelotV3 | `0xc067521A7C60f9379475959FB20E4c7b55FA2F06` |
| CamelotV2 | `0xBe65710Afb2461A63A45749a78b4623F1d0B1918` |
| PancakeV3 | `0xAbcC685Ef8DfadAF296120df56f680C6c6a39062` |
| SushiV3 | `0x16672cAA148BAf917c8ccF2A403A18049CF87193` |

Adapters are pluggable. To add a new DEX, deploy a new adapter and call `addAdapter`. The Bundler does not need to be redeployed.

## Quickstart

```shell
npm install
npx hardhat compile
npx --yes tsx sdk/tests/test-pool-finder.ts
npx --yes tsx sdk/tests/test-vault-v6.ts
```

## Full Deployments

See [DEPLOYMENTS.md](./DEPLOYMENTS.md) for all addresses, all test transactions, pools, tokens, and deprecated contracts.

[View Bundler V6 on Arbiscan](https://sepolia.arbiscan.io/address/0xac684F956ED2b95Fb0555f4F1fC650fAa3fE6AB3)

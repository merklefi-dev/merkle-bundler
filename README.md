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

Features:
- Atomic mode ON: if 1 action fails, all revert
- Atomic mode OFF: failed action is skipped, rest continue
- Dynamic TIP: baseTip + perActionTip per action
- Dynamic route finder across 5 DEXes

Live on Arbitrum Sepolia:
- Bundler V5: `0xa164F11dC883Cb740303CC744C297B9fEB3dF978`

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

### 4. MerklePoolFinder (In Progress)

Finds the best route for swap and LP.

- Checks all fee tiers: 100, 500, 3000, 10000
- Checks all DEXes: UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3
- Picks the pool with the best liquidity and price
- Runs off-chain in the SDK, validated on-chain by the Bundler

No manual pair registration. Pairs are discovered automatically from DEX factories.

### 5. MerkleSDK (In Progress)

SDK for builders and searchers.

- Find best route
- Build a bundle
- Simulate before execute
- Execute 1 transaction

Target: publish as `@merklefi/sdk` with 1 demo app.

### 6. MerkleVault (Planned)

Route finder to external DEX vaults.

- MerkleFi does not run its own vaults
- It finds the best external vault for your token pair
- Deposit and withdraw via Bundler actions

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
npx --yes tsx sdk/tests/test-5-bundles.ts
```

## Full Deployments

See [DEPLOYMENTS.md](./DEPLOYMENTS.md) for all addresses, all test transactions, pools, tokens, and deprecated contracts.

[View Bundler V5 on Arbiscan](https://sepolia.arbiscan.io/address/0xa164F11dC883Cb740303CC744C297B9fEB3dF978)

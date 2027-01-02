# MerkleFi SDK - Bundler Tutorial

## 6 Rules For Smooth Transactions - READ THIS FIRST

If even 1 is missed, FAILs become random. These are the 6 required logics that made 50/50 PASS:

### 1. `aggregatePulls` - Merge PULLs per token
```typescript
// PULL WETH 0.001 + PULL WETH 0.001 = PULL WETH 0.002 (1x only)
// Do NOT send PULL multiple times
```
If not merged, the bundler pulls multiple times, balance is deducted twice, TX fails. The SDK now auto-merges PULLs per token inside `executeBundle`.

### 2. `ADD_LIQUIDITY` must run first
```typescript
rest.sort((a, b) => ADD_LIQUIDITY first)
```
ADD_LIQUIDITY needs WETH + USDC balance. If SWAP runs first, USDC is already used, ADD_LIQUIDITY fails due to insufficient balance.

### 3. Max 7 actions per bundle
```typescript
if (cur + expanded > 7) continue;
```
Bundler only accepts max 7 user actions. PULL is not counted. More than that reverts directly.

### 4. Token name MUST be unique per run
```typescript
const RUN = Date.now().toString().slice(-6);
const name = `Test${RUN}${i}`;
const symbol = `T${RUN}${i}`.slice(0, 10);
```
If `Test123` is used twice, the second `CREATE_TOKEN` reverts because the symbol already exists.

### 5. ADD_LIQUIDITY ratio must be realistic
```typescript
// WRONG: 0.001 WETH + 0.001 USDC
// CORRECT: 0.001 WETH + 3 USDC
```
WETH price is ~3000 USDC. If you pass 0.001 USDC, the pool rejects it because the ratio is off.

NOTE: ADD_LIQUIDITY fails if the pool does not exist yet. If there is no pool for the token pair, you MUST call CREATE_POOL first, then ADD_LIQUIDITY. ADD_LIQUIDITY does NOT create a pool automatically.

### 6. `deadline` + `gasLimit` + `tip`
```typescript
deadline = now + 3600 // 1 hour
gasLimit = 5000000
tip = baseTip (0.000005) + perActionTip (0.0000005 * actionCount)
```
- `deadline` passed -> TX expired
- `gasLimit` too small -> out of gas mid-execution
- `tip` too low -> bundler rejects, TX reverts

Required SDK functions: `executeBundle()`, `aggregatePulls()`, `buildForAction()`, `previewBundlerTip()`, `getQuote() / findRoute()`.

## Conclusion

SDK `@merklefi/sdk` works end-to-end on Arbitrum Sepolia, with Robinhood Chain Testnet and Base Sepolia supported through CONTRACTS_BY_CHAIN (see Chains below). Current version: 0.1.7.

Verified transactions:

- Swap: see TX below
- Token Launch Full: `CREATE_TOKEN -> CREATE_POOL -> ADD_LP` in 1 run, token `Test7771221 / T7771221` at `0x46c04a67003d19065d917b013ab28459E62e0DDc`
- Test 50 Bundle: `50/50 PASS` via SDK DIRECT (odd = ATOMIC, even = NON-ATOMIC)
- SEND via public npm `@merklefi/sdk@0.1.1` (fresh folder, NOT local SDK): NON-ATOMIC + ATOMIC both `Success` on Arbiscan Sepolia, see section `Verified via public npm 0.1.1` below

Verified swap transaction:

- TX: `0x2555e5bc536f989d9d3418645b983f2383bf037d217d7bef0ba041e56b3077bb`
- Action: `0.001 WETH -> USDC` via Bundler
- Tip: `0.0000055 ETH` (0.000005 base + 0.0000005 per action)

Verified functions:

- `getTokenAddress`
- `getQuote`
- `findRoute`
- `findBestRoute`
- `executeBundle`

## Prerequisites

1. Node.js 18+ installed
2. Wallet with WETH on Arbitrum Sepolia
3. Wallet with ETH on Arbitrum Sepolia for gas + tip (at least 0.001 ETH)
4. `.env` file with `PRIVATE_KEY` (test wallet only, never main wallet, never commit)

```env
PRIVATE_KEY=0x...
RPC_URL=https://sepolia-rollup.arbitrum.io/rpc
```

## Install

Use npm, the package is published for public use.

```bash
npm init -y
npm install @merklefi/sdk ethers dotenv
```

Verify the dist is fresh: after `npm run build`, `dist/executeBundle.js` must contain no `console.log("DEBUG` and `gasLimit` must be `5000000`, not `500000`.

## Addresses (Arbitrum Sepolia)

- Bundler: `0xfe0E7ccDf4039d3082253a7Ee513a42db64bacDa`
- Paymaster (ERC-4337 v0.7): `0x785a222CB3Afb00b3B888D83aAe40F51768b8A98`. Legacy v0.6: `0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d`
- WETH: `0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a`
- USDC: `0xe323ABa063199b4F7fa29c981De1e37557ac634F`
- TSLAx: `0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea`
- Vault: `0xb7C1B7658dB42126fDaC9b67Dbee6BE9013C2419`
- Pool WETH/USDC 3000: `0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43`

Note: USDC on this testnet uses `18` decimals, not `6`. Use `parseUnits(x, 18)` for USDC everywhere, never `parseUnits(x, 6)`.

## Chains

Defaults target Arbitrum Sepolia (421614). For Robinhood Chain Testnet (46630) or Base Sepolia (84532), import CONTRACTS_BY_CHAIN, pass that chain bundler as the bundlerAddress option to executeBundle, use that chain weth/usdc/usdcDecimals (6 on both, not 18), and pass chainId to findRoute. Mainnet is not deployed yet.

## Valid adapters on Bundler (Arbitrum Sepolia)

- UniswapV3: `0x28f006145Ff437807adf3Bc588c84B0007223598` - true
- CamelotV3: `0x01b5a1cD1c95a7A0c1A23d69F8d28Cb6262635A9` - true
- CamelotV2: `0xDAB6e916d56A1E10AC00F5b49bDABc127993fc86` - true
- PancakeV3: `0x24E1c59afF0AC3648bDE1e6d5a780B4ad660631B` - true
- SushiV3: `0x16672cAA148BAf917c8ccF2A403A18049CF87193` - true

WARNING: Do NOT use `0x3958e50358beb67E88A305Cb83f8482d65608767` for UniswapV3. It is an old adapter, `isAdapter = false` on V9, it will always revert.

## Correct function signatures

```ts
getQuote(provider, tokenIn, tokenOut, amountIn)
findRoute(provider, tokenIn, tokenOut, amountIn)
findBestRoute(provider, tokenIn, tokenOut, amountIn)
executeBundle(signer, actions, options?)
```

`executeBundle` in the fixed version uses this signature:

```ts
executeBundle(signer, actions, {
  atomic?: boolean,
  extraEth?: bigint,
  estimatedGasFee?: bigint,
  value?: bigint,
  deadline?: number,
  referrer?: string,
})
```

It is no longer `executeBundle(signer, actions, 0n, 0n)`. The old form is read as `options = 0n`, not as `estimatedGasFee + extraEth`.

Rules:

- `provider` is ALWAYS first for `getQuote` / `findRoute` / `findBestRoute`.
- `tokenIn` / `tokenOut` MUST be address `0x...`, not symbol `"WETH"`.
- After the `getQuote.ts` fix, symbol is auto-resolved to address.
- `amountIn` is `bigint`.

Wrong (do not copy):

```js
getQuote("WETH", "USDC", amountIn, provider)
executeBundle(signer, actions, 0n, 0n) // old signature, do not use
```

Correct:

```js
getQuote(provider, WETH_ADDRESS, USDC_ADDRESS, amountIn)
getQuote(provider, "WETH", "USDC", amountIn) // after getQuote fix
executeBundle(signer, actions, { atomic: true })
executeBundle(signer, actions, { atomic: false, extraEth: wrapAmount })
```

## Transaction Structure - READ THIS FIRST

A bundle is NOT one swap. A bundle is an array of actions that run in order, in ONE transaction.

Max 5 user actions per bundle. PULL is not counted.

### The Action Object

Every action MUST have these 9 fields. No field can be empty, no field can be skipped.

- `actionType` - Number. What to do. `6` = PULL, `1` = SWAP. See list below.
- `adapter` - Address. Which DEX adapter to use. For PULL, MUST be zero address. For SWAP, MUST be a registered adapter from the list above.
- `tokenA` - Address. Input token. For PULL and SWAP in this tutorial, this is WETH.
- `tokenB` - Address. Output token. For PULL, MUST be zero address. For SWAP, this is USDC.
- `to` - Address. Who receives the result. Always your own wallet address.
- `amountA` - Bigint. How much input token to use. Example: `ethers.parseEther("0.001")`.
- `amountB` - Bigint. Minimum output token you accept. For TEST only, use `0n`. For MAINNET, NEVER use `0n`, always use a real minOut to avoid sandwich attack.
- `deadline` - Number. Unix timestamp in seconds. Use `Math.floor(Date.now() / 1000) + 3600`. If the transaction runs after deadline, it reverts. Exception: PULL / CREATE_TOKEN / SEND / WRAP / UNWRAP / CREATE_POOL / VAULT use `deadline: 0`, not the global deadline. In `executeBundle`, `a.deadline ?? deadline` keeps `0` as `0`.
- `data` - Hex string. Extra data for the adapter. For PULL, MUST be `"0x"`. For SWAP on UniswapV3, MUST be encoded fee. See below.

### Action Types

Complete list. Use these exact numbers. Do NOT guess, do NOT use other numbers.

- `0` = SEND - Send tokenA to another wallet. Use `to` as recipient, `amountA` as amount to send.
- `1` = SWAP - Swap tokenA to tokenB inside the Bundler. MUST be after PULL.
- `2` = ADD_LIQUIDITY - Add tokenA + tokenB as liquidity to a pool. In `constants.ts` the name is `ADD_LIQUIDITY`, NOT `ADD_LP`. Writing `ACTIONS.ADD_LP` fails the build with `TS2339`.
- `3` = REMOVE_LIQUIDITY - Remove liquidity from a pool, receive tokenA + tokenB back. In `constants.ts` the name is `REMOVE_LIQUIDITY`, NOT `REMOVE_LP`.
- `4` = WRAP - Wrap native ETH to WETH. `tokenA` is ETH, `tokenB` is WETH.
- `5` = UNWRAP - Unwrap WETH back to native ETH. `tokenA` is WETH, `tokenB` is ETH.
- `6` = PULL - Move tokens from your wallet INTO the Bundler. MUST be first before any action that uses those tokens.
- `7` = CREATE_POOL - Create a new pool for tokenA + tokenB.
- `8` = DEPOSIT_VAULT - Deposit tokenA into an external vault.
- `9` = WITHDRAW_VAULT - Withdraw tokenA from an external vault.
- `10` = CREATE_TOKEN - Create a new token via Factory.
- `11` = SUPPLY - Supply tokenA to a lending market via its adapter (Morpho, Aave V3).
- `12` = SUPPLY_COLLATERAL - Supply tokenA as collateral.
- `13` = BORROW - Borrow tokenA against supplied collateral.
- `14` = REPAY - Repay borrowed tokenA. amountA ALL repays the full debt.
- `15` = WITHDRAW_LENDING - Withdraw supplied tokenA. amountA ALL withdraws everything.
- `16` = WITHDRAW_COLLATERAL - Withdraw collateral tokenA. amountA ALL withdraws everything.
- `17` = CLAIM_FEES - Claim LP fees. amountA is the LP NFT tokenId.
- `18` = CLAIM_REWARDS - Claim rewards via the adapter.

Lending market goes in data: abi.encode(MarketParams) for Morpho, abi.encode(asset) for Aave. The adapter must be registered on the bundler.

For a simple swap, you ONLY need 2 actions: PULL (6) then SWAP (1). Nothing else.

### Why Order Matters

The SDK now auto-orders inside `executeBundle`:

1. All PULLs are merged per token (`aggregatePulls`)
2. PULLs are placed first
3. `ADD_LIQUIDITY` is placed first among the remaining actions

So you can pass actions as-is and the SDK fixes the order. You still must write the PULLs yourself — the SDK only reorders them, it does not create them.

If you call the Bundler directly without the SDK, ordering is manual:

- If you put SWAP first without PULL, the Bundler has no tokens, SWAP will revert.
- If you put PULL after SWAP, SWAP runs with zero balance, SWAP will revert.
- Correct order is ALWAYS: PULL (6) first, then SWAP (1).

### Why Data Matters

- PULL does not need extra data, so `data` is `"0x"`.
- SWAP on UniswapV3 needs to know which fee pool to use: 500 = 0.05 percent, 3000 = 0.3 percent, 10000 = 1 percent.
- You MUST encode it like this: `ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000])`.
- If you put `"0x"` for SWAP, the adapter cannot decode the fee, transaction reverts with `0x2423c735...0001`, which means action index 1 (SWAP) failed.

### ATOMIC vs NON-ATOMIC

```js
await executeBundle(wallet, actions, { atomic: true });  // 1 failure = whole bundle reverts
await executeBundle(wallet, actions, { atomic: false }); // 1 failure = others still run, tx status = 1
```

Do NOT trust a `PASS` in `NON-ATOMIC` at 100 percent. A `NON-ATOMIC` run that reports `PASS` can still contain one failed action hidden by `try/catch`. For real validation, use `ATOMIC` or check the `ActionFailed` event in the receipt.

IMPORTANT - `Successes: []` in NON-ATOMIC does NOT mean failed:
- In `0.1.1`, the NON-ATOMIC path does not parse the `BundleExecuted` event, so `result.successes` comes back as `[]` even when the TX succeeded on-chain.
- The source of truth is Arbiscan `Status: Success` + Internal Transfers, NOT `result.successes`.
- In ATOMIC path, `result.successes` is populated, for example `Successes: [ true ]`.

### gasLimit

```ts
// WRONG, causes ADD_LIQUIDITY + CREATE_TOKEN to run out of gas:
gasLimit: 500000

// CORRECT, same as manual:
gasLimit: 5000000
```

`ADD_LIQUIDITY` (2x PULL + mint NFT) + `CREATE_TOKEN` (deploy a new contract) need more than 500k. The error looks like `transaction execution reverted, data=null`, but it is only out of gas.

### Tip / value — do not calculate manually

`executeBundle` already calculates it:

```ts
preview = previewBundleCost(userCount, 0, createTokenCount)
// userCount = actions WITHOUT PULL
// total = tip + factoryFees
// valueToSend = total + ethNeeded + extraEth
// ethNeeded = SEND ETH + WRAP only
```

Do not send `value` manually. A wrong manual value reverts the tx.

## Step 1 - Setup wallet and provider

```js
import "dotenv/config";
import { ethers } from "ethers";
import * as sdk from "@merklefi/sdk";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const provider = new ethers.JsonRpcProvider(RPC);
const signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const myAddr = await signer.getAddress();
console.log("Signer:", myAddr);
```

## Step 2 - Approve Bundler

Bundler must be allowed to pull WETH from your wallet. Skip if allowance is already large.

```js
const WETH = sdk.getTokenAddress("WETH");
const BUNDLER = sdk.BUNDLER;

const weth = new ethers.Contract(WETH, [
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
], signer);

const bal = await weth.balanceOf(myAddr);
console.log("WETH balance:", ethers.formatEther(bal));
if (bal < ethers.parseEther("0.001")) {
  console.log("STOP: WETH less than 0.001, fund WETH testnet first");
  process.exit(0);
}

const allow = await weth.allowance(myAddr, BUNDLER);
console.log("Allowance:", ethers.formatEther(allow));
if (allow < ethers.parseEther("0.001")) {
  console.log("Approving Bundler...");
  const txA = await weth.approve(BUNDLER, ethers.MaxUint256);
  await txA.wait();
  console.log("Approved:", txA.hash);
}
```

## Step 3 - Find route

```js
const USDC = sdk.getTokenAddress("USDC");
const amountIn = ethers.parseEther("0.001");
const route = await sdk.findRoute(provider, WETH, USDC, amountIn);
console.log(route);
console.log("amountOut quote:", route.amountOut.toString());
```

Check adapter is registered before using it:

```js
const bundler = new ethers.Contract(BUNDLER, [
  "function isAdapter(address) view returns (bool)",
], provider);
console.log(await bundler.isAdapter(route.adapter));
```

For this tutorial, use Uniswap adapter that is verified registered:

```js
const UNISWAP_ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";
```

## Step 4 - Build actions (ORDER MATTERS)

Build the actions array exactly like below. Do NOT change PULL data. Do NOT leave SWAP data empty. The SDK reorders PULLs, but the PULLs must still exist.

Instruction for Action 1 - PULL:

- `actionType` is `6`
- `adapter` is zero address, because PULL does not use a DEX
- `tokenA` is WETH, the token you want to pull
- `tokenB` is zero address, because PULL has no output token
- `to` is your wallet
- `amountA` is `amountIn`, the amount to pull
- `amountB` is `0n`, PULL does not use amountB
- `deadline` is `0` for PULL, NOT global deadline
- `data` is `"0x"`, PULL needs no extra data

Instruction for Action 2 - SWAP:

- `actionType` is `1`
- `adapter` is `UNISWAP_ADAPTER`, the verified adapter above
- `tokenA` is WETH, input token
- `tokenB` is USDC, output token
- `to` is your wallet, you receive USDC
- `amountA` is `amountIn`, same amount as PULL
- `amountB` is `0n` for TEST only, use real minOut on mainnet
- `deadline` is `now + 3600`
- `data` is `encode(["uint24"], [3000])`, this tells Uniswap to use 0.3 percent fee pool. NEVER use `"0x"` here.

```js
const deadline = Math.floor(Date.now() / 1000) + 3600;
const ZERO_ADAPTER = "0x0000000000000000000000000000000000000000";

const actions = [
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 1,
    adapter: UNISWAP_ADAPTER,
    tokenA: WETH,
    tokenB: USDC,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline,
    data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]),
  },
];
```

## Step 5 - Execute bundle

Call `executeBundle` with signer, actions array, and options object.

- `atomic: true` = 1 failure, whole bundle reverts. Use this for validation.
- `atomic: false` = 1 failure, others still run.
- Tip is auto-calculated inside `executeBundle` via `previewBundleCost`.
- Do not send `value` manually.

```js
const res = await sdk.executeBundle(signer, actions, { atomic: true });
console.log("TX HASH:", res.hash);
console.log("Tip:", res.tip.toString());
console.log("DONE");
```

Expected output:

```
TX HASH: 0x2555e5bc536f989d9d3418645b983f2383bf037d217d7bef0ba041e56b3077bb: 5500000000000
DONE
```

## Step 6 - Verify

1. Check TX on Arbiscan Sepolia. It must show `executeActions` success.
2. Check `USDC.balanceOf(wallet)` increased. If USDC did not increase, the bundle reverted.

## Verified via public npm 0.1.1 - SEND, ATOMIC + NON-ATOMIC

This is the minimal proof that the published package works from a clean folder, without local SDK source. Tested in a fresh folder `test-npm-011` with `npm install @merklefi/sdk@0.1.1 ethers dotenv`.

### Wrong calls - do NOT copy

These two mistakes were hit during the live verification, and both produce confusing errors:

```js
// WRONG 1 - object form, actions becomes undefined:
executeBundle({ signer, actions, atomic: false })
// Error: Cannot read properties of undefined (reading 'filter')

// WRONG 2 - high-level Action form, SDK expects the low-level struct:
executeBundle(signer, [{ type: "SEND", token, amount }], { atomic: false })
// Error: action fields are missing, TX reverts or build fails
```

### Correct call - SEND via npm

```js
import "dotenv/config";
import { ethers } from "ethers";
import { executeBundle } from "@merklefi/sdk";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const provider = new ethers.JsonRpcProvider(RPC);
const signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const myAddr = await signer.getAddress();
console.log("Signer:", myAddr);

const deadline = Math.floor(Date.now() / 1000) + 3600;

const actions = [
  {
    actionType: 0, // SEND
    adapter: ethers.ZeroAddress,
    tokenA: ethers.ZeroAddress, // ETH
    tokenB: ethers.ZeroAddress,
    to: myAddr,
    amountA: ethers.parseEther("0.0001"),
    amountB: 0n,
    deadline,
    data: "0x",
  },
];

// NON-ATOMIC:
const result = await executeBundle(signer, actions, { atomic: false });

// ATOMIC - same actions, only this line changes:
const resultAtomic = await executeBundle(signer, actions, { atomic: true });

console.log("Hash:", result.hash);
console.log("Successes:", result.successes);
console.log("Atomic:", result.atomic);
console.log("Tip:", result.tip?.toString());
```

### Verified results - NON-ATOMIC

- TX: `0x3c90b2a996a56490d017f90a4c6ecea4e41b909da003876b8bfefb54a91045d4`
- Block: `337869129`, Confirmed by Sequencer
- Arbiscan Status: `Success`
- Log output: `Hash: 0x3c90...`, `Successes: []`, `Atomic: false`, `Tip: 5500000000000`
- Internal Transfers on Arbiscan:
  - `Transfer 0.0001 ETH` Bundler V7 -> signer (this is the SEND, it worked)
  - `Transfer 0.000055 ETH` Bundler V7 -> Treasury `0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426` (this is the tip)
- Value: `0.0001055 ETH` = `0.0001` SEND + `0.0000055` tip
- Tip math: `0.000005` base + `0.0000005` per 1 action = `0.0000055 ETH`

`Successes: []` here is expected for NON-ATOMIC in `0.1.1`. Do NOT treat it as failure. Arbiscan `Success` + Internal Transfers prove it worked.

### Verified results - ATOMIC

- Same SEND `0.0001 ETH`, same Action struct, only `{ atomic: true }`
- Log output: `Atomic: true`, `Successes: [ true ]`
- Arbiscan Status: `Success`
- If any action had failed in ATOMIC mode, the whole bundle would revert and nothing would move. `Successes: [ true ]` means the bundle executed fully.

### How to verify yourself

1. Open the TX on Arbiscan Sepolia: `https://sepolia.arbiscan.io/tx/<hash>`
2. Check `Status: Success`
3. Check `Internal Transactions` for the `Transfer` lines above
4. If `Status: Fail` / `Reverted`, the TX was submitted but reverted on-chain - check Troubleshooting below, do NOT blame `Successes: []` alone.


## Full example file

Create any file in your own project, for example `index.mjs`. The filename is up to you. Paste this full file, then run it with `node index.mjs` from your own project folder.

```js
import "dotenv/config";
import { ethers } from "ethers";
import * as sdk from "@merklefi/sdk";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const provider = new ethers.JsonRpcProvider(RPC);
const signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const myAddr = await signer.getAddress();
console.log("Signer:", myAddr);

const WETH = sdk.getTokenAddress("WETH");
const USDC = sdk.getTokenAddress("USDC");
const BUNDLER = sdk.BUNDLER;

const WETH_ABI = [
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
];
const weth = new ethers.Contract(WETH, WETH_ABI, signer);

const bal = await weth.balanceOf(myAddr);
console.log("WETH balance:", ethers.formatEther(bal));
if (bal < ethers.parseEther("0.001")) {
  console.log("STOP: WETH less than 0.001, fund WETH testnet first");
  process.exit(0);
}

const allow = await weth.allowance(myAddr, BUNDLER);
console.log("Allowance:", ethers.formatEther(allow));
if (allow < ethers.parseEther("0.001")) {
  console.log("Approving Bundler...");
  const txA = await weth.approve(BUNDLER, ethers.MaxUint256);
  await txA.wait();
  console.log("Approved:", txA.hash);
}

const amountIn = ethers.parseEther("0.001");
const route = await sdk.findRoute(provider, WETH, USDC, amountIn);
console.log("Route (quote only):", route);
console.log("amountOut quote:", route.amountOut.toString());

const deadline = Math.floor(Date.now() / 1000) + 3600;
const ZERO_ADAPTER = "0x0000000000000000000000000000000000000000";
const UNISWAP_ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";

const actions = [
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 1,
    adapter: UNISWAP_ADAPTER,
    tokenA: WETH,
    tokenB: USDC,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline,
    data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]),
  },
];

console.log("Executing bundle with Uniswap adapter 0x6e8e...");
const res = await sdk.executeBundle(signer, actions, { atomic: true });
console.log("TX HASH:", res.hash);
console.log("Tip:", res.tip.toString());
console.log("DONE");
```

## Code for All 11 Actions - Copy This

Rule for ALL actions below: If an action uses tokens from your wallet, you MUST put PULL (6) FIRST. The Bundler starts with zero balance. No PULL = revert.

PULL is the only action that moves tokens from your wallet into the Bundler. All other actions use tokens that are ALREADY inside the Bundler.

Each example below is a complete `actions` array you can paste directly into `executeBundle`. Change only the addresses, amounts, and `to` to your own values.

Deadline rule in the examples below: PULL / SEND / WRAP / UNWRAP / CREATE_POOL / VAULT / CREATE_TOKEN use `0`, SWAP / ADD_LIQUIDITY / REMOVE_LIQUIDITY use the global `deadline`.

### 0 - SEND - Send token to another wallet

Instruction: PULL first to bring token into Bundler, then SEND to recipient. `tokenA` is token to send, `to` is recipient, `amountA` is amount to send. `adapter` is zero address, `tokenB` is zero address, `data` is `"0x"`.

```js
const actions = [
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 0,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: "0xRecipientAddressHere",
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
];
```

SEND ETH (native) — no PULL, because ETH is not ERC20, `value` is calculated automatically by the SDK from `ethNeeded`:

```js
const actions = [
  {
    actionType: 0,
    adapter: ZERO_ADAPTER,
    tokenA: ZERO_ADAPTER,
    tokenB: ZERO_ADAPTER,
    to: "0xRecipientAddressHere",
    amountA: ethers.parseEther("0.001"),
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
];
```

### 1 - SWAP - Swap tokenA to tokenB

Instruction: PULL first, then SWAP. `adapter` MUST be registered adapter. `data` MUST be encoded fee. NEVER `"0x"` for SWAP.

```js
const actions = [
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 1,
    adapter: UNISWAP_ADAPTER,
    tokenA: WETH,
    tokenB: USDC,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline,
    data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]),
  },
];
```

### 2 - ADD_LIQUIDITY - Add liquidity

Instruction: PULL tokenA first, PULL tokenB second, then ADD_LIQUIDITY. You need TWO PULLs because you use TWO tokens. `tokenA` is token0, `tokenB` is token1, `amountA` is amount token0, `amountB` is amount token1. `data` is encoded fee + tickLower + tickUpper. Use full range `-887220` to `887220` for test, use real tick range on mainnet.

Ratio must be correct. `0.001 WETH ~ 3 USDC` on this testnet. Do NOT use `0.001 WETH + 0.001 USDC` — ratio is off by 3000x, mint reverts. In `ATOMIC` it shows as fail, in `NON-ATOMIC` it shows as false PASS.

```js
const amountA = ethers.parseEther("0.001");
const amountB = ethers.parseUnits("3", 18); // USDC testnet decimals 18, NOT 6
const actions = [
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountA,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: USDC,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountB,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 2,
    adapter: UNISWAP_ADAPTER,
    tokenA: WETH,
    tokenB: USDC,
    to: myAddr,
    amountA: amountA,
    amountB: amountB,
    deadline,
    data: ethers.AbiCoder.defaultAbiCoder().encode(
      ["uint24", "int24", "int24"],
      [3000, -887220, 887220]
    ),
  },
];
```

### IMPORTANT: Pool must exist before ADD_LIQUIDITY

ADD_LIQUIDITY does NOT create a pool. If the pool for the token pair does not exist yet, ADD_LIQUIDITY will always revert, even if the ratio and amounts are correct.

Correct order when the pool does not exist yet:

1. `CREATE_POOL` first - create the pool for tokenA + tokenB (Step: CREATE_POOL section)
2. `ADD_LIQUIDITY` second - add liquidity to the pool you just created

If the pool already exists, skip step 1 and call ADD_LIQUIDITY directly.

How to check if a pool exists: call `findRoute` / `getQuote` for the pair first. If it returns `null` / `amountOut: 0n` and you know the tokens are valid, the pool most likely does not exist yet - create it first.

Do NOT combine `ADD_LIQUIDITY + REMOVE_LIQUIDITY` in 1 `ATOMIC` bundle. Split into 2 bundles.

### 3 - REMOVE_LIQUIDITY - Remove liquidity

Instruction: `amountA` is the **tokenId** of the NFT position, NOT the LP token amount. `tokenA` is token0, `tokenB` is token1, `data` is `"0x"` (not encoded fee/tick). Use a `tokenId` that actually exists and belongs to your wallet. If the `tokenId` does not exist or was already removed, in `ATOMIC` the whole bundle reverts.

```js
const tokenId = 4304n; // replace with your own tokenId, check on Arbiscan / position manager
const actions = [
  {
    actionType: 3,
    adapter: UNISWAP_ADAPTER,
    tokenA: WETH,
    tokenB: USDC,
    to: myAddr,
    amountA: tokenId,
    amountB: 0n,
    deadline,
    data: "0x",
  },
];
```

### 4 - WRAP - Wrap ETH to WETH

Instruction: WRAP converts ETH that is already inside the Bundler into WETH. `tokenA` is zero address (ETH), `tokenB` is zero address, `amountA` is ETH amount to wrap, `data` is `"0x"`. `value` for WRAP is calculated automatically by the SDK from `ethNeeded`, you do not need to send `extraEth` manually with the new signature — but if you want it explicit, use `executeBundle(signer, actions, { atomic: true, extraEth: wrapAmount })`.

```js
const wrapAmount = ethers.parseEther("0.001");
const actions = [
  {
    actionType: 4,
    adapter: ZERO_ADAPTER,
    tokenA: ZERO_ADAPTER,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: wrapAmount,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
];
const res = await sdk.executeBundle(signer, actions, { atomic: true });
```

### 5 - UNWRAP - Unwrap WETH to ETH

Instruction: Do NOT UNWRAP alone if the wallet has no WETH. The correct pattern is `WRAP + UNWRAP` in sequence, or PULL WETH first if you already hold WETH. `tokenA` is WETH, `tokenB` is zero address, `amountA` is WETH amount to unwrap, `to` is wallet that receives ETH, `data` is `"0x"`.

```js
const actions = [
  {
    actionType: 4,
    adapter: ZERO_ADAPTER,
    tokenA: ZERO_ADAPTER,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 5,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
];
```

If you already hold WETH:

```js
const actions = [
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 5,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
];
```

### 6 - PULL - Pull token into Bundler

Instruction: This is the first action in almost every bundle. `adapter` is zero address, `tokenB` is zero address, `amountA` is amount to pull, `data` is `"0x"`. You MUST approve Bundler to spend this token first (Step 2). If allowance is low, PULL reverts.

```js
const actions = [
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: WETH,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
];
```

### 7 - CREATE_POOL - Create new pool

Instruction: No PULL needed, CREATE_POOL does not use tokens. `tokenA` is token0, `tokenB` is token1, `amountA` is `0n`, `amountB` is `0n`, `adapter` is DEX adapter for that pool, `data` is encoded fee + sqrtPriceX96 live from an existing pool. NOT only `encode(["uint24"], [3000])`. Pool MUST NOT exist yet. If pool already exists, revert.

```js
const poolC = new ethers.Contract(
  "0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43",
  ["function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)"],
  provider
);
const slot0 = await poolC.slot0();
const createPoolData = ethers.AbiCoder.defaultAbiCoder().encode(
  ["uint24", "uint160"],
  [10000, slot0[0]]
);

const actions = [
  {
    actionType: 7,
    adapter: UNISWAP_ADAPTER,
    tokenA: WETH,
    tokenB: USDC,
    to: myAddr,
    amountA: 0n,
    amountB: 0n,
    deadline: 0,
    data: createPoolData,
  },
];
```

Do not use `sqrtPriceX96: 0` / hardcoded.

### 8 - DEPOSIT_VAULT - Deposit into vault

Instruction: PULL token first, then DEPOSIT_VAULT. In V9, `tokenA` is vault address, `tokenB` is token to deposit, `adapter` is zero address, `amountA` is amount to deposit, `amountB` is `0n`, `data` is `"0x"` unless vault needs extra data. `to` is wallet that receives vault shares.

```js
const VAULT = "0xb7C1B7658dB42126fDaC9b67Dbee6BE9013C2419";
const actions = [
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: USDC,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 8,
    adapter: ZERO_ADAPTER,
    tokenA: VAULT,
    tokenB: USDC,
    to: myAddr,
    amountA: amountIn,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
];
```

### 9 - WITHDRAW_VAULT - Withdraw from vault

Instruction: PULL vault shares first, then WITHDRAW. `tokenA` is vault address, `tokenB` is zero address, `amountA` is vault shares amount to burn, `amountB` is `0n`, `data` is `"0x"`. `to` is wallet that receives the underlying token.

```js
const VAULT = "0xb7C1B7658dB42126fDaC9b67Dbee6BE9013C2419";
const sharesAmount = 100000n;
const actions = [
  {
    actionType: 6,
    adapter: ZERO_ADAPTER,
    tokenA: VAULT,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: sharesAmount,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 9,
    adapter: ZERO_ADAPTER,
    tokenA: VAULT,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: sharesAmount,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
];
```

### 10 - CREATE_TOKEN - Create new token

Instruction: No PULL needed. `tokenA` is zero address, `tokenB` is zero address, `adapter` is zero address, `amountA` is `0n`, `amountB` is `0n`, `deadline` is `0`, `data` is encoded name + symbol + totalSupply + decimals + isMintable + metadata. NOT `["string","string","uint8"]` only. Factory fee is paid via tip, you do NOT send fee manually. Name and symbol MUST NOT be empty, and MUST be unique per run — if you reuse `Test1` / `TST1`, the second run will fail with duplicate.

```js
const RUN = Date.now().toString().slice(-6);
const name = `Test${RUN}1`;
const symbol = `T${RUN}1`.slice(0, 10);
const actions = [
  {
    actionType: 10,
    adapter: ZERO_ADAPTER,
    tokenA: ZERO_ADAPTER,
    tokenB: ZERO_ADAPTER,
    to: myAddr,
    amountA: 0n,
    amountB: 0n,
    deadline: 0,
    data: ethers.AbiCoder.defaultAbiCoder().encode(
      ["string", "string", "uint256", "uint8", "bool", "string"],
      [name, symbol, ethers.parseEther("1000000"), 18, false, ""]
    ),
  },
];
```

### How to combine actions in one bundle

You can combine multiple actions in ONE transaction. Example: PULL + SWAP + ADD_LIQUIDITY + SEND in one bundle. Order MUST be logical: PULL first, then use tokens, then send result. NEVER put an action before the PULL that supplies its tokens. The SDK reorders PULLs, but the PULLs must still exist.

Max 5 user actions per bundle (PULL not counted).

```js
const actions = [
  { actionType: 6, adapter: ZERO_ADAPTER, tokenA: WETH, tokenB: ZERO_ADAPTER, to: myAddr, amountA: amountIn, amountB: 0n, deadline: 0, data: "0x" },
  { actionType: 1, adapter: UNISWAP_ADAPTER, tokenA: WETH, tokenB: USDC, to: myAddr, amountA: amountIn, amountB: 0n, deadline, data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]) },
];
const res = await sdk.executeBundle(signer, actions, { atomic: true });
```

## Chained Swap - WETH -> USDC -> NVDAx

PULL only for the first token. The second swap uses the output of the first swap.

```js
const NVDAx = "0x..."; // fill NVDAx address
const actions = [
  { actionType: 6, adapter: ZERO_ADAPTER, tokenA: WETH, tokenB: ZERO_ADAPTER, to: myAddr, amountA: ethers.parseEther("0.001"), amountB: 0n, deadline: 0, data: "0x" },
  { actionType: 1, adapter: UNISWAP_ADAPTER, tokenA: WETH, tokenB: USDC, to: myAddr, amountA: ethers.parseEther("0.001"), amountB: 0n, deadline, data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]) },
  { actionType: 1, adapter: UNISWAP_ADAPTER, tokenA: USDC, tokenB: NVDAx, to: myAddr, amountA: 0n, amountB: 0n, deadline, data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]) },
];
await executeBundle(signer, actions, { atomic: true });
```

## Token Launch Full

Verified end-to-end in one run: `CREATE_TOKEN -> CREATE_POOL -> ADD_LP`.

Verified example:

- Token: `Test7771221 / T7771221`
- Token address: `0x46c04a67003d19065d917b013ab28459E62e0DDc`
- Pool: `NEW_TOKEN / WETH 3000`
- LP: `1000 NEW_TOKEN + 0.001 WETH`

Rules:

- `CREATE_TOKEN` is mandatory first.
- `CREATE_POOL` + `ADD_LIQUIDITY` are optional, user choice.
- `CREATE_POOL` can use `WETH`, not required to use `USDC`.
- Do not put `CREATE_TOKEN + CREATE_POOL + ADD_LP` in 1 bundle — the token address is unknown before `CREATE_TOKEN` runs. Run them as 3 sequential bundles in 1 file.
- Get the new token address from the receipt in the same run, do not copy the TX hash from chat — chat redacts hashes. Get it from the receipt in the same run.

File: `test/test-token-launch-step1.mjs` — overwrite it with this full file, then run it once.

```js
import "dotenv/config";
import { ethers } from "ethers";
import * as sdk from "@merklefi/sdk";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const provider = new ethers.JsonRpcProvider(RPC);
const signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const myAddr = await signer.getAddress();
console.log("Signer:", myAddr);

const ZERO = "0x0000000000000000000000000000000000000000";
const BUNDLER = sdk.BUNDLER;
const UNISWAP_ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";
const FACTORY = "0xC2F679445aa4d950959455B36a490872A4Dbd0d7";
const WETH = sdk.getTokenAddress("WETH");
const deadline = Math.floor(Date.now() / 1000) + 3600;

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
];

async function ensureApprove(token) {
  const c = new ethers.Contract(token, ERC20_ABI, signer);
  const allow = await c.allowance(myAddr, BUNDLER);
  if (allow < ethers.parseEther("1000")) {
    console.log("Approving", token);
    const txA = await c.approve(BUNDLER, ethers.MaxUint256);
    await txA.wait();
    console.log("Approved:", token);
  }
}

// 1 - CREATE_TOKEN
const RUN = Date.now().toString().slice(-6);
const name = `Test${RUN}1`;
const symbol = `T${RUN}1`.slice(0, 10);
console.log("Creating token:", name, symbol);

const res1 = await sdk.executeBundle(signer, [
  {
    actionType: 10,
    adapter: ZERO,
    tokenA: ZERO,
    tokenB: ZERO,
    to: myAddr,
    amountA: 0n,
    amountB: 0n,
    deadline: 0,
    data: ethers.AbiCoder.defaultAbiCoder().encode(
      ["string", "string", "uint256", "uint8", "bool", "string"],
      [name, symbol, ethers.parseEther("1000000"), 18, false, ""]
    ),
  },
], { atomic: true });
console.log("CREATE_TOKEN TX:", res1.hash);

const receipt1 = await provider.getTransactionReceipt(res1.hash);
const factoryLog = receipt1.logs.find((l) => l.address.toLowerCase() === FACTORY.toLowerCase());
if (!factoryLog) throw new Error("Factory log not found");
const NEW_TOKEN = ethers.getAddress("0x" + factoryLog.topics[2].slice(-40));
console.log("NEW_TOKEN:", NEW_TOKEN);

// 2 - CREATE_POOL NEW_TOKEN/WETH 3000
const poolC = new ethers.Contract(
  "0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43",
  ["function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)"],
  provider
);
const slot0 = await poolC.slot0();
console.log("sqrtPriceX96:", slot0[0].toString());

const res2 = await sdk.executeBundle(signer, [
  {
    actionType: 7,
    adapter: UNISWAP_ADAPTER,
    tokenA: NEW_TOKEN,
    tokenB: WETH,
    to: myAddr,
    amountA: 0n,
    amountB: 0n,
    deadline: 0,
    data: ethers.AbiCoder.defaultAbiCoder().encode(
      ["uint24", "uint160"],
      [3000, slot0[0]]
    ),
  },
], { atomic: true });
console.log("CREATE_POOL TX:", res2.hash);

// 3 - ADD_LP 1000 NEW_TOKEN + 0.001 WETH
await ensureApprove(NEW_TOKEN);
await ensureApprove(WETH);
const newTokenC = new ethers.Contract(NEW_TOKEN, ERC20_ABI, signer);
console.log("NEW_TOKEN balance:", ethers.formatEther(await newTokenC.balanceOf(myAddr)));
const wethC = new ethers.Contract(WETH, ERC20_ABI, signer);
console.log("WETH balance:", ethers.formatEther(await wethC.balanceOf(myAddr)));

const amountToken = ethers.parseEther("1000");
const amountWeth = ethers.parseEther("0.001");

const res3 = await sdk.executeBundle(signer, [
  {
    actionType: 6,
    adapter: ZERO,
    tokenA: NEW_TOKEN,
    tokenB: ZERO,
    to: myAddr,
    amountA: amountToken,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 6,
    adapter: ZERO,
    tokenA: WETH,
    tokenB: ZERO,
    to: myAddr,
    amountA: amountWeth,
    amountB: 0n,
    deadline: 0,
    data: "0x",
  },
  {
    actionType: 2,
    adapter: UNISWAP_ADAPTER,
    tokenA: NEW_TOKEN,
    tokenB: WETH,
    to: myAddr,
    amountA: amountToken,
    amountB: amountWeth,
    deadline,
    data: ethers.AbiCoder.defaultAbiCoder().encode(
      ["uint24", "int24", "int24"],
      [3000, -887220, 887220]
    ),
  },
], { atomic: true });
console.log("ADD_LP TX:", res3.hash);
console.log("DONE - Token Launch Full:", name, symbol, NEW_TOKEN);
```

Run:

```bash
node test/test-token-launch-step1.mjs
```

Expected output:

```
CREATE_TOKEN TX: 0x...
NEW_TOKEN: 0x...
CREATE_POOL TX: 0x...
ADD_LP TX: 0x...
DONE - Token Launch Full: Test... T... 0x...
```

## Test 50 Bundle

File: `sdk/test/test-50-bundle-sdk.mjs`

Test rules (same as manual that PASSED):

- Odd = `ATOMIC`, even = `NON-ATOMIC`
- Random pool: `[SEND, SWAP, ADD_LIQUIDITY, WRAP, UNWRAP, DEPOSIT_VAULT, CREATE_TOKEN]` — NO `REMOVE_LIQUIDITY`, `CREATE_POOL`, `WITHDRAW_VAULT` in random
- `ADD_LIQUIDITY + REMOVE_LIQUIDITY` must not be together in 1 bundle
- Max 5 user actions per bundle (PULL not counted)
- Output: `Bundle X/50 [ATOMIC/NON-ATOMIC] [ACTIONS] PASS/FAIL hash`

Run:

```bash
npm run build
node test/test-50-bundle-sdk.mjs
```

Target: `50/50 PASS`.

## Troubleshooting

- `amountOut: 0n`, `Route: null` - Symbol sent instead of address, or pool empty. Fix: Use address `0x...`, or use fixed `getQuote.ts` with resolver
- `execution reverted 0x2423c735...0001` - Action index 1 (SWAP) failed. Fix: Check adapter is registered + `data` is `encode(["uint24"], [fee])`, not `"0x"`
- `AdapterNotRegistered` - Adapter not registered on V9. Fix: Use adapter from valid list above, check `isAdapter(adapter) == true`
- `TS2305: no exported member getTokenAddress` - Wrong import source. Fix: Do not import from `constants` / `pool`. Use `TOKEN_MAP` from `constants` directly in `getQuote.ts`
- `TSLAx -> USDC amountOut 0` - No pool / no liquidity for TSLAx-USDC. Fix: Not SDK bug. Create pool + add LP for TSLAx-USDC first
- `Named export 'VAULT' not found` - `VAULT` does not exist in `constants.js`. Fix: Remove from import, hardcode `VAULT_ADDR = "0xb7C1..."`
- `TS2339: Property 'ADD_LP' does not exist` - Correct name is `ADD_LIQUIDITY`. Fix: Replace all `ADD_LP` -> `ADD_LIQUIDITY`, `REMOVE_LP` -> `REMOVE_LIQUIDITY`
- `ENOENT ... artifacts/...MerkleBundler.json` - Artifacts path is wrong, `artifacts` is in root `D:\\MerkleFi`, not in `sdk/`. Fix: Use inline ABI, do not use `fs.readFileSync`, or path `../../artifacts/...`
- `transaction execution reverted, data=null` in `ADD_LIQUIDITY` / `CREATE_TOKEN` only - `gasLimit: 500000` too small, out of gas. Fix: Change to `gasLimit: 5000000` in `src/executeBundle.ts`
- `CREATE_TOKEN` fails on second+ run - Name / symbol duplicate from previous run. Fix: Use `RUN = Date.now().slice(-6)`, name `Test${RUN}${i}`
- `ADD_LIQUIDITY` fails in `ATOMIC` but `PASS` in `NON-ATOMIC` - Ratio `WETH/USDC` wrong, or `tokenId` wrong. Fix: Ratio `0.001 WETH : 3 USDC`, `PASS NON-ATOMIC` is false PASS
- `DEBUG valueToSend...` still appears - `dist` not rebuilt, or `console.log` not removed in `src`. Fix: Remove `console.log` in `src/executeBundle.ts`, run `npm run build` again
- `Cannot read properties of undefined (reading 'filter')` in `executeBundle` - You called the object form `executeBundle({ signer, actions, atomic })`. Fix: Use positional form `executeBundle(signer, actions, { atomic: true })` in `0.1.1`
- `Successes: []` in NON-ATOMIC - Expected in `0.1.1`, NOT a failure. Fix: Check Arbiscan `Status: Success` + Internal Transfers, do NOT retry the TX
- High-level Action `{ type: "SEND", token, amount }` fails - SDK `0.1.1` expects the low-level 9-field struct. Fix: Use `actionType, adapter, tokenA, tokenB, to, amountA, amountB, deadline, data` as in `Verified via public npm 0.1.1` above
- `UNWRAP` fails alone - Wallet has no WETH. Fix: Correct pattern is `WRAP + UNWRAP`

## Debug Quick - Direct Call Without SDK

If the SDK fails but you are unsure whether it is the contract or the SDK, test direct without SDK:

```js
import "dotenv/config";
import { ethers } from "ethers";

const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const BUNDLER = "0xfe0E7ccDf4039d3082253a7Ee513a42db64bacDa";
const BUNDLER_ABI = [
  "function previewBundleCost(uint256,uint256,uint256) view returns (uint256,uint256,uint256)",
  "function executeActions((uint8,address,address,address,address,uint256,uint256,uint256,bytes)[],bool,address,uint256) payable"
];
const bundler = new ethers.Contract(BUNDLER, BUNDLER_ABI, wallet);

// ... fill actions exactly as in SDK test ...

const preview = await bundler.previewBundleCost(1, 0, 1);
try {
  await bundler.executeActions.staticCall(actions, true, ethers.ZeroAddress, 0, { value: preview[2] });
  console.log("staticCall: OK");
} catch (e) {
  console.log("staticCall REVERT:", e.reason || e.message?.slice(0, 300), e.data);
}
```

- Direct `OK` + SDK `FAIL` = bug in `src/executeBundle.ts`
- Direct `REVERT` + SDK `FAIL` = bug in contract / balance / allowance / amount

Check balance + allowance first before other debugging:

```js
console.log("WETH bal:", await weth.balanceOf(wallet.address));
console.log("USDC bal:", await usdc.balanceOf(wallet.address));
console.log("allow:", await usdc.allowance(wallet.address, BUNDLER));
```

## Files to fix before v0.1.1

1. `sdk/src/findRoute.ts` - Fix Uniswap adapter to `0x6e8e...`, fix fake Pancake quoter, filter broken Sushi quotes, import `ADAPTERS` from `constants.ts`
2. `sdk/src/getQuote.ts` - Add `TOKEN_MAP` resolver so symbol and address both work
3. `sdk/README.md` + `QUICKSTART.md` - Add correct examples above
4. `sdk/src/chainedSwap.ts` / `sdk/src/vault.ts` - Check for same old adapter / quoter hardcode

## Checklist Before Publish / Demo

- [ ] `npm run build` without TS error
- [ ] `dist/executeBundle.js` has no `DEBUG`, `gasLimit: 5000000`
- [ ] `test-50-bundle-sdk.mjs` = `50/50 PASS`
- [ ] `CREATE_TOKEN` uses unique name per run
- [ ] `ADD_LIQUIDITY` ratio correct (`0.001 WETH : 3 USDC`)
- [ ] Approve `MaxUint256` to Bundler for `WETH`, `USDC`, `VAULT`
- [ ] `.env` not pushed to GitHub
- [ ] Verify contracts only at the end, when all features are fixed, so addresses do not keep changing
- [ ] Paymaster / ERC-4337 stays in frontend only, NOT in npm SDK `0.1.1` (DIRECT only)
- [ ] If ADD_LIQUIDITY target pool does not exist, CREATE_POOL was called first
- [ ] After any npm publish, verify from a fresh folder with `executeBundle(signer, actions, { atomic: false })` + `{ atomic: true }` SEND, then check Arbiscan `Status: Success` + Internal Transfers (do NOT rely on `Successes: []` alone for NON-ATOMIC)

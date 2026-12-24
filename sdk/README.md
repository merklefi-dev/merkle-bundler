# @merklefi/sdk

MerkleFi Bundler SDK   bundle multiple transactions into one on Arbitrum.

MerkleFi is a router finder and bundler protocol. It finds the best route across multiple DEXes and executes up to 5 user actions in a single transaction through the MerkleBundler contract.

## Features

  Bundle up to 5 actions into one transaction
  Send, Swap, Add Liquidity, Remove Liquidity
  Wrap / Unwrap ETH
  Create Pool, Create Token
  Deposit / Withdraw Vault
  Multi DEX routing: Uniswap V3, Camelot V3, Camelot V2, Pancake V3, Sushi V3
  ERC 4337 Smart Account + Paymaster support
  Tokenized stocks support (NVDAx, SPYx, TSLAx)
  LP position NFTs are minted directly to your wallet

## Installation

```bash
npm install @merklefi/sdk ethers
```


## Quick Start

```ts
import { ethers } from "ethers";
import { executeBundle, ACTIONS } from "@merklefi/sdk";

const provider = new ethers.JsonRpcProvider("https://sepolia rollup.arbitrum.io/rpc");
const signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const me = await signer.getAddress();
const ZERO = ethers.ZeroAddress;
const deadline = Math.floor(Date.now() / 1000) + 1200;

const result = await executeBundle({
  signer,
  atomic: true,
  actions: [
    { actionType: ACTIONS.WRAP, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: me, amountA: ethers.parseEther("0.001"), amountB: 0n, deadline, data: "0x" },
    { actionType: ACTIONS.SEND, adapter: ZERO, tokenA: ZERO, tokenB: ZERO, to: "0xRecipientAddress", amountA: ethers.parseEther("0.0001"), amountB: 0n, deadline, data: "0x" },
  ],
});
console.log(result);
```


Positional form also works: executeBundle(signer, actions, { atomic: true }).
Set atomic: false to let successful actions land even if one action fails.

## Actions

SEND 0, SWAP 1, ADD_LP 2, REMOVE_LP 3, WRAP 4, UNWRAP 5, PULL 6, CREATE_POOL 7, DEPOSIT_VAULT 8, WITHDRAW_VAULT 9, CREATE_TOKEN 10.
Use the exported ACTIONS constants instead of raw numbers.

## Routing

```ts
import { findRoute, WETH, USDC } from "@merklefi/sdk";
const route = await findRoute({ tokenIn: WETH, tokenOut: USDC, amountIn: ethers.parseEther("0.01") });
```


findRoute quotes Uniswap V3, Camelot V3, Camelot V2, Pancake V3, and Sushi V3, then returns the best route. Pass the returned adapter into your SWAP or ADD_LP action.

## Contracts (Arbitrum Sepolia)

  MerkleBundler: 0x651dC64435a64F9e9E59A9a2aFA140C4A2B05565
  Token Factory: 0xC2F679445aa4d950959455B36a490872A4Dbd0d7
  Paymaster: 0xdb1ed3c50f52D4248Df2839AD6a33fE97Fa43735
  Treasury: 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426

Adapters are exported as ADAPTERS (UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3). Always use these; unregistered adapters revert.

## Fees

  Bundle tip: 0.000005 ETH base plus 0.0000005 ETH per action, paid in ETH with the transaction. You can raise it, never lower it below the minimum.
  Create token fee: 0.01 ETH per CREATE_TOKEN action

executeBundle reads the current tip and factory fee from the contract, attaches the correct ETH value, and handles token approvals to the bundler for you.

## Links

  GitHub: https://github.com/merklefi-dev
  X: https://x.com/MerkleFI

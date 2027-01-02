# @merklefi/sdk

MerkleFi Bundler SDK   bundle multiple transactions into one on Arbitrum, Robinhood Chain, and Base.

MerkleFi is a router finder and bundler protocol. It finds the best route across multiple DEXes and executes up to 7 user actions in a single transaction through the MerkleBundler contract.

## Features

  Bundle up to 7 actions into one transaction
  Send, Swap, Add Liquidity, Remove Liquidity
  Wrap / Unwrap ETH
  Create Pool, Create Token
  Deposit / Withdraw Vault
  Multi DEX routing: Uniswap V3, Camelot V3, Camelot V2, Pancake V3, Sushi V3
  Direct execution from any ethers signer. Paymaster and ERC-4337 stay in the web app, not in this package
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

const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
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

SEND 0, SWAP 1, ADD_LIQUIDITY 2, REMOVE_LIQUIDITY 3, WRAP 4, UNWRAP 5, PULL 6, CREATE_POOL 7, DEPOSIT_VAULT 8, WITHDRAW_VAULT 9, CREATE_TOKEN 10, SUPPLY 11, SUPPLY_COLLATERAL 12, BORROW 13, REPAY 14, WITHDRAW_LENDING 15, WITHDRAW_COLLATERAL 16, CLAIM_FEES 17, CLAIM_REWARDS 18.

Lending actions (11 to 16) route through a registered lending adapter (Morpho, Aave V3). Pass the market in data: abi.encode(MarketParams) for Morpho, abi.encode(asset) for Aave. CLAIM_FEES takes the LP NFT tokenId as amountA.
Use the exported ACTIONS constants instead of raw numbers.

## Routing

```ts
import { findRoute, WETH, USDC } from "@merklefi/sdk";
const route = await findRoute({ tokenIn: WETH, tokenOut: USDC, amountIn: ethers.parseEther("0.01") });
```


findRoute quotes Uniswap V3, Camelot V3, Camelot V2, Pancake V3, and Sushi V3, then returns the best route. Pass the returned adapter into your SWAP or ADD_LP action.

## Contracts (Arbitrum Sepolia)

  MerkleBundler: 0xfe0E7ccDf4039d3082253a7Ee513a42db64bacDa
  Token Factory: 0xC2F679445aa4d950959455B36a490872A4Dbd0d7
  Paymaster: 0x785a222CB3Afb00b3B888D83aAe40F51768b8A98
  Treasury: 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426

Adapters are exported as ADAPTERS (UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3). Always use these; unregistered adapters revert.

## Other chains

The defaults above target Arbitrum Sepolia (421614). Robinhood Chain Testnet (46630) and Base Sepolia (84532) are supported through CONTRACTS_BY_CHAIN: pass the chain bundler as bundlerAddress, use that chain weth/usdc and usdcDecimals, and pass chainId to findRoute. Mainnet contracts are not deployed yet, mainnet entries in CONTRACTS_BY_CHAIN are zero addresses.

```ts
import { CONTRACTS_BY_CHAIN } from "@merklefi/sdk";
const chain = CONTRACTS_BY_CHAIN[84532];
const result = await executeBundle(signer, actions, { atomic: true, bundlerAddress: chain.bundler });
```

## Fees

  Bundle tip: 0.000005 ETH base plus 0.0000005 ETH per action, paid in ETH with the transaction. You can raise it, never lower it below the minimum.
  Create token fee: 0.01 ETH per CREATE_TOKEN action

executeBundle reads the current tip and factory fee from the contract, attaches the correct ETH value, and handles token approvals to the bundler for you.

## Links

  GitHub: https://github.com/merklefi-dev
  X: https://x.com/MerkleFI

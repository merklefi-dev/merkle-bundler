# MerkleFi

One bundle for every transaction — crypto and tokenized stocks. Pick your 5 actions into 1 transaction.

Transfer, swap, create token, add liquidity, create pool, and more in a single bundle.

## Live

- Network: Arbitrum Sepolia
- Bundler V4: `0x897384f83db3931227a4f58B1846F565F0518C56`
- UniswapV3 Adapter: `0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23`
- Token Factory: `0xf7463C2A24ADFAD718Cd3E5833aCed3810917339`

## Features

- Bundle up to 5 actions in 1 tx
- Crypto + tokenized stocks in same bundle
- Dynamic route finder across DEXes
- Atomic mode ON/OFF: ON = if 1 fails, all revert. OFF = failed action skipped, rest continue.
- TIP flat per bundle, min 0.000001 ETH, editable by owner
- Simulate before execute

## How It Works

Pick actions → SDK finds best route → Sign 1 tx → Bundler executes all.

## Proof

Tested on Arbitrum Sepolia: 8/8 actions — PULL, SEND, SWAP, ADD_LP, REMOVE_LP, WRAP, UNWRAP, CREATE_POOL.
- ADD_LP: `[STRIPPED 66 bytes]`
- REMOVE_LP: `[STRIPPED 66 bytes]`
- WRAP: `[STRIPPED 66 bytes]`
[View Bundler on Arbiscan](https://sepolia.arbiscan.io/address/0x897384f83db3931227a4f58B1846F565F0518C56)

## Quickstart

```shell
npm install
npx hardhat compile
npx --yes tsx sdk/tests/test-5-bundles.ts
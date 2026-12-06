# MerkleFi

One bundle for every transaction — crypto and tokenized stocks. Pick your 5 actions into 1 transaction.

Transfer, swap, create token, add liquidity, create pool, and more in a single bundle.

## Live

- Network: Arbitrum Sepolia
- Bundler V4: `0x897384f83db3931227a4f58B1846F565F0518C56`
- UniswapV3 Adapter: `0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23`
- Token Factory: `0xC2F679445aa4d950959455B36a490872A4Dbd0d7`
- Token Factory Fee: 0.001 ETH -> treasury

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

Tested on Arbitrum Sepolia: 8/8 Bundler actions + CREATE_TOKEN via Factory.
- ADD_LP: [`0xcc2af4ab2b6f286aa4ea2e7fbab9cac364c63d154dff02a6bc3296127ff4e339`](https://sepolia.arbiscan.io/tx/0xcc2af4ab2b6f286aa4ea2e7fbab9cac364c63d154dff02a6bc3296127ff4e339)
- REMOVE_LP: [`0x3516e097130c1e57b21baa7ef8ad289e1885a70c3f9d96ac1a58e5bef19fd660`](https://sepolia.arbiscan.io/tx/0x3516e097130c1e57b21baa7ef8ad289e1885a70c3f9d96ac1a58e5bef19fd660)
- WRAP: [`0xe00eea8cfffb8aa252d6ac37d76afb3f224a497380efad447666061d12057fb8`](https://sepolia.arbiscan.io/tx/0xe00eea8cfffb8aa252d6ac37d76afb3f224a497380efad447666061d12057fb8)
- SEND: [`0x94b8d3ec81d7e8074e4fe62887168f0d4917e6d2e46edcf03c136db4c18e656e`](https://sepolia.arbiscan.io/tx/0x94b8d3ec81d7e8074e4fe62887168f0d4917e6d2e46edcf03c136db4c18e656e)
- SWAP: [`0x94b91e40b9ea1e25fdb6f0e18d8da63ca84321afca445f08a395cc9812d47437`](https://sepolia.arbiscan.io/tx/0x94b91e40b9ea1e25fdb6f0e18d8da63ca84321afca445f08a395cc9812d47437)
- UNWRAP: [`0x9ce2d3692e4334b478369c2925b7a40cac4aa49e4bc3c62802b1a423872c8400`](https://sepolia.arbiscan.io/tx/0x9ce2d3692e4334b478369c2925b7a40cac4aa49e4bc3c62802b1a423872c8400)
- CREATE_POOL: [`0x5a8bb00f7e6392a2bbb71d879386ecedbe2dc9f34e28f0bf6acc27f936fc5ad5`](https://sepolia.arbiscan.io/tx/0x5a8bb00f7e6392a2bbb71d879386ecedbe2dc9f34e28f0bf6acc27f936fc5ad5)
- CREATE_TOKEN: [`0xdd63928ae1e4cc694e15233e7570ff4fbbd77ea1050dfbe12f87730598bed3df`](https://sepolia.arbiscan.io/tx/0xdd63928ae1e4cc694e15233e7570ff4fbbd77ea1050dfbe12f87730598bed3df)

[View Bundler on Arbiscan](https://sepolia.arbiscan.io/address/0x897384f83db3931227a4f58B1846F565F0518C56)

## Quickstart

```shell
npm install
npx hardhat compile
npx --yes tsx sdk/tests/test-5-bundles.ts
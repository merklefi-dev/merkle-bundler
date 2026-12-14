# @merklefi/sdk

MerkleFi Bundler SDK — bundle multiple transactions into one on Arbitrum.

MerkleFi is a router-finder and bundler protocol. It finds the best route across multiple DEXes and executes up to 5 user actions in a single transaction through `MerkleBundler`.

## Features

- Bundle up to 5 actions into one transaction
- Send, Swap, Add Liquidity, Remove Liquidity
- Wrap / Unwrap ETH
- Create Pool, Create Token
- Deposit / Withdraw Vault
- Multi-DEX routing: Uniswap V3, Camelot V3, Camelot V2, Pancake V3, Sushi V3
- ERC-4337 Smart Account + Paymaster support
- Tokenized stocks support (NVDAx, SPYx, TSLAx)

## Installation

```bash
npm install @merklefi/sdk ethers
# MerkleFi

One bundle for every transaction — crypto and tokenized stocks. Pick your 5 actions into 1 bundle.

Transfer, swap, create token, add liquidity, create pool, and more in a single bundle.

## Live

- Network: Arbitrum Sepolia
- Bundler V5: `0xa164F11dC883Cb740303CC744C297B9fEB3dF978`
- Adapters (5): UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3
- UniswapV3 Adapter: `0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23`
- CamelotV3 Adapter: `0xc067521A7C60f9379475959FB20E4c7b55FA2F06`
- CamelotV2 Adapter: `0xBe65710Afb2461A63A45749a78b4623F1d0B1918`
- PancakeV3 Adapter: `0xAbcC685Ef8DfadAF296120df56f680C6c6a39062`
- SushiV3 Adapter: `0x16672cAA148BAf917c8ccF2A403A18049CF87193`
- Token Factory: `0xC2F679445aa4d950959455B36a490872A4Dbd0d7`
- Token Factory Fee: 0.001 ETH -> treasury
- Paymaster V2: `0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf`
- Smart Account V0.6: `0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2`
- EntryPoint v0.6: `0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789`

## Features

- Bundle up to 5 actions in 1 tx
- Crypto + tokenized stocks in same bundle
- Dynamic route finder across 5 DEXes
- Atomic mode ON/OFF: ON = if 1 fails, all revert. OFF = failed action skipped, rest continue.
- TIP dynamic per bundle: baseTip 0.000001 + perActionTip 0.0000001 per action, gasShareBps 1000 (10%)
- Paymaster: pay gas in USDC, 10% markup to treasury
- Simulate before execute

## How It Works

Pick actions → SDK finds best route → Sign 1 tx → Bundler executes all.

## Proof

Tested on Arbitrum Sepolia: 10/10 Bundler V5 actions + CREATE_TOKEN via Factory + Paymaster UserOp.
- WRAP: [`0x4e61f3ddb873688b63d988392fa4b008a1db5d74d2a7e0ad3ca526942416737d`](https://sepolia.arbiscan.io/tx/0x4e61f3ddb873688b63d988392fa4b008a1db5d74d2a7e0ad3ca526942416737d)
- UNWRAP: [`0x828b8a8d276066acf4801aa2a63e1a9c153d6ebf5759bf5df691dc6ea0ee7abc`](https://sepolia.arbiscan.io/tx/0x828b8a8d276066acf4801aa2a63e1a9c153d6ebf5759bf5df691dc6ea0ee7abc)
- Chained SWAP (PULL + SWAP WETH->USDC + SWAP USDC->NVDAx): [`0xad46dd716e673373521c393d5c44104441f56ba321e149c7ae0bdb6619032532`](https://sepolia.arbiscan.io/tx/0xad46dd716e673373521c393d5c44104441f56ba321e149c7ae0bdb6619032532)
- CREATE_POOL (SPYx-USDC): [`0x7404c6258125643802e9bb4d562025ae55a7571999f18446d5bc125a658bbcc7`](https://sepolia.arbiscan.io/tx/0x7404c6258125643802e9bb4d562025ae55a7571999f18446d5bc125a658bbcc7)
- ADD_LP (WETH-USDC, TokenId 4280): [`0x72bac3572bf0ee5ff72a215018067d1980ac2582d031cee64f7eedb7cb74ea53`](https://sepolia.arbiscan.io/tx/0x72bac3572bf0ee5ff72a215018067d1980ac2582d031cee64f7eedb7cb74ea53)
- REMOVE_LP (TokenId 4280): [`0x383383966841cd4ad78957bb700388a50cd7040b89ed48a92508c943c00a6bb1`](https://sepolia.arbiscan.io/tx/0x383383966841cd4ad78957bb700388a50cd7040b89ed48a92508c943c00a6bb1)
- CREATE_TOKEN (Merkle Test Coin MTC): [`0x26904621116cbfd24be18c781500b78976bfff72c0281f3232f24d32287ffe98`](https://sepolia.arbiscan.io/tx/0x26904621116cbfd24be18c781500b78976bfff72c0281f3232f24d32287ffe98)
- SEND (PULL + SEND USDC -> Treasury): [`0xbb88c84db21a2d571712af3f0fc86030c9c2ee14f5bf185b412a6c92fd58e034`](https://sepolia.arbiscan.io/tx/0xbb88c84db21a2d571712af3f0fc86030c9c2ee14f5bf185b412a6c92fd58e034)
- Paymaster UserOp (gas in USDC): [`0x34272a0149efaa10b200f76f03a675f07d75d264155919ddadc073a9e46dd3da`](https://sepolia.arbiscan.io/tx/0x34272a0149efaa10b200f76f03a675f07d75d264155919ddadc073a9e46dd3da)
- AddAdapter CamelotV3: [`0xbe7dc9350356c743cb37943025bfe6fcde40f9136474ad7753087720855e10f8`](https://sepolia.arbiscan.io/tx/0xbe7dc9350356c743cb37943025bfe6fcde40f9136474ad7753087720855e10f8)
- AddAdapter CamelotV2: [`0x5030682c891ac9c0259ca496f06e289d9bb841867b4e7bc02cfc2045645ae37e`](https://sepolia.arbiscan.io/tx/0x5030682c891ac9c0259ca496f06e289d9bb841867b4e7bc02cfc2045645ae37e)
- AddAdapter PancakeV3: [`0x53318b5c024e2b27e107cc8a988867f81451df1caa095168ed4e267d4989d66b`](https://sepolia.arbiscan.io/tx/0x53318b5c024e2b27e107cc8a988867f81451df1caa095168ed4e267d4989d66b)
- AddAdapter SushiV3: [`0x49a9f8ea8280a2cb241dfeb505a0a2b7d77edb19d1d8dadb9fcaff7f04da619e`](https://sepolia.arbiscan.io/tx/0x49a9f8ea8280a2cb241dfeb505a0a2b7d77edb19d1d8dadb9fcaff7f04da619e)

[View Bundler V5 on Arbiscan](https://sepolia.arbiscan.io/address/0xa164F11dC883Cb740303CC744C297B9fEB3dF978)

## Quickstart

```shell
npm install
npx hardhat compile
npx --yes tsx sdk/tests/test-5-bundles.ts
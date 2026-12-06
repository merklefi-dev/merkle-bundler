# MerkleFi Deployments

## Arbitrum Sepolia (Testnet) — Current

- Chain ID: 421614
- Contract: MerkleBundlerV4
- Address: 0x897384f83db3931227a4f58B1846F565F0518C56
- UniswapV3 Adapter: 0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23
- Adapters (5): UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3
- Token Factory: 0xC2F679445aa4d950959455B36a490872A4Dbd0d7
- Token Factory Fee: 0.001 ETH -> treasury
- Deployer: 0xFF410D72e142293e052e0620e3a971B7dd5C2259
- Treasury: 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426
- AddAdapter Tx: 0x9d87072be606ee7d98ce47f8a013e9630c13a44d2cdcd168ecd73335f6dd192a
- Test ADD_LP Tx: 0xcc2af4ab2b6f286aa4ea2e7fbab9cac364c63d154dff02a6bc3296127ff4e339
- Test REMOVE_LP Tx: 0x3516e097130c1e57b21baa7ef8ad289e1885a70c3f9d96ac1a58e5bef19fd660
- Test WRAP Tx: 0xe00eea8cfffb8aa252d6ac37d76afb3f224a497380efad447666061d12057fb8
- Test SEND Tx: 0x94b8d3ec81d7e8074e4fe62887168f0d4917e6d2e46edcf03c136db4c18e656e
- Test SWAP Tx: 0x94b91e40b9ea1e25fdb6f0e18d8da63ca84321afca445f08a395cc9812d47437
- Test UNWRAP Tx: 0x9ce2d3692e4334b478369c2925b7a40cac4aa49e4bc3c62802b1a423872c8400
- Test CREATE_POOL Tx: 0x5a8bb00f7e6392a2bbb71d879386ecedbe2dc9f34e28f0bf6acc27f936fc5ad5
- Test CREATE_TOKEN Tx: 0xdd63928ae1e4cc694e15233e7570ff4fbbd77ea1050dfbe12f87730598bed3df
- Explorer: https://sepolia.arbiscan.io/address/0x897384f83db3931227a4f58B1846F565F0518C56
- Date: 2026-12-07
- Status: Deployed + Tested Success (8/8 Bundler actions + CREATE_TOKEN)

## Arbitrum Sepolia (Testnet) — Old / Deprecated

- Contract: MerkleBundlerV4 (old)
- Address: 0x239Ec236b9eDa515029e8aF5f38B550425D20C94
- UniswapV3 Adapter (old): 0x8Dac8714446C5A897C64dD26f003fE1e2b91C09e
- Status: Deprecated — REMOVE_LP bug (adapter signature mismatch + missing NFT approve). Do not use. Kept for history of early test transactions.

## Arbitrum Sepolia (Testnet) — Oldest

- Contract: MerkleBundler
- Address: 0xE4EC112bcA5599a1bc60C9C59C8CE34EF24579B9
- Deployer / Treasury / Registry / Owner: 0x36bF22399B5f2438c93E50fFC638853180B617a1
- Deploy Tx: 0xc0c2f5722a10afc4e3b28b2152f 6b7e0f507f50c7ec4bb01aeb921685dec
- Date: 2026-12-01
- Status: Deprecated, kept for history
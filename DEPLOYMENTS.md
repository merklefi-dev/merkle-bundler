# MerkleFi Deployments

Updated: 2027-01-02. Mainnet contracts are not deployed yet. The app runs on three testnets and maps mainnet chain IDs to their testnet counterparts. Source of truth: frontend-next/src/lib/contracts.ts and deployments/*.json.

## Arbitrum Sepolia (421614)

| Contract | Address |
| :--- | :--- |
| MerkleBundler | 0xfe0E7ccDf4039d3082253a7Ee513a42db64bacDa |
| MerklePaymaster (ERC-4337 v0.7) | 0x785a222CB3Afb00b3B888D83aAe40F51768b8A98 |
| MerklePaymaster legacy (ERC-4337 v0.6) | 0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d |
| Merkle7702Account | 0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1 |
| MerkleTokenFactory | 0xC2F679445aa4d950959455B36a490872A4Dbd0d7 |
| BatchSender | 0x830840286fD4161C5C39B4d6b982c46E1A07D9e1 |
| CoinRegistry | 0xb1838168143c64ae594855e0De13bb15b02c7713 |
| VanityRegistry | 0xbb0697c3EDa56D60b440719c30BFb1685d582367 |
| MetadataRegistry | 0x28b9499D70d71E77e6c0C33B518C32C318aEba3e |
| LpLocker | 0x69B7acC0bc3743FE8975F65eeeE7d831b299AF07 |
| Treasury | 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426 |
| Deployer / Owner | 0xFF410D72e142293e052e0620e3a971B7dd5C2259 |

DEX adapters: UniswapV3 0x28f006145Ff437807adf3Bc588c84B0007223598, CamelotV3 0x01b5a1cD1c95a7A0c1A23d69F8d28Cb6262635A9, CamelotV2 0xDAB6e916d56A1E10AC00F5b49bDABc127993fc86, PancakeV3 0x24E1c59afF0AC3648bDE1e6d5a780B4ad660631B, SushiV3 0x16672cAA148BAf917c8ccF2A403A18049CF87193.

Lending: Morpho 0x06bd880749D3799565276C075CDc82104d9B61EB via adapter 0xc2cEE5864d7D4a989ED59c3031E0c1703814132D, Aave V3 pool 0xBfC91D59fdAA134A4ED45f7B584cAf96D7792Eff via adapter 0x894519B7974FfABdfAb5Ded4c8061A7EC0417757.

Tokens: WETH 0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a, mock USDC 0xe323ABa063199b4F7fa29c981De1e37557ac634F (18 decimals), NVDAx 0x0F19989b827Bc031e68ac5D06642BfB118800EFA, SPYx 0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313, TSLAx 0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea.

## Robinhood Chain Testnet (46630)

| Contract | Address |
| :--- | :--- |
| MerkleBundler | 0x92B3f5D9c1014645163DA76B945c0081114bfe29 |
| MerklePaymaster | 0x13064C9C89F2D7EC385A3e324aCD68b1003e5EAA |
| MerkleTokenFactory | 0xd464030586a86613e90f0E33cB712ec5e24aFBc5 |
| BatchSender | 0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a |
| CoinRegistry | 0x3D17e518f510a3d6b2765AF1A8080883C0D751aa |
| MetadataRegistry | 0xb5d9EA82df46b42Eaf0Ce93df6e409E7A5eB8145 |
| LpLocker | 0x69846f7059A38E0e4568640A151E482554f63E54 |
| UniswapV3 adapter | 0x6a6fED667E15DA1e7Ebd59601e756CF859FaD03B |

Tokens: WETH 0x63F93E0CBEA7e83519b6E37D047904d4EaC9F3d2, mock USDC 0x9c148df92bCa160d12849cDb6EEC81657589C023 (6 decimals). Explorer: explorer.testnet.chain.robinhood.com (Blockscout).

## Base Sepolia (84532)

| Contract | Address |
| :--- | :--- |
| MerkleBundler | 0xd464030586a86613e90f0E33cB712ec5e24aFBc5 |
| MerklePaymaster | 0xD37089544099CE54AF6Eac85703E520Ebb993F91 |
| MerkleTokenFactory | 0x890FE7d0681866a68Cf9fB1409aB0bb96613f90D |
| BatchSender | 0xCD3953A89aD61fa80cCaceA5829f0C0524e60A5e |
| CoinRegistry | 0x3b678674F43541AD199f5Ec1d985E745C905469b |
| MetadataRegistry | 0xe841C13EB8076FC3464a52c6c808296954B37e18 |
| LpLocker | 0x0DF805511263c81FF587B1361ca87D6D830AaF3D |
| UniswapV3 adapter | 0x6a6fED667E15DA1e7Ebd59601e756CF859FaD03B |

Tokens: WETH 0x4200000000000000000000000000000000000006, mock USDC 0xC464da097ce7C713672D565594AB68E8C3b476BD (6 decimals). Morpho 0x8b427b737D864634f1258421E93C3e9e3c719de3 via adapter 0xc80c4d000b83f22Aeb676537E708c183Fdf32159.

Note: identical addresses across chains are expected. Same deployer and nonce sequence produce the same CREATE address on different chains, sometimes for different contracts.

Paymaster markup: 700 bps (7%) on gas only. TIP config: baseTip 0.000005 ETH, perActionTip 0.0000005 ETH, minTip 0.000005 ETH, gasShareBps 0. Coin import fee: 0.005 ETH. Max 7 user actions per bundle, PULL not counted. Historical sections below keep the limits that were live at the time.

## Historical Deployments
### Bundler V8 (Superseded)

| Field | Value |
| :--- | :--- |
| Contract | MerkleBundlerV8 |
| Address | 0x4EaC5DA2c4831521d26b526fe80C51F041e574c4 |
| Deploy Block | 338356604 |
| Previous | MerkleBundlerV7 0x35906D5aC4Dd02D748dcef54E80CF33db7D8EC50 (superseded, LP NFTs stuck in bundler) |
| Deployer | 0xFF410D72e142293e052e0620e3a971B7dd5C2259 |
| Treasury | 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426 |
| Status | Deployed + Verified (Arbiscan, Sourcify) + Tested 450/450 PASS |

### TIP Config (V8, historical)

| Field | Value |
| :--- | :--- |
| baseTip | 0.000002 ETH |
| perActionTip | 0.0000005 ETH |
| minTip | 0.000002 ETH |
| Formula | baseTip + (actionCount * perActionTip) + gasShare |
| User TIP | User can set TIP above minimum only |

### Action Struct (V8) - 9 Fields, Order Fixed

```
actionType, adapter, tokenA, tokenB, to, amountA, amountB, deadline, data
```

| Enum | Action |
| :--- | :--- |
| 0 | SEND |
| 1 | SWAP |
| 2 | ADD_LP |
| 3 | REMOVE_LP |
| 4 | WRAP |
| 5 | UNWRAP |
| 6 | PULL (mandatory before SWAP / ADD_LP / DEPOSIT_VAULT, aggregated per token) |
| 7 | CREATE_POOL |
| 8 | DEPOSIT_VAULT |
| 9 | WITHDRAW_VAULT |
| 10 | CREATE_TOKEN |

Rules:
- Max 5 user actions per bundle (PULL not counted)
- atomic = true: one fails, all revert
- atomic = false: failed action skipped, others continue
- extraEth = SEND ETH + WRAP only
- value sent = tip + extraEth

### Data Encoding (V8)

| Action | Encoding |
| :--- | :--- |
| SWAP | encode([uint24], [3000]) |
| ADD_LP | encode([uint24, int24, int24], [3000, -887220, 887220]) |
| CREATE_POOL | encode([uint24, uint160], [10000, sqrtPriceX96 from slot0()]) |
| CREATE_TOKEN | encode([string, string, uint256, uint8, bool, string], [name, symbol, supply, 18, false, ""]) |
| Others | 0x |

Notes:
- REMOVE_LP amountA = LP NFT tokenId (e.g. 4304)
- WITHDRAW_VAULT amountA = shares, tokenA = VAULT
- DEPOSIT_VAULT tokenA = VAULT, tokenB = USDC

### Adapters (5)

| Adapter | Address |
| :--- | :--- |
| UniswapV3 | 0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23 |
| CamelotV3 | 0xc74f2B33D9B1A8E00c3178FFe2AbbE88f617cD30 (CamelotV3AdapterV2) |
| CamelotV2 | 0xBe65710Afb2461A63A45749a78b4623F1d0B1918 |
| PancakeV3 | 0xAbcC685Ef8DfadAF296120df56f680C6c6a39062 |
| SushiV3 | 0x16672cAA148BAf917c8ccF2A403A18049CF87193 |

### Bundler V8 450-Bundle Test (Latest, 2026-12-17)

Result: 450/450 PASS, Atomic 225/225, Non-atomic 225/225, Direct 360, Paymaster 90, Paymaster deposit used 0.00972 ETH. ALL ACTIONS COVERED.

### Bundler V7 50-Bundle Test (2026-12-13)

Tester: 0xFF410D72e142293e052e0620e3a971B7dd5C2259
Result: 50/50 PASS

| Metric | Result |
| :--- | :--- |
| Total | 50/50 PASS, 0 FAIL |
| Atomic | 25/25 |
| Non-atomic | 25/25 |
| Direct | 40/40 PASS |
| Paymaster | 10/10 PASS |
| Paymaster deposit used | 0.000953736994184 ETH (0.6 -> 0.599046263005816 ETH) |
| Smart Account ETH final | 0.062733 ETH |
| Coverage | ALL ACTIONS COVERED |

| Action | Count |
| :--- | :--- |
| SEND | 22x |
| SWAP | 15x |
| ADD_LP | 19x |
| REMOVE_LP | 1x |
| WRAP | 42x |
| UNWRAP | 22x |
| CREATE_POOL | 1x |
| DEPOSIT_VAULT | 16x |
| WITHDRAW_VAULT | 1x |
| CREATE_TOKEN | 17x |

Test file: scripts/test/test-50-bundles.ts
Command: npx tsx scripts/test/test-50-bundles.ts

### Batch Sender (Tools)

- Max 5 addresses per 1 bundle (1 SEND = 1 address = 1 action)
- >5 addresses: frontend auto-splits into multiple bundles (5+5+5...)
- No contract update needed for <=5 per bundle
- 100 addresses in 1 bundle / 1 TIP is future scope, not in V8

## Paymaster V3 legacy (ERC-4337 v0.6, historical)

| Field | Value |
| :--- | :--- |
| Contract | MerklePaymasterV3 |
| Address | 0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d |
| Token | USDC (18 decimals on Sepolia mock) |
| Markup | 15% |
| gasShare | 15% |
| EntryPoint | 0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789 |
| EntryPoint Deposit | 0.6 ETH initially, 0.599046263005816 ETH after 50-bundle test |
| Oracle | MockFeed 0x4304d3121848fa9A653aeFd46E27518091E8895c, ETH $2500 |
| Old Oracle (deprecated) | 0xA2f0Da16fDFAF5877Fda2A8605d484D8CDA752C7 |
| Status | Deployed + Sponsored + Tested 10/10 via UserOp |

### Paymaster V3 Rules (Critical)

1. Smart Account must be sponsored: isSponsored(SA) == true, else PaymasterNotSponsored
2. paymasterAndData must be 84 bytes: solidityPacked([address, uint256, uint256], [paymaster, actionCount, estimatedGasFee])
3. Old format [address, uint128, uint128, bytes(gasShare)] causes MaxCostExceeded
4. Never call validatePaymasterUserOp directly, only EntryPoint can call it, else OnlyEntryPoint (0x70d9ac81)
5. UserOp gas must be small: callGasLimit 2,000,000, verificationGasLimit 500,000, preVerificationGas 50,000, maxFeePerGas 1 gwei, maxPriorityFee 0.1 gwei. Old gas (5M+1M+100k * 2 gwei = 0.0122 ETH = ~35 USDC) caused InsufficientUSDC. New gas (~0.00255 ETH = ~7.3 USDC) fits SA USDC balance.
6. SA must hold enough USDC for gas + ETH for TIP. Topup SA to at least 100 USDC before Paymaster tests.
7. Deposit can be withdrawn: only owner via paymaster.withdraw(amount, to), keep at least 0.1 ETH if still testing Paymaster.

### Paymaster V3 Estimate Example

- Gas 0.0001 ETH + TIP 0.000006 ETH
- Total USDC charged: 0.30475 USDC (incl. markup)

## Smart Account V0.6 (legacy)

| Field | Value |
| :--- | :--- |
| Contract | SimpleAccount06 |
| Address | 0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2 |
| Owner | 0xFF410D72e142293e052e0620e3a971B7dd5C2259 |
| EntryPoint | 0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789 (v0.6) |
| Factory | 0xa360aD831d9F8Ec39560bCed738aF3ef573ba580 |
| Status | Deployed + Funded + Sponsored true + Approved Paymaster MaxUint256 |

Notes:
- SA USDC can be swapped to ETH via Bundler: PULL USDC -> SWAP USDC->WETH -> UNWRAP WETH->ETH
- Swap script: scripts/test/swap-usdc-to-eth-sa.ts, use AMOUNT_USDC=MAX to swap all, keep reserve for Paymaster if still testing
- Example: 10 USDC -> 0.0119 WETH -> 0.0119 ETH, 86.85 USDC -> 0.0886 ETH (pool price, not oracle price)

## Vault (V8)

| Field | Value |
| :--- | :--- |
| Actions | DEPOSIT_VAULT (8), WITHDRAW_VAULT (9) |
| Vault Mock | 0xb7C1B7658dB42126fDaC9b67Dbee6BE9013C2419 |
| SDK | sdk/src/vault.ts - findBestVault(pair, amount) reads on-chain TVL |

## PoolFinder

| Field | Value |
| :--- | :--- |
| SDK | sdk/src/pool.ts - findBestPool(tokenA, tokenB) reads on-chain liquidity |
| Fee tiers | 100, 500, 3000, 10000 |
| DEXes | UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3 |

## Tokens

| Token | Address | Decimals |
| :--- | :--- | :--- |
| WETH | 0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a | 18 |
| USDC (mock Sepolia) | 0xe323ABa063199b4F7fa29c981De1e37557ac634F | 18 (not 6) |
| NVDAx | 0x0F19989b827Bc031e68ac5D06642BfB118800EFA | 18 |
| SPYx | 0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313 | 18 |
| TSLAx | 0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea | 18 |
| MTC (Merkle Test Coin) | 0x899Ab9891A203a447C0730C292B2695e2eC36B5b | 18 |

Warning: USDC mock decimals is 18. Use parseUnits("0.001", 18), not 1_000_000.

## Pools

| Pool | Address |
| :--- | :--- |
| WETH-USDC | 0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43 |
| NVDAx-USDC | 0xE1D5258194Def16982162E290135dcccB73dE5b3 |
| SPYx-USDC | Created via Tx 0x7404c6258125643802e9bb4d562025ae55a7571999f18446d5bc125a658bbcc7 - check address on Arbiscan |

## Uniswap

| Contract | Address |
| :--- | :--- |
| Factory | 0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e |
| Position Manager | 0x6b2937Bde17889EDCf8fbD8E31C3C2a70Bc4d65 |
| SwapRouter02 | 0x101F443B4d1b059569569D643917553c771E1b9663E |
| QuoterV2 | 0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B |

## Old / Deprecated

### Bundler V6 (Deprecated, kept for history)

| Field | Value |
| :--- | :--- |
| Contract | MerkleBundlerV6 |
| Address | 0xac684F956ED2b95Fb0555f4F1fC650fAa3fE6AB3 |
| TIP | Dynamic - baseTip 0.000001 + perActionTip per action |
| Status | Replaced by V7 |

V6 Many-Bundle Test (15 Bundles, 2026-12-09): 15/15 PASSED. Test file: scripts/test/test-many-bundles.ts. Tx list kept in git history.

### Paymaster V2 Fixed (Deprecated)

| Field | Value |
| :--- | :--- |
| Contract | MerklePaymaster |
| Address | 0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf |
| Token | USDC |
| Markup | 10% (1000 bps) |
| EntryPoint | 0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789 |
| EntryPoint Deposit | 0.012 ETH |
| Oracle | MockOracle 0xA2f0Da16fDFAF5877Fda2A8605d484D8CDA752C7, ETH $2500 |
| Status | Replaced by Paymaster V3 |

### Bundler V4 (Proof, Kept)

| Field | Value |
| :--- | :--- |
| Contract | MerkleBundlerV4 |
| Address | 0x897384f83db3931227a4f58B1846F565F0518C56 |
| Token Factory | 0xC2F679445aa4d950959455B36a490872A4Dbd0d7 |
| Token Factory Fee | 0.001 ETH -> treasury |
| Deployer | 0xFF410D72e142293e052e0620e3a971B7dd5C2259 |
| Treasury | 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426 |
| Date | 2026-12-07 |

### Bundler V5 Tests (10/10, kept for history)

TipConfig: minTip 0.000001, baseTip 0.000001, perActionTip 0.0000001, gasShareBps 1000. Status: 10/10 success.

### Other Deprecated

- MerkleBundlerV5 (old): 0xa164F11dC883Cb740303CC744C297B9fEB3dF978 - Deprecated
- MerkleBundlerV4 (old): 0x239Ec236b9eDa515029e8aF5f38B550425D20C94 - Deprecated, REMOVE_LP bug, do not use
- MerkleBundler (oldest): 0xE4EC112bcA5599a1bc60C9C59C8CE34EF24579B9 - Deprecated, Deploy Tx 0xc0c2f5722a10afc4e3b28b2152f6b7e0f507f50c7ec4bb01aeb921685dec, Date 2026-12-01

## Checklist Before Test

- [ ] Paymaster deposit in EntryPoint > 0.1 ETH
- [ ] SA sponsored = true
- [ ] SA USDC > 50, SA ETH > 0.05
- [ ] Approve 4 paths MaxUint256 (EOA->Bundler WETH/USDC/VAULT, SA->Bundler WETH/USDC/VAULT, SA->Paymaster USDC)
- [ ] PULL aggregated, no duplicates
- [ ] sqrtPriceX96 from slot0() live
- [ ] userCount <= 5
- [ ] value = tip + extraEth

# MerkleFi Deployments
Network: Arbitrum Sepolia (Testnet) - Chain ID: 421614
Updated: 2026-12-25 - Bundler Active, Paymaster Active

## Active Contracts

| Contract | Address |
| :--- | :--- |
| MerkleBundler | 0x651dC64435a64F9e9E59A9a2aFA140C4A2B05565 |
| MerklePaymaster | 0x785a222CB3Afb00b3B888D83aAe40F51768b8A98 |
| MerklePaymaster legacy (ERC-4337 v0.6) | 0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d |
| Merkle7702Account | 0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1 |
| MerkleTokenFactory | 0xC2F679445aa4d950959455B36a490872A4Dbd0d7 |
| BatchSender | 0xf36C746870e188a6F2CEB4F2eed0c4d9f1bF57b8 |
| CoinRegistry | 0xb1838168143c64ae594855e0De13bb15b02c7713 |
| VanityRegistry | 0xbb0697c3EDa56D60b440719c30BFb1685d582367 |
| MetadataRegistry | 0x28b9499D70d71E77e6c0C33B518C32C318aEba3e |
| Treasury | 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426 |
| Deployer / Owner | 0xFF410D72e142293e052e0620e3a971B7dd5C2259 |

### DEX Adapters

| Adapter | Address |
| :--- | :--- |
| UniswapV3 | 0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23 |
| CamelotV3 | 0xc74f2B33D9B1A8E00c3178FFe2AbbE88f617cD30 |
| CamelotV2 | 0xBe65710Afb2461A63A45749a78b4623F1d0B1918 |
| PancakeV3 | 0xAbcC685Ef8DfadAF296120df56f680C6c6a39062 |
| SushiV3 | 0x16672cAA148BAf917c8ccF2A403A18049CF87193 |

Paymaster markup: 700 bps (7%) on gas only, never on the ETH value fronted for the bundle. ETH value is repaid at par. First bundle: the relayer sponsors the EIP-7702 upgrade and the USDC approve to the paymaster in one type 4 transaction, so a fresh wallet with only USDC can start. TIP config (active bundler): baseTip 0.000005 ETH, perActionTip 0.0000005 ETH, minTip 0.000005 ETH, gasShareBps 0.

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

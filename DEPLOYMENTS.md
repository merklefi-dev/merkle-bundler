# MerkleFi Deployments
Network: Arbitrum Sepolia (Testnet) - Chain ID: 421614

## Bundler V6 (Active)

| Field | Value |
| :--- | :--- |
| Contract | MerkleBundlerV6 |
| Address | 0xac684F956ED2b95Fb0555f4F1fC650fAa3fE6AB3 |
| TIP | Dynamic - baseTip 0.000001 + perActionTip per action |
| Status | Deployed + Tested, 5 adapters registered, DEPOSIT_VAULT / WITHDRAW_VAULT tested |

### Adapters (5)

| Adapter | Address | AddAdapter Tx |
| :--- | :--- | :--- |
| UniswapV3 | 0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23 | Already registered |
| CamelotV3 | 0xc067521A7C60f9379475959FB20E4c7b55FA2F06 | 0xbe7dc9350356c743cb37943025bfe6fcde40f9136474ad7753087720855e10f8 |
| CamelotV2 | 0xBe65710Afb2461A63A45749a78b4623F1d0B1918 | 0x5030682c891ac9c0259ca496f06e289d9bb841867b4e7bc02cfc2045645ae37e |
| PancakeV3 | 0xAbcC685Ef8DfadAF296120df56f680C6c6a39062 | 0x53318b5c024e2b27e107cc8a988867f81451df1caa095168ed4e267d4989d66b |
| SushiV3 | 0x16672cAA148BAf917c8ccF2A403A18049CF87193 | 0x49a9f8ea8280a2cb241dfeb505a0a2b7d77edb19d1d8dadb9fcaff7f04da619e |

### Vault (V6)

| Field | Value |
| :--- | :--- |
| Actions | DEPOSIT_VAULT (8), WITHDRAW_VAULT (9) |
| SDK | sdk/src/vault.ts - findBestVault(pair, amount) reads on-chain TVL |
| Test | MockVault on Sepolia: deposit 1 USDC -> 1 shares, withdraw 1 shares -> 1 USDC |

### Vault Tests (V6)

| Test | Result |
| :--- | :--- |
| DEPOSIT_VAULT USDC -> MockVault via Bundler V6 | PASSED - deposit 1 USDC -> 1 shares |
| WITHDRAW_VAULT shares -> USDC via Bundler V6 | PASSED - withdraw 1 shares -> 1 USDC |
| Vault bundle (SWAP WETH -> USDC + DEPOSIT_VAULT) | PASSED - 2 actions, 1 tx |
| findBestVault(pair, amount) reads on-chain TVL | PASSED - via sdk/src/vault.ts |
| Test file | sdk/tests/test-vault-v6.ts |

### PoolFinder (V6)

| Field | Value |
| :--- | :--- |
| SDK | sdk/src/pool.ts - findBestPool(tokenA, tokenB) reads on-chain liquidity |
| Fee tiers | 100, 500, 3000, 10000 |
| DEXes | UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3 |

### Bundler V6 Many-Bundle Test (15 Bundles, 2026-12-09)

Tester: 0xFF410D72e142293e052e0620e3a971B7dd5C2259
Result: 15/15 PASSED (2026-12-09, latest run)

| Bundle | Mode | Actions | Result | Tx |
| :--- | :--- | :--- | :--- | :--- |
| 1 | EOA | SEND + SWAP | OK | 0x8f785fc3cefb3ee73f8215dc2e7b4d9d6659077e273826bc46b03b2a2fe7f739 |
| 2 | EOA | ADD_LP + SEND | OK | 0xa0ce581fd5e6c86a6bc13241821a894db869f7e0ed393c6192879b79318df67e |
| 3 | EOA | REMOVE_LP + SWAP | OK | 0x84b046d0ec02703cbaa5375d5c87bcaa9c0235631b665b3f7e3c7ee38877ca08 |
| 4 | EOA | WRAP + UNWRAP | OK | 0xb602d3ddadd05c6f5e23e7b2d35d60c9733101d7de1049f813cfdac863a8b1ad |
| 5 | EOA | CREATE_POOL | OK | 0x2c6454392a4a71d096039a773d481eec57402e05a14ffd52377ff752c58fd4ee |
| 6 | EOA | DEPOSIT_VAULT + WITHDRAW_VAULT | OK | 0x2e29e85b4c74780cfbf8af13f9d6a70a9abfc4763175fe8744855876bab72ea2 |
| 7 | EOA | DEPOSIT_VAULT + SWAP | OK | 0x97c87a75be1c4e9afb6da7290c9cf0a8d955c1c8f318107485172a4201d0a8d1 |
| 8 | EOA | WITHDRAW_VAULT + SEND | OK | 0xc456a28f66ad8c4254e364f7d054837addb0d9c624a13843260a25666e3a0d93 |
| 9 | EOA | ADD_LP + DEPOSIT_VAULT | OK | 0xe4943dfb41eca272c3894007fc39daf38d7bc07d632054a8b6cf2751e8e80030 |
| 10 | EOA | SWAP + SEND + WRAP | OK | 0x803dffe0b4eb3fd3eba92ed3a507cb3a8f6127c95aac3029e4acf5d81e708e69 |
| 11 | PAYMASTER | SEND + WRAP + ADD_LP + UNWRAP + SWAP | OK | 0xd78a19c91628accbf97a218e175203b3eefe533e864529f1570a27875839544a |
| 12 | PAYMASTER | ADD_LP + UNWRAP + WRAP | OK | 0xfd22d7824465cce20eee7cc92d40aac0c289936e93032f6b1f8064cba24372a5 |
| 13 | PAYMASTER | SEND + SWAP + UNWRAP + ADD_LP + DEPOSIT_VAULT | OK | 0xf430dbfb76a8de1d05ebddbca2d7872776b0ce5d800ea87fb50f8f876834ff33 |
| 14 | PAYMASTER | UNWRAP + WRAP + SWAP + ADD_LP + SEND | OK | 0x237a1143ef2918d3e05e5e62ffdf1699e943d2d237169a532b9e4964c870d98c |
| 15 | PAYMASTER | REMOVE_LP + UNWRAP + SEND + SWAP | OK | 0xab6cf14854602a6d0a54323288db18c43cbc665ae44e7dad555aaf8c5123e6d9 | ADD_LP + WRAP + UNWRAP | OK | 0xbd13b062aec071a4a851fae2d4bf02f713a7a2ef4dd88237b3385ac6f0b6931e |

Test file: scripts/test/test-many-bundles.ts

## Paymaster V2 Fixed (Active)

| Field | Value |
| :--- | :--- |
| Contract | MerklePaymaster |
| Address | 0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf |
| Token | USDC |
| Markup | 10% (1000 bps) to treasury |
| EntryPoint | 0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789 |
| EntryPoint Deposit | 0.012 ETH, kept small + keeper top-up |
| Oracle | MockOracle 0xA2f0Da16fDFAF5877Fda2A8605d484D8CDA752C7, ETH $2500, 8 decimals |
| Status | Deployed + Setup Done + UserOp Test PASSED, USDG planned for Robinhood |
| Test tx (handleOps) | 0x34272a0149efaa10b200f76f03a675f07d75d264155919ddadc073a9e46dd3da |
| Test result | Smart USDC 5.0 -> 4.88945661, Smart ETH 0.012 -> 0.012 (unchanged, gas paid in USDC), Paymaster USDC 0.0 -> 0.0095849, Paymaster deposit 0.012 -> 0.0119943027 |
| Fix | validatePaymasterUserOp (UserOperation, bytes32, uint256), postOp (uint8 mode, bytes, uint256) |

## Smart Account V0.6 (Active)

| Field | Value |
| :--- | :--- |
| Contract | SimpleAccount06 |
| Address | 0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2 |
| Owner | 0xFF410D72e142293e052e0620e3a971B7dd5C2259 |
| EntryPoint | 0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789 (v0.6) |
| Factory | 0xa360aD831d9F8Ec39560bCed738aF3ef573ba580 |
| Status | Deployed + Funded 0.012 ETH + 5 USDC, Sponsored true, Approved Paymaster MaxUint256 |

## Bundler V4 (Proof, Kept)

| Field | Value |
| :--- | :--- |
| Contract | MerkleBundlerV4 |
| Address | 0x897384f83db3931227a4f58B1846F565F0518C56 |
| Token Factory | 0xC2F679445aa4d950959455B36a490872A4Dbd0d7 |
| Token Factory Fee | 0.001 ETH -> treasury |
| Deployer | 0xFF410D72e142293e052e0620e3a971B7dd5C2259 |
| Treasury | 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426 |
| Explorer | https://sepolia.arbiscan.io/address/0x897384f83db3931227a4f58B1846F565F0518C56 |
| Date | 2026-12-07 |
| Status | Deployed, kept as proof |

## Bundler V5 Tests Success (10/10)

TipConfig: minTip 0.000001, baseTip 0.000001, perActionTip 0.0000001, gasShareBps 1000
TIP Logic: baseTip + (actionCount * perActionTip) + buffer 0.0000002
Status: 10/10 success, No PENDING items

| Test | Tx |
| :--- | :--- |
| WRAP (1) | 0x4e61f3ddb873688b63d988392fa4b008a1db5d74d2a7e0ad3ca526942416737d |
| WRAP (2) | 0x39e93fef04b138d648c34a84d55c676858912d3ca217d1b0529516107021697a |
| WRAP for UNWRAP | 0x8ec2a8d6cc1af541f27abf554a4281fd1f73daefa8255b04facd7e5d90f79edd |
| UNWRAP | 0x828b8a8d276066acf4801aa2a63e1a9153d6ebf5759bf5df691dc6ea0ee7abc |
| Chained SWAP (PULL + SWAP WETH->USDC + SWAP USDC->NVDAx) | 0xad46dd716e673373521c393d5c44104441f56ba321e149c7ae0bdb6619032532 |
| CREATE_POOL (SPYx-USDC) | 0x7404c6258125643802e9bb4d562025ae55a7571999f18446d5bc125a658bbcc7 |
| ADD_LP (WETH-USDC, TokenId 4280) | 0x72bac3572bf0ee5ff72a215018067d1980ac2582d031cee64f7eedb7cb74ea53 |
| REMOVE_LP (TokenId 4280) | 0x383383966841cd4ad78957bb700388a50cd7040b89ed48a92508c943c00a6bb1 |
| CREATE_TOKEN (MTC) | 0x26904621116cbfd24be18c781500b78976bfff72c0281f3232f24d32287ffe98 |
| SEND (PULL + SEND USDC -> Treasury) | 0xbb88c84db21a2d571712af3f0fc86030c9c2ee14f5bf185b412a6c92fd58e034 |

Chained Result: Status 1, Gas 470758, Treasury +0.0000015, WETH -0.01, NVDAx +0.048248
SEND Result: Status 1, Gas 142816, Treasury +0.0001 USDC, User -0.0001 USDC
New Token MTC: 0x899Ab9891A203a447C0730C292B2695e2eC36B5b

## Paymaster + Smart06 Tests

| Test | Tx |
| :--- | :--- |
| UserOp (Transfer 0.1 USDC, gas USDC) | 0x34272a0149efaa10b200f76f03a675f07d75d264155919ddadc073a9e46dd3da |
| Approve Paymaster | 0x756fca2a42eb68c2857444a4b9b57538a4b30d78ece8fa4d45a0e86c961043ae |
| Create Smart06 | 0x129e71ea710d2e91361c689b86860a5a7ca471f9ea734e43d946ed6f5da505a8 |
| Fund Smart06 ETH | 0xa99cc7d3b23ab253758e695074d1e3d5cf0de4b473212a71af4ea710d755e4a81 |
| Fund Smart06 USDC | 0x69c1bb24e81ce027f79da4a0d68b7a9e0f3450496effcc0a46ea86c221e9254d |
| Set Sponsored | 0xdb2d53f3c846a7d17faa9b42b94b4f943e8c0d27a112b20ab015201f34d9982c |

## Tokens

| Token | Address |
| :--- | :--- |
| WETH | 0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a |
| USDC | 0xe323ABa063199b4F7fa29c981De1e37557ac634F |
| NVDAx | 0x0F19989b827Bc031e68ac5D06642BfB118800EFA |
| SPYx | 0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313 |
| TSLAx | 0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea |
| MTC (Merkle Test Coin, new) | 0x899Ab9891A203a447C0730C292B2695e2eC36B5b |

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

- MerkleBundlerV5 (old): 0xa164F11dC883Cb740303CC744C297B9fEB3dF978 - Deprecated, replaced by V6, kept for history
- MerkleBundlerV4 (old): 0x239Ec236b9eDa515029e8aF5f38B550425D20C94 - Deprecated, REMOVE_LP bug, do not use, kept for history
- MerkleBundler (oldest): 0xE4EC112bcA5599a1bc60C9C59C8CE34EF24579B9 - Deprecated, kept for history, Deploy Tx 0xc0c2f5722a10afc4e3b28b2152f6b7e0f507f50c7ec4bb01aeb921685dec, Date 2026-12-01

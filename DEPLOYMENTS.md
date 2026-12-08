# MerkleFi Deployments

## Arbitrum Sepolia (Testnet) — Current

Chain ID: 421614

### Bundler V5 (Active)
Contract: MerkleBundlerV5
Address: 0xa164F11dC883Cb740303CC744C297B9fEB3dF978
TIP: Dynamic - baseTip 0.000001 + perActionTip 0.0000001 per action, gasShareBps 1000 (10%)
Status: Deployed + Tested, TIP verified

### Paymaster V2 Fixed (Active)
Contract: MerklePaymaster
Address: 0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf
Token: USDC
Markup: 10% (1000 bps) to treasury
EntryPoint: 0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789
EntryPoint Deposit: 0.012 ETH, kept small + keeper top-up
Oracle: MockOracle 0xA2f0Da16fDFAF5877Fda2A8605d484D8CDA752C7, ETH $2500, 8 decimals
Status: Deployed + Setup Done + UserOp Test PASSED, USDG planned for 【entity-Robinhood¦canonical_name=Robinhood】
Test tx (handleOps): 0x34272a0149efaa10b200f76f03a675f07d75d264155919ddadc073a9e46dd3da
Test result: Smart USDC 5.0 -> 4.88945661, Smart ETH 0.012 -> 0.012 (unchanged, gas paid in USDC), Paymaster USDC 0.0 -> 0.0095849, Paymaster deposit 0.012 -> 0.0119943027
Fix: validatePaymasterUserOp (UserOperation, bytes32, uint256), postOp (uint8 mode, bytes, uint256)

### Smart Account V0.6 (Active)
Contract: SimpleAccount06
Address: 0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2
Owner: 0xFF410D72e142293e052e0620e3a971B7dd5C2259
EntryPoint: 0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789 (v0.6)
Factory: 0xa360aD831d9F8Ec39560bCed738aF3ef573ba580
Status: Deployed + Funded 0.012 ETH + 5 USDC, Sponsored true, Approved Paymaster MaxUint256

### Bundler V5 (Active)
Contract: MerkleBundlerV5
Address: 0xa164F11dC883Cb740303CC744C297B9fEB3dF978
TIP: Dynamic - baseTip 0.000001 + perActionTip 0.0000001 per action, gasShareBps 1000 (10%)
Adapters (5): UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3
Adapter UniswapV3: 0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23 - already registered
Adapter CamelotV3: 0xc067521A7C60f9379475959FB20E4c7b55FA2F06
AddAdapter CamelotV3 Tx: 0xbe7dc9350356c743cb37943025bfe6fcde40f9136474ad7753087720855e10f8
Adapter CamelotV2: 0xBe65710Afb2461A63A45749a78b4623F1d0B1918
AddAdapter CamelotV2 Tx: 0x5030682c891ac9c0259ca496f06e289d9bb841867b4e7bc02cfc2045645ae37e
Adapter PancakeV3: 0xAbcC685Ef8DfadAF296120df56f680C6c6a39062
AddAdapter PancakeV3 Tx: 0x53318b5c024e2b27e107cc8a988867f81451df1caa095168ed4e267d4989d66b
Adapter SushiV3: 0x16672cAA148BAf917c8ccF2A403A18049CF87193
AddAdapter SushiV3 Tx: 0x49a9f8ea8280a2cb241dfeb505a0a2b7d77edb19d1d8dadb9fcaff7f04da619e
Status: Deployed + Tested, TIP verified, 5 adapters registered

### Bundler V5 Tests Success (10/10)
Contract: MerkleBundlerV5
Address: 0xa164F11dC883Cb740303CC744C297B9fEB3dF978
TipConfig: minTip 0.000001, baseTip 0.000001, perActionTip 0.0000001, gasShareBps 1000
TIP Logic: baseTip + (actionCount * perActionTip) + buffer 0.0000002
Test WRAP Tx (1): 0x4e61f3ddb873688b63d988392fa4b008a1db5d74d2a7e0ad3ca526942416737d
Test WRAP Tx (2): 0x39e93fef04b138d648c34a84d55c676858912d3ca217d1b0529516107021697a
Test WRAP for UNWRAP Tx: 0x8ec2a8d6cc1af541f27abf554a4281fd1f73daefa8255b04facd7e5d90f79edd
Test UNWRAP Tx: 0x828b8a8d276066acf4801aa2a63e1a9c153d6ebf5759bf5df691dc6ea0ee7abc
Test Chained SWAP Tx (PULL + SWAP WETH->USDC + SWAP USDC->NVDAx): 0xad46dd716e673373521c393d5c44104441f56ba321e149c7ae0bdb6619032532
Test Chained Result: Status 1, Gas 470758, Treasury +0.0000015, WETH -0.01, NVDAx +0.048248
Test CREATE_POOL Tx (SPYx-USDC): 0x7404c6258125643802e9bb4d562025ae55a7571999f18446d5bc125a658bbcc7
Test ADD_LP Tx (WETH-USDC): 0x72bac3572bf0ee5ff72a215018067d1980ac2582d031cee64f7eedb7cb74ea53
Minted TokenId: 4280
Test REMOVE_LP Tx (TokenId 4280): 0x383383966841cd4ad78957bb700388a50cd7040b89ed48a92508c943c00a6bb1
Test CREATE_TOKEN Tx (Merkle Test Coin MTC): 0x26904621116cbfd24be18c781500b78976bfff72c0281f3232f24d32287ffe98
New Token MTC: 0x899Ab9891A203a447C0730C292B2695e2eC36B5b
Test SEND Tx (PULL + SEND USDC -> Treasury): 0xbb88c84db21a2d571712af3f0fc86030c9c2ee14f5bf185b412a6c92fd58e034
Test SEND Result: Status 1, Gas 142816, Treasury +0.0001 USDC, User -0.0001 USDC
Status: 10/10 success, No PENDING items

### Paymaster + Smart06 Tests
Paymaster: 0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf
Smart06: 0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2
Test UserOp (Transfer 0.1 USDC, gas USDC): 0x34272a0149efaa10b200f76f03a675f07d75d264155919ddadc073a9e46dd3da
Test Approve Paymaster Tx: 0x756fca2a42eb68c2857444a4b9b57538a4b30d78ece8fa4d45a0e86c961043ae
Test Create Smart06 Tx: 0x129e71ea710d2e91361c689b86860a5a7ca471f9ea734e43d946ed6f5da505a8
Test Fund Smart06 ETH Tx: 0xa99cc7d3b23ab253758e695074d1e3d5cf0de4b473212a71af4ea710d755e4a81
Test Fund Smart06 USDC Tx: 0x69c1bb24e81ce027f79da4a0d68b7a9e0f3450496effcc0a46ea86c221e9254d
Test Set Sponsored Tx: 0xdb2d53f3c846a7d17faa9b42b94b4f943e8c0d27a112b20ab015201f34d9982c

### Tokens
WETH: 0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a
USDC: 0xe323ABa063199b4F7fa29c981De1e37557ac634F
NVDAx: 0x0F19989b827Bc031e68ac5D06642BfB118800EFA
SPYx: 0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313
TSLAx: 0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea
MTC (Merkle Test Coin, new): 0x899Ab9891A203a447C0730C292B2695e2eC36B5b

### Pools
WETH-USDC: 0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43
NVDAx-USDC: 0xE1D5258194Def16982162E290135dcccB73dE5b3
SPYx-USDC: Created via Tx 0x7404c6258125643802e9bb4d562025ae55a7571999f18446d5bc125a658bbcc7 - check address on Arbiscan

### Uniswap
Factory: 0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e
Position Manager: 0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65
SwapRouter02: 0x101F443B4d1b059569569D643917553c771E1b9663E
QuoterV2: 0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B

## Arbitrum Sepolia (Testnet) — Old / Deprecated
Contract: MerkleBundlerV4 (old)
Address: 0x239Ec236b9eDa515029e8aF5f38B550425D20C94
UniswapV3 Adapter (old): 0x8Dac8714446C5A897C64dD26f003fE1e2b91C09e
Status: Deprecated — REMOVE_LP bug (adapter signature mismatch + missing NFT approve). Do not use. Kept for history of early test transactions.

## Arbitrum Sepolia (Testnet) — Oldest
Contract: MerkleBundler
Address: 0xE4EC112bcA5599a1bc60C9C59C8CE34EF24579B9
Deployer / Treasury / Registry / Owner: 0x36bF22399B5f2438c93E50fFC638853180B617a1
Deploy Tx: 0xc0c2f5722a10afc4e3b28b2152f6b7e0f507f50c7ec4bb01aeb921685dec
Date: 2026-12-01
Status: Deprecated, kept for history
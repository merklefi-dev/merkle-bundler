export const BUNDLER = "0xfe0E7ccDf4039d3082253a7Ee513a42db64bacDa";

export const TOKEN_FACTORY = "0xC2F679445aa4d950959455B36a490872A4Dbd0d7";
export const PAYMASTER = "0x785a222CB3Afb00b3B888D83aAe40F51768b8A98";
export const PAYMASTER_LEGACY = "0xdb1ed3c50f52D4248Df2839AD6a33fE97Fa43735";

export const MERKLE_7702_IMPL = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";
export const ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
export const ENTRYPOINT_V06 = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
export const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
export const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
export const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
export const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";
export const SPYx = "0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313";
export const TSLAx = "0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea";
export const NEW_TOKEN = "0x0000000000000000000000000000000000000001";
export const UNI_QUOTER = "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B";
export const CAMELOT_V3_QUOTER = "0xe49ef2F48539EA7498605CC1B3a242042cb5FC83";
export const CAMELOT_V2_ROUTER = "0xc873fEcbd354f5A56E00E710B90EF4201db2448d";

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export const ADAPTERS = {
  UniswapV3: "0x28f006145Ff437807adf3Bc588c84B0007223598",
  CamelotV3: "0x01b5a1cD1c95a7A0c1A23d69F8d28Cb6262635A9",
  CamelotV2: "0xDAB6e916d56A1E10AC00F5b49bDABc127993fc86",
  PancakeV3: "0x24E1c59afF0AC3648bDE1e6d5a780B4ad660631B",
  SushiV3: "0x16672cAA148BAf917c8ccF2A403A18049CF87193",
  UniswapV4: ZERO_ADDRESS,
  Aero: ZERO_ADDRESS,
  Ramses: ZERO_ADDRESS,
    Metric: ZERO_ADDRESS,
    Giga: ZERO_ADDRESS,
    Alandale: ZERO_ADDRESS,
    Fables: ZERO_ADDRESS,
    Up: ZERO_ADDRESS,
  Fluid: ZERO_ADDRESS,
  Curve: ZERO_ADDRESS,
};

export type DexName = keyof typeof ADAPTERS;

export const ADAPTERS_BY_CHAIN: Record<number, Record<DexName, string>> = {
  421614: { ...ADAPTERS },
  4663: {
    UniswapV3: ZERO_ADDRESS,
    CamelotV3: ZERO_ADDRESS,
    CamelotV2: ZERO_ADDRESS,
    PancakeV3: ZERO_ADDRESS,
    SushiV3: ZERO_ADDRESS,
    UniswapV4: ZERO_ADDRESS,
    Aero: ZERO_ADDRESS,
    Ramses: ZERO_ADDRESS,
    Metric: ZERO_ADDRESS,
    Giga: ZERO_ADDRESS,
    Alandale: ZERO_ADDRESS,
    Fables: ZERO_ADDRESS,
    Up: ZERO_ADDRESS,
    Fluid: ZERO_ADDRESS,
    Curve: ZERO_ADDRESS,
  },
  42161: {
    UniswapV3: ZERO_ADDRESS,
    CamelotV3: ZERO_ADDRESS,
    CamelotV2: ZERO_ADDRESS,
    PancakeV3: ZERO_ADDRESS,
    SushiV3: ZERO_ADDRESS,
    UniswapV4: ZERO_ADDRESS,
    Aero: ZERO_ADDRESS,
    Ramses: ZERO_ADDRESS,
    Metric: ZERO_ADDRESS,
    Giga: ZERO_ADDRESS,
    Alandale: ZERO_ADDRESS,
    Fables: ZERO_ADDRESS,
    Up: ZERO_ADDRESS,
    Fluid: ZERO_ADDRESS,
    Curve: ZERO_ADDRESS,
  },
};

export const DEX_INFRA_BY_CHAIN: Record<number, { fluidFactory?: string; curveMetaRegistry?: string }> = {
  421614: {},
  42161: {
    fluidFactory: "0x91716c4eda1fb55e84bf8b4c7085f84285c19085",
    curveMetaRegistry: "0x13526206545e2DC7CcfBaF28dC88F440ce7AD3e0",
  },
};

export const RPC_BY_CHAIN: Record<number, string> = {
  421614: "https://sepolia-rollup.arbitrum.io/rpc",
  42161: "https://arb1.arbitrum.io/rpc",
  46630: "https://robinhood-sepolia-rpc.publicnode.com",
  4663: "https://rpc.mainnet.chain.robinhood.com",
  84532: "https://sepolia.base.org",
};

export const ACTIONS = {
  SEND: 0,
  SWAP: 1,
  ADD_LIQUIDITY: 2,
  REMOVE_LIQUIDITY: 3,
  WRAP: 4,
  UNWRAP: 5,
  PULL: 6,
  CREATE_POOL: 7,
  DEPOSIT_VAULT: 8,
  WITHDRAW_VAULT: 9,
  CREATE_TOKEN: 10,
} as const;
export const BASE_TIP = 5000000000000n;
export const PER_ACTION_TIP = 500000000000n;
export const GAS_SHARE_BPS = 0n;
export const MIN_TIP = 5000000000000n;
export const TIP = BASE_TIP;
export const CREATE_TOKEN_FEE = 10000000000000000n;
export const MAX_ACTIONS_PER_BUNDLE = 7;
export const SWAP_FEE = 3000;
export const LP_FEE = 3000;
export const LP_TICK_LOWER = -887220;
export const LP_TICK_UPPER = 887220;

export const CONTRACTS_BY_CHAIN: Record<number, { bundler: string; paymaster: string; tokenFactory: string; weth: string; usdc: string; usdcDecimals: number; oracle: string }> = {
  421614: { bundler: BUNDLER, paymaster: PAYMASTER, tokenFactory: TOKEN_FACTORY, weth: WETH, usdc: USDC, usdcDecimals: 18, oracle: ZERO_ADDRESS },
  4663: { bundler: ZERO_ADDRESS, paymaster: ZERO_ADDRESS, tokenFactory: ZERO_ADDRESS, weth: "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73", usdc: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", usdcDecimals: 6, oracle: ZERO_ADDRESS },
  46630: {
    bundler: "0x92B3f5D9c1014645163DA76B945c0081114bfe29",
    paymaster: "0x13064C9C89F2D7EC385A3e324aCD68b1003e5EAA",
    tokenFactory: "0xd464030586a86613e90f0E33cB712ec5e24aFBc5",
    weth: "0x63F93E0CBEA7e83519b6E37D047904d4EaC9F3d2",
    usdc: "0x9c148df92bCa160d12849cDb6EEC81657589C023",
    usdcDecimals: 6,
    oracle: "0x890FE7d0681866a68Cf9fB1409aB0bb96613f90D",
  },
  84532: { bundler: "0xd464030586a86613e90f0E33cB712ec5e24aFBc5", paymaster: "0xD37089544099CE54AF6Eac85703E520Ebb993F91", tokenFactory: "0x890FE7d0681866a68Cf9fB1409aB0bb96613f90D", weth: "0x4200000000000000000000000000000000000006", usdc: "0xC464da097ce7C713672D565594AB68E8C3b476BD", usdcDecimals: 6, oracle: "0x9c148df92bCa160d12849cDb6EEC81657589C023" },
};
import { IS_MAINNET, selectedChainId } from "./chain";

const ZERO = "0x0000000000000000000000000000000000000000";

const SEPOLIA = {
  bundler: "0xfe0E7ccDf4039d3082253a7Ee513a42db64bacDa",
  paymaster: "0x785a222CB3Afb00b3B888D83aAe40F51768b8A98",
  paymasterLegacy: "0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d",
  tokenFactory: "0xC2F679445aa4d950959455B36a490872A4Dbd0d7",
  batchSender: "0x830840286fD4161C5C39B4d6b982c46E1A07D9e1",
  coinRegistry: "0xb1838168143c64ae594855e0De13bb15b02c7713",
  vanityRegistry: "0xbb0697c3EDa56D60b440719c30BFb1685d582367",
  metadataRegistry: "0x28b9499D70d71E77e6c0C33B518C32C318aEba3e",
  lpLocker: "0x69B7acC0bc3743FE8975F65eeeE7d831b299AF07",
  merkle7702Impl: "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1",
  treasury: "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426",
  uniQuoter: "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B",
  uniAdapter: "0x28f006145Ff437807adf3Bc588c84B0007223598",
  mockVault: "0xb7C1B7658dB42126fDaC9b67Dbee6BE9013C2419",
  nvdax: "0x0F19989b827Bc031e68ac5D06642BfB118800EFA",
  morpho: "0x06bd880749D3799565276C075CDc82104d9B61EB", morphoAdapter: "0xc2cEE5864d7D4a989ED59c3031E0c1703814132D", morphoOracle: "0xC0ab029A4A64DE6410c5F3734fB343c832198bc5", morphoIrm: "0x1ed4e6C7Ffb0EB01B2a12d79e970928362d419bE",
  aavePool: "0xBfC91D59fdAA134A4ED45f7B584cAf96D7792Eff", aaveAdapter: "0x894519B7974FfABdfAb5Ded4c8061A7EC0417757", aaveUsdc: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d", aaveWeth: "0x1dF462e2712496373A347f8ad10802a5E95f053D",
};

const MAINNET: typeof SEPOLIA = {
  bundler: process.env.NEXT_PUBLIC_BUNDLER || ZERO,
  paymaster: process.env.NEXT_PUBLIC_PAYMASTER || ZERO,
  paymasterLegacy: ZERO,
  tokenFactory: process.env.NEXT_PUBLIC_TOKEN_FACTORY || ZERO,
  batchSender: process.env.NEXT_PUBLIC_BATCH_SENDER || ZERO,
  coinRegistry: process.env.NEXT_PUBLIC_COIN_REGISTRY || ZERO,
  vanityRegistry: process.env.NEXT_PUBLIC_VANITY_REGISTRY || ZERO,
  metadataRegistry: process.env.NEXT_PUBLIC_METADATA_REGISTRY || ZERO,
  lpLocker: process.env.NEXT_PUBLIC_LP_LOCKER || ZERO,
  merkle7702Impl: process.env.NEXT_PUBLIC_MERKLE_7702_IMPL || ZERO,
  treasury: "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426",
  uniQuoter: "0x61fFE014bA17989E743c5F6cB21bF9697530B21e",
  uniAdapter: process.env.NEXT_PUBLIC_UNI_ADAPTER || ZERO,
  mockVault: ZERO,
  nvdax: ZERO,
  morpho: ZERO, morphoAdapter: ZERO, morphoOracle: ZERO, morphoIrm: ZERO, aavePool: ZERO, aaveAdapter: ZERO, aaveUsdc: ZERO, aaveWeth: ZERO,
};




export type ChainContracts = typeof SEPOLIA & { weth: string; usdc: string; usdcDecimals: number; oracle: string };

const EMPTY: ChainContracts = {
  ...SEPOLIA,
  bundler: ZERO, paymaster: ZERO, paymasterLegacy: ZERO, tokenFactory: ZERO,
  batchSender: ZERO, coinRegistry: ZERO, vanityRegistry: ZERO, metadataRegistry: ZERO,
  lpLocker: ZERO, merkle7702Impl: ZERO, uniQuoter: ZERO, uniAdapter: ZERO, mockVault: ZERO, nvdax: ZERO, morpho: ZERO, morphoAdapter: ZERO, morphoOracle: ZERO, morphoIrm: ZERO, aavePool: ZERO, aaveAdapter: ZERO, aaveUsdc: ZERO, aaveWeth: ZERO,
  weth: ZERO, usdc: ZERO, usdcDecimals: 6, oracle: ZERO,
};

export const CONTRACTS_BY_CHAIN: Record<number, ChainContracts> = {
  421614: { ...SEPOLIA, weth: "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a", usdc: "0xe323ABa063199b4F7fa29c981De1e37557ac634F", usdcDecimals: 18, oracle: ZERO },
  46630: {
    ...EMPTY,
    bundler: "0x92B3f5D9c1014645163DA76B945c0081114bfe29",
    paymaster: "0x13064C9C89F2D7EC385A3e324aCD68b1003e5EAA",
    tokenFactory: "0xd464030586a86613e90f0E33cB712ec5e24aFBc5",
    batchSender: "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a",
    coinRegistry: "0x3D17e518f510a3d6b2765AF1A8080883C0D751aa",
    metadataRegistry: "0xb5d9EA82df46b42Eaf0Ce93df6e409E7A5eB8145",
    lpLocker: "0x69846f7059A38E0e4568640A151E482554f63E54",
    uniAdapter: "0x6a6fED667E15DA1e7Ebd59601e756CF859FaD03B",
    weth: "0x63F93E0CBEA7e83519b6E37D047904d4EaC9F3d2",
    usdc: "0x9c148df92bCa160d12849cDb6EEC81657589C023",
    usdcDecimals: 6,
    oracle: "0x890FE7d0681866a68Cf9fB1409aB0bb96613f90D",
  },
  84532: { ...EMPTY, bundler: "0xd464030586a86613e90f0E33cB712ec5e24aFBc5", paymaster: "0xD37089544099CE54AF6Eac85703E520Ebb993F91", batchSender: "0xCD3953A89aD61fa80cCaceA5829f0C0524e60A5e", coinRegistry: "0x3b678674F43541AD199f5Ec1d985E745C905469b", metadataRegistry: "0xe841C13EB8076FC3464a52c6c808296954B37e18", lpLocker: "0x0DF805511263c81FF587B1361ca87D6D830AaF3D", tokenFactory: "0x890FE7d0681866a68Cf9fB1409aB0bb96613f90D", weth: "0x4200000000000000000000000000000000000006", usdc: "0xC464da097ce7C713672D565594AB68E8C3b476BD", usdcDecimals: 6, oracle: ZERO, uniAdapter: "0x6a6fED667E15DA1e7Ebd59601e756CF859FaD03B", uniQuoter: "0xC5290058841028F1614F3A6F0F5816cAd0df5E27", morpho: "0x8b427b737D864634f1258421E93C3e9e3c719de3", morphoAdapter: "0xc80c4d000b83f22Aeb676537E708c183Fdf32159", morphoOracle: "0x3D17e518f510a3d6b2765AF1A8080883C0D751aa", morphoIrm: "0x9228f6A004e6262C1c6A750257e389a35f578f86" },
};

export function getContracts(chainId: number): ChainContracts {
  return CONTRACTS_BY_CHAIN[chainId] || CONTRACTS_BY_CHAIN[421614];
}
export const CONTRACTS: ChainContracts = IS_MAINNET
  ? { ...MAINNET, weth: "0x82aF49447d8a07e3bd95BD0d56f35241523fBab1", usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", usdcDecimals: 6, oracle: ZERO }
  : getContracts(selectedChainId());
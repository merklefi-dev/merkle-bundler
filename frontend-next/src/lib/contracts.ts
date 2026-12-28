import { IS_MAINNET } from "./chain";

const ZERO = "0x0000000000000000000000000000000000000000";

const SEPOLIA = {
  bundler: "0x505ecdb9cbF078BD9C98cc13eEA7f67d67090220",
  paymaster: "0x785a222CB3Afb00b3B888D83aAe40F51768b8A98",
  paymasterLegacy: "0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d",
  tokenFactory: "0xC2F679445aa4d950959455B36a490872A4Dbd0d7",
  batchSender: "0xf36C746870e188a6F2CEB4F2eed0c4d9f1bF57b8",
  coinRegistry: "0xb1838168143c64ae594855e0De13bb15b02c7713",
  vanityRegistry: "0xbb0697c3EDa56D60b440719c30BFb1685d582367",
  metadataRegistry: "0x28b9499D70d71E77e6c0C33B518C32C318aEba3e",
  lpLocker: "0x69B7acC0bc3743FE8975F65eeeE7d831b299AF07",
  merkle7702Impl: "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1",
  treasury: "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426",
  uniQuoter: "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B",
  uniAdapter: "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23",
  mockVault: "0xb7C1B7658dB42126fDaC9b67Dbee6BE9013C2419",
  nvdax: "0x0F19989b827Bc031e68ac5D06642BfB118800EFA",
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
};

export const CONTRACTS = IS_MAINNET ? MAINNET : SEPOLIA;


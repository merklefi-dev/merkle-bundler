export type MerkleNetwork = "sepolia" | "mainnet";

export const NETWORK: MerkleNetwork =
  process.env.NEXT_PUBLIC_MERKLE_NETWORK === "mainnet" ? "mainnet" : "sepolia";

export const IS_MAINNET = NETWORK === "mainnet";

export const CHAIN = IS_MAINNET
  ? {
      id: 42161,
      name: "Arbitrum One",
      rpcUrls: [
        "https://arb1.arbitrum.io/rpc",
        "https://arbitrum-one.gateway.tenderly.co",
        "https://arbitrum.drpc.org",
      ],
      explorer: "https://arbiscan.io",
      blockscout: "https://arbitrum.blockscout.com",
      usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
      usdcDecimals: 6,
      weth: "0x82aF49447d8a07e3bd95BD0d56f35241523fBab1",
    }
  : {
      id: 421614,
      name: "Arbitrum Sepolia",
      rpcUrls: [
        "https://sepolia-rollup.arbitrum.io/rpc",
        "https://arbitrum-sepolia.gateway.tenderly.co",
        "https://arbitrum-sepolia.drpc.org",
      ],
      explorer: "https://sepolia.arbiscan.io",
      blockscout: "https://arbitrum-sepolia.blockscout.com",
      usdc: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
      usdcDecimals: 18,
      weth: "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a",
    };

export const CHAIN_ID = CHAIN.id;
export const EXPLORER = CHAIN.explorer;
export const BLOCKSCOUT = CHAIN.blockscout;
export const USDC_ADDRESS = CHAIN.usdc;
export const USDC_DECIMALS = CHAIN.usdcDecimals;
export const WETH_ADDRESS = CHAIN.weth;

export function txUrl(hash: string): string {
  return EXPLORER + "/tx/" + hash;
}

export function addressUrl(address: string): string {
  return EXPLORER + "/address/" + address;
}

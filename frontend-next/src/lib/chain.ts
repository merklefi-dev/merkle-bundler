export type MerkleNetwork = "sepolia" | "mainnet";

export const NETWORK: MerkleNetwork =
  process.env.NEXT_PUBLIC_MERKLE_NETWORK === "mainnet" ? "mainnet" : "sepolia";

export const IS_MAINNET = NETWORK === "mainnet";

const ARBITRUM_CHAIN = IS_MAINNET
  ? {
      id: 42161,
      name: "Arbitrum One",
      rpcUrls: [
        "https://arbitrum-one-rpc.publicnode.com",
        "https://arbitrum.llamarpc.com",
        "https://arb1.arbitrum.io/rpc",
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
        "https://arbitrum-sepolia-rpc.publicnode.com",
        "https://sepolia-rollup.arbitrum.io/rpc",
      ],
      explorer: "https://sepolia.arbiscan.io",
      blockscout: "https://arbitrum-sepolia.blockscout.com",
      usdc: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
      usdcDecimals: 18,
      weth: "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a",
    };

export function txUrl(hash: string): string {
  return EXPLORER + "/tx/" + hash;
}

export function addressUrl(address: string): string {
  return EXPLORER + "/address/" + address;
}

export const CHAINS_BY_ID: Record<number, typeof ARBITRUM_CHAIN> = {
  421614: {
    id: 421614, name: "Arbitrum Sepolia",
    rpcUrls: ["https://arbitrum-sepolia-rpc.publicnode.com", "https://sepolia-rollup.arbitrum.io/rpc"],
    explorer: "https://sepolia.arbiscan.io", blockscout: "https://arbitrum-sepolia.blockscout.com",
    usdc: "0xe323ABa063199b4F7fa29c981De1e37557ac634F", usdcDecimals: 18,
    weth: "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a",
  },
  46630: {
    id: 46630, name: "Robinhood Testnet",
    rpcUrls: ["https://robinhood-sepolia-rpc.publicnode.com"],
    explorer: "https://explorer.testnet.chain.robinhood.com", blockscout: "https://explorer.testnet.chain.robinhood.com",
    usdc: "0x9c148df92bCa160d12849cDb6EEC81657589C023", usdcDecimals: 6,
    weth: "0x63F93E0CBEA7e83519b6E37D047904d4EaC9F3d2",
  },
  84532: {
    id: 84532, name: "Base Sepolia",
    rpcUrls: ["https://base-sepolia-rpc.publicnode.com", "https://sepolia.base.org"],
    explorer: "https://sepolia.basescan.org", blockscout: "https://base-sepolia.blockscout.com",
    usdc: "0xC464da097ce7C713672D565594AB68E8C3b476BD", usdcDecimals: 6,
    weth: "0x4200000000000000000000000000000000000006",
  },
};

export function selectedChainId(): number {
  if (typeof window === "undefined") return ARBITRUM_CHAIN.id;
  const saved = Number(localStorage.getItem("merklefi-chain"));
  return CHAINS_BY_ID[saved] ? saved : ARBITRUM_CHAIN.id;
}
export const CHAIN = CHAINS_BY_ID[selectedChainId()] || ARBITRUM_CHAIN;
export const CHAIN_ID = CHAIN.id;
export const EXPLORER = CHAIN.explorer;
export const BLOCKSCOUT = CHAIN.blockscout;
export const USDC_ADDRESS = CHAIN.usdc;
export const USDC_DECIMALS = CHAIN.usdcDecimals;
export const WETH_ADDRESS = CHAIN.weth;
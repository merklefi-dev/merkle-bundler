import { ethers } from "ethers";
import { CHAIN, CHAIN_ID } from "./chain";

export const RPC_URLS = CHAIN.rpcUrls;

function rpcUrls(): string[] {
  const isServer = typeof window === "undefined";
  const envUrl = isServer
    ? process.env.ARBITRUM_RPC_URL || process.env.ARBITRUM_SEPOLIA_RPC_URL
    : process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL || process.env.NEXT_PUBLIC_ARBITRUM_SEPOLIA_RPC_URL;
  if (!envUrl) return RPC_URLS;
  const rest = RPC_URLS.filter((u) => u !== envUrl);
  return isServer ? [envUrl, ...rest] : [...rest, envUrl];
}

export function makeProvider(): ethers.FallbackProvider {
  const urls = rpcUrls();
  return new ethers.FallbackProvider(
    urls.map((url, i) => ({
      provider: new ethers.JsonRpcProvider(url, CHAIN_ID, { staticNetwork: true, batchMaxCount: 10, batchStallTime: 50 }),
      priority: i + 1,
      stallTimeout: 2500,
      weight: 1,
    })),
    CHAIN_ID,
    { quorum: 1 }
  );
}

export async function rpcSend(method: string, params: any[]): Promise<any> {
  const urls = rpcUrls();
  let lastError: any = null;
  for (const url of urls) {
    try {
      return await new ethers.JsonRpcProvider(url, CHAIN_ID, { staticNetwork: true, batchMaxCount: 10, batchStallTime: 50 }).send(method, params);
    } catch (e: any) {
      if (e?.code === "CALL_EXCEPTION") throw e;
      lastError = e;
    }
  }
  throw lastError || new Error("All RPC endpoints failed");
}

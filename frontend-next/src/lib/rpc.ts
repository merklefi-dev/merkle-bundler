import { ethers } from "ethers";

export const RPC_URLS = [
  "https://sepolia-rollup.arbitrum.io/rpc",
  "https://arbitrum-sepolia-rpc.publicnode.com",
  "https://arbitrum-sepolia.gateway.tenderly.co",
  "https://arbitrum-sepolia.drpc.org",
];

export function makeProvider(): ethers.FallbackProvider {
  const envUrl = typeof process !== "undefined" ? process.env.ARBITRUM_SEPOLIA_RPC_URL : undefined;
  const urls = envUrl ? [envUrl, ...RPC_URLS.filter((u) => u !== envUrl)] : RPC_URLS;
  return new ethers.FallbackProvider(
    urls.map((url, i) => ({
      provider: new ethers.JsonRpcProvider(url, 421614, { staticNetwork: true }),
      priority: i + 1,
      stallTimeout: 2500,
      weight: 1,
    })),
    421614,
    { quorum: 1 }
  );
}

export async function rpcSend(method: string, params: any[]): Promise<any> {
  const envUrl = typeof process !== "undefined" ? process.env.ARBITRUM_SEPOLIA_RPC_URL : undefined;
  const urls = envUrl ? [envUrl, ...RPC_URLS.filter((u) => u !== envUrl)] : RPC_URLS;
  let lastError: any = null;
  for (const url of urls) {
    try {
      return await new ethers.JsonRpcProvider(url, 421614, { staticNetwork: true }).send(method, params);
    } catch (e: any) {
      if (e?.code === "CALL_EXCEPTION" || e?.reason || e?.data) throw e;
      lastError = e;
    }
  }
  throw lastError || new Error("All RPC endpoints failed");
}

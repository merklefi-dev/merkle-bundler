import { NextRequest, NextResponse } from "next/server";

const ZERO = "0x0000000000000000000000000000000000000000";
const TESTNET_OF: Record<number, number> = { 42161: 421614, 4663: 46630, 8453: 84532 };

type Found = { address: string; name: string; symbol: string };

async function fromEtherscan(chainId: number, address: string): Promise<Found[]> {
  const key = process.env.ETHERSCAN_API_KEY;
  if (!key) throw new Error("Explorer API key not configured");
  const url =
    "https://api.etherscan.io/v2/api?chainid=" + chainId +
    "&module=account&action=tokentx&address=" + address +
    "&page=1&offset=1000&sort=desc&apikey=" + key;
  const res = await fetch(url, { cache: "no-store" });
  const json = await res.json();
  if (!Array.isArray(json.result)) return [];
  const seen = new Map<string, Found>();
  for (const t of json.result) {
    if ((t.from || "").toLowerCase() !== ZERO) continue;
    if ((t.to || "").toLowerCase() !== address) continue;
    const token = (t.contractAddress || "").toLowerCase();
    if (!token || seen.has(token)) continue;
    seen.set(token, { address: token, name: t.tokenName || t.tokenSymbol || "", symbol: t.tokenSymbol || "" });
  }
  return [...seen.values()];
}

async function fromBlockscout(host: string, address: string): Promise<Found[]> {
  const base = "https://" + host + "/api/v2/addresses/" + address + "/token-transfers?type=ERC-20";
  const seen = new Map<string, Found>();
  let url: string | null = base;
  for (let page = 0; url && page < 5; page++) {
    let json: any = null;
    for (let attempt = 0; attempt < 3 && !json; attempt++) {
      try {
        const res = await fetch(url, { cache: "no-store", headers: { accept: "application/json", "user-agent": "MerkleFi/1.0" } });
        json = await res.json();
      } catch (e: any) {
        if (attempt === 2) throw new Error("Blockscout fetch failed: " + (e?.cause?.code || e?.message || "unknown"));
      }
    }
    for (const t of json.items || []) {
      const from = (t.from?.hash || "").toLowerCase();
      const to = (t.to?.hash || "").toLowerCase();
      if (from !== ZERO || to !== address) continue;
      const token = (t.token?.address_hash || t.token?.address || "").toLowerCase();
      if (!token || seen.has(token)) continue;
      seen.set(token, { address: token, name: t.token?.name || t.token?.symbol || "", symbol: t.token?.symbol || "" });
    }
    const np = json.next_page_params;
    url = np ? base + "&" + new URLSearchParams(np).toString() : null;
  }
  return [...seen.values()];
}

export async function GET(req: NextRequest) {
  const address = (req.nextUrl.searchParams.get("address") || "").toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(address)) {
    return NextResponse.json({ error: "Invalid address" }, { status: 400 });
  }
  const rawChain = Number(req.nextUrl.searchParams.get("chainId") || "421614");
  const chainId = TESTNET_OF[rawChain] || rawChain;
  if (![421614, 46630, 84532].includes(chainId)) {
    return NextResponse.json({ error: "Unsupported chain" }, { status: 400 });
  }
  try {
    const tokens =
      chainId === 46630 ? await fromBlockscout("explorer.testnet.chain.robinhood.com", address)
      : chainId === 84532 ? await fromBlockscout("base-sepolia.blockscout.com", address)
      : await fromEtherscan(chainId, address);
    return NextResponse.json({ tokens });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Explorer request failed" }, { status: 502 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { CHAIN_ID, EXPLORER } from "../../../lib/chain";

const ZERO = "0x0000000000000000000000000000000000000000";

export async function GET(req: NextRequest) {
  const address = (req.nextUrl.searchParams.get("address") || "").toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(address)) {
    return NextResponse.json({ error: "Invalid address" }, { status: 400 });
  }
  const key = process.env.ETHERSCAN_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Explorer API key not configured" }, { status: 500 });
  }
  const url =
    "https://api.etherscan.io/v2/api?chainid=" + CHAIN_ID + "&module=account&action=tokentx&address=" +
    address +
    "&page=1&offset=1000&sort=desc&apikey=" +
    key;
  try {
    const res = await fetch(url, { cache: "no-store" });
    const json = await res.json();
    if (!Array.isArray(json.result)) {
      return NextResponse.json({ tokens: [] });
    }
    const seen = new Map<string, { address: string; name: string; symbol: string }>();
    for (const t of json.result) {
      if ((t.from || "").toLowerCase() !== ZERO) continue;
      if ((t.to || "").toLowerCase() !== address) continue;
      const token = (t.contractAddress || "").toLowerCase();
      if (!token || seen.has(token)) continue;
      seen.set(token, { address: token, name: t.tokenName || t.tokenSymbol || "", symbol: t.tokenSymbol || "" });
    }
    return NextResponse.json({ tokens: [...seen.values()] });
  } catch {
    return NextResponse.json({ error: "Explorer request failed" }, { status: 502 });
  }
}

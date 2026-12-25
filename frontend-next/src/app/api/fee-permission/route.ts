import { NextResponse } from "next/server";
import { CONTRACTS } from "../../../lib/contracts";
import { USDC_ADDRESS } from "../../../lib/chain";
import { ethers } from "ethers";
import { makeProvider } from "../../../lib/rpc";

const DELEGATION_MANAGER = "0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3";
const USDC = USDC_ADDRESS;
const TREASURY = CONTRACTS.treasury;
const FEE_USDC = "0.01";

const store: Map<string, { context: string; expiry: number }> =
  (globalThis as any).__feePermissions || new Map();
(globalThis as any).__feePermissions = store;

export async function POST(req: Request) {
  try {
    const key = process.env.RELAYER_PRIVATE_KEY;
    if (!key) return NextResponse.json({ error: "Relayer not configured" }, { status: 500 });
    const body = await req.json();

    if (body?.action === "store") {
      const from = ethers.getAddress(String(body.from || ""));
      const context = String(body.context || "");
      if (!/^0x[0-9a-fA-F]{100,}$/.test(context)) {
        return NextResponse.json({ error: "Invalid context" }, { status: 400 });
      }
      const expiry = Number(body.expiry || 0);
      store.set(from.toLowerCase(), { context, expiry });
      return NextResponse.json({ ok: true, from, expiry });
    }

    if (body?.action === "redeem") {
      const from = ethers.getAddress(String(body.from || ""));
      const entry = store.get(from.toLowerCase());
      if (!entry) return NextResponse.json({ error: "No fee permission stored" }, { status: 404 });
      if (entry.expiry && entry.expiry < Math.floor(Date.now() / 1000)) {
        store.delete(from.toLowerCase());
        return NextResponse.json({ error: "Fee permission expired" }, { status: 410 });
      }
      const provider = makeProvider();
      const relayer = new ethers.NonceManager(new ethers.Wallet(key, provider));
      const usdc = new ethers.Contract(USDC, ["function decimals() view returns (uint8)"], provider);
      const dec: bigint = await usdc.decimals();
      const amount = ethers.parseUnits(FEE_USDC, dec);
      const transferData = new ethers.Interface([
        "function transfer(address to, uint256 amount) returns (bool)",
      ]).encodeFunctionData("transfer", [TREASURY, amount]);
      const executionCallData = ethers.solidityPacked(
        ["address", "uint256", "bytes"],
        [USDC, 0n, transferData]
      );
      const dm = new ethers.Contract(DELEGATION_MANAGER, [
        "function redeemDelegations(bytes[] permissionContexts, bytes32[] modes, bytes[] executionCallDatas) external",
      ], relayer);
      const mode = "0x" + "00".repeat(32);
      await dm.redeemDelegations.staticCall([entry.context], [mode], [executionCallData]);
      const tx = await dm.redeemDelegations([entry.context], [mode], [executionCallData], { gasLimit: 1000000 });
      return NextResponse.json({ ok: true, hash: tx.hash, feeUsdc: FEE_USDC });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e: any) {
    const msg = e?.reason || e?.shortMessage || e?.message || "Fee permission failed";
    return NextResponse.json({ error: String(msg).slice(0, 300) }, { status: 500 });
  }
}


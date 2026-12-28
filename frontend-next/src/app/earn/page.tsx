"use client";
import { useState } from "react";
import { ethers } from "ethers";
import { CONTRACTS } from "../../lib/contracts";
import { makeProvider } from "../../lib/rpc";
import { FONT, PAGE, CONTAINER, HERO_TITLE, HERO_DESC, BTN_PRIMARY, BTN_OUTLINE, CARD } from "../../lib/ui";

const BUNDLER = CONTRACTS.bundler;
const UNI_ADAPTER = CONTRACTS.uniAdapter;
const ZERO = "0x0000000000000000000000000000000000000000";
const Q128 = BigInt(2) ** BigInt(128);

const PM_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function tokenOfOwnerByIndex(address,uint256) view returns (uint256)",
  "function positions(uint256) view returns (uint96,address,address,address,uint24,int24,int24,uint128,uint256,uint256,uint128,uint128)",
  "function factory() view returns (address)",
  "function getApproved(uint256) view returns (address)",
  "function isApprovedForAll(address,address) view returns (bool)",
  "function approve(address,uint256)",
];
const ERC20_ABI = [
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
];
const POOL_ABI = [
  "function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)",
  "function feeGrowthGlobal0X128() view returns (uint256)",
  "function feeGrowthGlobal1X128() view returns (uint256)",
  "function ticks(int24) view returns (uint128,int128,uint256,uint256,int56,uint160,uint32,bool)",
];
const BUNDLER_ABI = [
  "function executeActions((uint8,address,address,address,address,uint256,uint256,uint256,bytes)[] actions, bool atomic, address referrer, uint256 estimatedGasFee) payable",
];

type LpFee = {
  tokenId: string; token0: string; token1: string; symbol0: string; symbol1: string;
  fee: number; fee0: string; fee1: string; hasFees: boolean;
};

function feeGrowthInside(currentTick: number, lower: number, upper: number, global: bigint, outsideLower: bigint, outsideUpper: bigint): bigint {
  const below = currentTick >= lower ? outsideLower : global - outsideLower;
  const above = currentTick < upper ? outsideUpper : global - outsideUpper;
  return global - below - above;
}

export default function EarnPage() {
  const [tab, setTab] = useState<"lp" | "lending" | "vaults">("lp");
  const [wallet, setWallet] = useState("");
  const [positions, setPositions] = useState<LpFee[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [claiming, setClaiming] = useState("");

  async function signer() {
    const provider = new ethers.BrowserProvider((window as any).__merkleProvider || (window as any).ethereum);
    return provider.getSigner();
  }

  async function connect() {
    if (!((window as any).__merkleProvider || (window as any).ethereum)) { setStatus("No wallet found. Install an EVM wallet first."); return; }
    setLoading(true);
    try {
      const s = await signer();
      const addr = await s.getAddress();
      setWallet(addr);
      await load(addr);
    } catch (e: any) { setStatus(e?.shortMessage || e?.message || "Connect failed"); }
    setLoading(false);
  }

  async function load(addr: string) {
    setLoading(true);
    setStatus("Scanning LP positions...");
    try {
      const rpc = makeProvider();
      const adapter = new ethers.Contract(UNI_ADAPTER, ["function positionManager() view returns (address)"], rpc);
      const pm = new ethers.Contract(await adapter.positionManager(), PM_ABI, rpc);
      const factory = new ethers.Contract(await pm.factory(), ["function getPool(address,address,uint24) view returns (address)"], rpc);
      const count = Number(await pm.balanceOf(addr));
      const candidates: { tid: any; pos: any }[] = [];
      for (let base = count; base > 0 && candidates.length < 20; base -= 50) {
        const idx = Array.from({ length: Math.min(50, base) }, (_, i) => base - 1 - i);
        const tids = await Promise.all(idx.map((i) => pm.tokenOfOwnerByIndex(addr, i).catch(() => null)));
        const poss = await Promise.all(tids.map((tid) => tid === null ? null : pm.positions(tid).catch(() => null)));
        for (let i = 0; i < tids.length; i++) {
          if (tids[i] === null || !poss[i]) continue;
          if (BigInt(poss[i][7].toString()) === BigInt(0)) continue;
          candidates.push({ tid: tids[i], pos: poss[i] });
          if (candidates.length >= 20) break;
        }
      }
      const symCache = new Map<string, string>();
      const decCache = new Map<string, number>();
      const metaOf = async (token: string) => {
        const key = token.toLowerCase();
        if (!symCache.has(key)) {
          const c = new ethers.Contract(token, ERC20_ABI, rpc);
          try { symCache.set(key, await c.symbol()); } catch { symCache.set(key, token.slice(0, 6)); }
          try { decCache.set(key, Number(await c.decimals())); } catch { decCache.set(key, 18); }
        }
        return { sym: symCache.get(key)!, dec: decCache.get(key)! };
      };
      const found: LpFee[] = [];
      for (const { tid, pos } of candidates) {
        const [m0, m1] = await Promise.all([metaOf(pos[2]), metaOf(pos[3])]);
        let fee0Raw = BigInt(pos[10].toString());
        let fee1Raw = BigInt(pos[11].toString());
        try {
          const poolAddr: string = await factory.getPool(pos[2], pos[3], pos[4]);
          if (poolAddr !== ZERO) {
            const pool = new ethers.Contract(poolAddr, POOL_ABI, rpc);
            const [slot0, g0, g1, tickLower, tickUpper] = await Promise.all([
              pool.slot0(), pool.feeGrowthGlobal0X128(), pool.feeGrowthGlobal1X128(),
              pool.ticks(pos[5]), pool.ticks(pos[6]),
            ]);
            const currentTick = Number(slot0[1]);
            const liquidity = BigInt(pos[7].toString());
            const inside0 = feeGrowthInside(currentTick, Number(pos[5]), Number(pos[6]), BigInt(g0.toString()), BigInt(tickLower[2].toString()), BigInt(tickUpper[2].toString()));
            const inside1 = feeGrowthInside(currentTick, Number(pos[5]), Number(pos[6]), BigInt(g1.toString()), BigInt(tickLower[3].toString()), BigInt(tickUpper[3].toString()));
            fee0Raw += (liquidity * (inside0 - BigInt(pos[8].toString()))) / Q128;
            fee1Raw += (liquidity * (inside1 - BigInt(pos[9].toString()))) / Q128;
          }
        } catch { }
        const fmt = (raw: bigint, dec: number) => Number(ethers.formatUnits(raw < BigInt(0) ? BigInt(0) : raw, dec)).toLocaleString("en-US", { maximumFractionDigits: 6 });
        found.push({
          tokenId: tid.toString(), token0: pos[2], token1: pos[3],
          symbol0: m0.sym, symbol1: m1.sym, fee: Number(pos[4]),
          fee0: fmt(fee0Raw, m0.dec), fee1: fmt(fee1Raw, m1.dec),
          hasFees: fee0Raw > BigInt(0) || fee1Raw > BigInt(0),
        });
      }
      found.sort((a, b) => Number(b.hasFees) - Number(a.hasFees));
      setPositions(found);
      setStatus(found.length ? "" : "No LP positions with liquidity found for this wallet.");
    } catch (e: any) {
      setStatus(e?.shortMessage || e?.message || "Scan failed");
    }
    setLoading(false);
  }

  async function claim(p: LpFee) {
    setClaiming(p.tokenId);
    setStatus("Claiming fees from position #" + p.tokenId + "...");
    try {
      const s = await signer();
      const rpc = makeProvider();
      const adapter = new ethers.Contract(UNI_ADAPTER, ["function positionManager() view returns (address)"], rpc);
      const pm = new ethers.Contract(await adapter.positionManager(), PM_ABI, s);
      const approved: string = await pm.getApproved(BigInt(p.tokenId));
      const approvedAll: boolean = await pm.isApprovedForAll(wallet, BUNDLER);
      if (approved.toLowerCase() !== BUNDLER.toLowerCase() && !approvedAll) {
        setStatus("Approving LP NFT #" + p.tokenId + " to bundler...");
        await (await pm.approve(BUNDLER, BigInt(p.tokenId))).wait();
      }
      const bundler = new ethers.Contract(BUNDLER, BUNDLER_ABI, s);
      const action = [17, UNI_ADAPTER, p.token0, p.token1, ZERO, BigInt(p.tokenId), BigInt(0), Math.floor(Date.now() / 1000) + 600, "0x"];
      const tx = await bundler.executeActions([action], true, ZERO, 0, { value: ethers.parseEther("0.0000055") });
      setStatus("Claim submitted: " + tx.hash);
      await tx.wait();
      setStatus("Fees claimed from position #" + p.tokenId + ".");
      await load(wallet);
    } catch (e: any) {
      setStatus(e?.shortMessage || e?.message || "Claim failed");
    }
    setClaiming("");
  }

  const tabBtn = (active: boolean): React.CSSProperties => ({ padding: "10px 22px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 14, fontWeight: 800, fontFamily: FONT, background: active ? "#2EA8FF" : "transparent", color: active ? "#fff" : "#9BA3AF" });

  return (
    <div style={PAGE}>
      <div style={CONTAINER}>
        <div style={{ padding: "36px 0 8px" }}>
          <h1 style={HERO_TITLE}>Earn From Your<br />Positions in <span style={{ color: "#2EA8FF" }}>One Place.</span></h1>
          <p style={HERO_DESC}>Claim LP fees, supply to lending markets, and deposit into vaults. Every action runs through the bundler, so claims can compound in a single transaction.</p>
        </div>
        <div style={{ maxWidth: 860, margin: "0 auto" }}>
          <div style={{ marginTop: 24, display: "inline-flex", gap: 4, padding: 4, borderRadius: 999, background: "#0D0E10", border: "1px solid #1E2023" }}>
            <button onClick={() => setTab("lp")} style={tabBtn(tab === "lp")}>LP Fees</button>
            <button onClick={() => setTab("lending")} style={tabBtn(tab === "lending")}>Lending</button>
            <button onClick={() => setTab("vaults")} style={tabBtn(tab === "vaults")}>Vaults</button>
          </div>

          {!wallet ? (
            <div><button onClick={connect} disabled={loading} style={{ ...BTN_PRIMARY, marginTop: 24 }}>{loading ? "Connecting..." : "Connect Wallet"}</button></div>
          ) : (
            <div style={{ marginTop: 24, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 13, fontWeight: 700, padding: "10px 16px", borderRadius: 999, background: "rgba(46,168,255,0.12)", color: "#2EA8FF" }}>{wallet.slice(0, 6)}...{wallet.slice(-4)}</span>
              <button onClick={() => load(wallet)} disabled={loading} style={BTN_OUTLINE}>{loading ? "Scanning..." : "Refresh"}</button>
            </div>
          )}

          {status && <div style={{ marginTop: 20, fontSize: 14, padding: "14px 18px", borderRadius: 16, background: "#0D0E10", border: "1px solid #1E2023", lineHeight: 1.6, wordBreak: "break-all" }}>{status}</div>}

          {tab === "lp" && wallet && (
            <div style={{ marginTop: 20, display: "grid", gap: 12 }}>
              {positions.map((p) => (
                <div key={p.tokenId} style={{ ...CARD, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800 }}>{p.symbol0}/{p.symbol1} <span style={{ color: "#9BA3AF", fontWeight: 700 }}>#{p.tokenId} - fee {p.fee / 10000}%</span></div>
                    <div style={{ marginTop: 6, fontSize: 13.5, color: "#9BA3AF" }}>Claimable: <span style={{ color: "#F5F7FA", fontWeight: 700 }}>{p.fee0} {p.symbol0} + {p.fee1} {p.symbol1}</span></div>
                  </div>
                  <button onClick={() => claim(p)} disabled={!p.hasFees || claiming === p.tokenId} style={{ ...BTN_PRIMARY, padding: "12px 26px", fontSize: 14, opacity: !p.hasFees ? 0.4 : 1 }}>
                    {claiming === p.tokenId ? "Claiming..." : "Claim Fees"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === "lending" && (
            <div style={{ ...CARD, marginTop: 20, color: "#9BA3AF", fontSize: 14, lineHeight: 1.65 }}>
              Morpho supply and borrow positions will appear here. Supply, collateral, borrow, and repay already run as bundler actions.
            </div>
          )}
          {tab === "vaults" && (
            <div style={{ ...CARD, marginTop: 20, color: "#9BA3AF", fontSize: 14, lineHeight: 1.65 }}>
              ERC-4626 vault positions will appear here. Deposit and withdraw already run as bundler actions.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import { CONTRACTS } from "../../lib/contracts";
import { USDC_ADDRESS, WETH_ADDRESS, selectedChainId } from "../../lib/chain";
import { EXPLORER, BLOCKSCOUT } from "../../lib/chain";
import { ethers } from "ethers";
import { makeProvider } from "../../lib/rpc";
import { getActiveLocalWalletAddress, isLocalWalletUnlocked } from "../../lib/merkleWallet";
import { FONT, PAGE, CONTAINER, HERO_TITLE, HERO_DESC, INPUT as UI_INPUT, LABEL as UI_LABEL, BTN_PRIMARY, BTN_OUTLINE } from "../../lib/ui";

const FACTORY = CONTRACTS.tokenFactory;
const COIN_REGISTRY = CONTRACTS.coinRegistry;
const COIN_REGISTRY_ABI = ["function getImportedTokens() view returns (address[])", "function importFee() view returns (uint256)", "function importCoin(address token) payable", "function isImported(address token) view returns (bool)"];
const WETH = WETH_ADDRESS;
const USDC = USDC_ADDRESS;
const METADATA_REGISTRY = CONTRACTS.metadataRegistry;
const REGISTRY_ABI = ["function setMetadata(address token, string description, string website, string twitter, string telegram)", "function getMetadata(address token) view returns (string, string, string, string)"];
const UNI_ADAPTER = CONTRACTS.uniAdapter;
const DEAD = "0x000000000000000000000000000000000000dEaD";

const FACTORY_ABI = [
  "function getAllTokens() view returns (address[])",
  "function creationFee() view returns (uint256)",
  "function createToken(string name, string symbol, uint256 initialSupply, uint8 decimals_, bool mintable, string logoURI) payable returns (address)",
  "event TokenCreated(address indexed creator, address indexed token, string name, string symbol, uint256 supply)",
];
const TOKEN_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function owner() view returns (address)",
  "function mintable() view returns (bool)",
  "function logoURI() view returns (string)",
  "function mint(address to, uint256 amount)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function setLogo(string newLogoURI)",
  "function setMetadata(string description_, string website_, string twitter_, string telegram_)",
  "function getMetadata() view returns (string, string, string, string, string)",
  "function burn(uint256 amount)",
  "function transferOwnership(address newOwner)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
];
const LP_LOCKER = CONTRACTS.lpLocker;
const LOCKER_ABI = ["function lock(address positionManager, uint256 tokenId, uint256 unlockTime)", "function unlock(uint256 tokenId)", "function extend(uint256 tokenId, uint256 unlockTime)", "function collectFees(uint256 tokenId) returns (uint256,uint256)", "function locks(uint256) view returns (address,address,uint256)"];
const PM_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function tokenOfOwnerByIndex(address,uint256) view returns (uint256)",
  "function positions(uint256) view returns (uint96,address,address,address,uint24,int24,int24,uint128,uint256,uint256,uint128,uint128)",
  "function decreaseLiquidity((uint256 tokenId,uint128 liquidity,uint256 amount0Min,uint256 amount1Min,uint256 deadline) params) returns (uint256,uint256)",
  "function collect((uint256 tokenId,address recipient,uint128 amount0Max,uint128 amount1Max) params) returns (uint256,uint256)",
  "function multicall(bytes[] data) returns (bytes[])",
  "function approve(address,uint256)",
  "function safeTransferFrom(address,address,uint256)",
];
type LpPos = { tokenId: string; pair: string; fee: number; liquidity: string; amount0: string; amount1: string; sym0: string; sym1: string; fees0: string; fees1: string; lockedUntil?: number };
const INPUT = UI_INPUT;
const LABEL = UI_LABEL;
const BTN = BTN_PRIMARY;
const BTN2 = BTN_OUTLINE;

type Coin = { address: string; name: string; symbol: string; decimals: number; supply: string; balance: string; mintable: boolean; logoURI: string; owned: boolean; description: string; website: string; twitter: string; telegram: string; hasMeta: boolean };

export default function CoinManagerPage() {
  const [tab, setTab] = useState<"mine" | "create" | "import">("mine");
  const [wallet, setWallet] = useState(""); const loadGuard = useRef<{ addr: string; at: number }>({ addr: "", at: 0 });
  const [coins, setCoins] = useState<Coin[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmBox, setConfirmBox] = useState<{ title: string; body: string; label: string; onOk: () => void } | null>(null);
  const [openSec, setOpenSec] = useState<Record<string, boolean>>({});
  const [metaEdit, setMetaEdit] = useState<Record<string, boolean>>({});
  const [metaForm, setMetaForm] = useState<Record<string, { description: string; website: string; twitter: string; telegram: string }>>({});
  const [transferTo, setTransferTo] = useState<Record<string, string>>({});
  const [burnAmt, setBurnAmt] = useState<Record<string, string>>({});
  const [mintAmt, setMintAmt] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [importAddr, setImportAddr] = useState("");
  const [candidates, setCandidates] = useState<{ address: string; name: string; symbol: string }[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState("");
  const scanGuard = useRef("");
  const [expanded, setExpanded] = useState("");
  const [copiedAddr, setCopiedAddr] = useState("");
  const [pools, setPools] = useState<Record<string, { pair: string; fee: number; pool: string; price: number; liquidity: string }[]>>({});
  const [extendOpen, setExtendOpen] = useState<Record<string, boolean>>({});
  const [lockUnit, setLockUnit] = useState<Record<string, string>>({});
  const [lockDays, setLockDays] = useState<Record<string, string>>({});
  const [lpPos, setLpPos] = useState<Record<string, LpPos[]>>({});
  const [topHolders, setTopHolders] = useState<Record<string, { addr: string; amt: string; pct: number }[]>>({});
  const [holders, setHolders] = useState<Record<string, number>>({});
  const [form, setForm] = useState({ name: "", symbol: "", supply: "", decimals: "18", mintable: false, logoURI: "" });

  useEffect(() => {
    if (!expanded || pools[expanded]) return;
    const coin = coins.find((c) => c.address === expanded);
    if (!coin) return;
    (async () => {
      try {
        const rpc = makeProvider();
        const adapter = new ethers.Contract(UNI_ADAPTER, ["function positionManager() view returns (address)"], rpc);
        const pm = new ethers.Contract(await adapter.positionManager(), ["function factory() view returns (address)"], rpc);
        const factory = new ethers.Contract(await pm.factory(), ["function getPool(address,address,uint24) view returns (address)"], rpc);
        const found: { pair: string; fee: number; pool: string; price: number; liquidity: string }[] = [];
        for (const [pair, pairAddr, pairDec] of [["ETH", WETH, 18], ["USDC", USDC, 6]] as [string, string, number][]) {
          for (const fee of [100, 500, 3000, 10000]) {
            try {
              const pool: string = await factory.getPool(coin.address, pairAddr, fee);
              if (!pool || pool === "0x0000000000000000000000000000000000000000") continue;
              const poolC = new ethers.Contract(pool, ["function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)", "function liquidity() view returns (uint128)"], rpc);
              const slot0 = await poolC.slot0();
              const sqrtP = Number(BigInt(slot0[0].toString())) / Math.pow(2, 96);
              if (!(sqrtP > 0)) continue;
              const coinIsToken0 = coin.address.toLowerCase() < pairAddr.toLowerCase();
              const raw = sqrtP * sqrtP;
              const realPairDec = Number(await new ethers.Contract(pairAddr, ["function decimals() view returns (uint8)"], rpc).decimals()); const price = (coinIsToken0 ? raw : 1 / raw) * Math.pow(10, coin.decimals - realPairDec);
              found.push({ pair, fee, pool, price, liquidity: (await poolC.liquidity()).toString() });
            } catch { continue; }
          }
        }
        setPools((st) => ({ ...st, [expanded]: found }));
      } catch { setPools((st) => ({ ...st, [expanded]: [] })); }
      try {
        loadLpPositions(coin); loadTopHolders(coin);
        const res = await fetch(BLOCKSCOUT + "/api/v2/tokens/" + coin.address);
        const data = await res.json();
        if (data.holders_count !== undefined) setHolders((st) => ({ ...st, [expanded]: Number(data.holders_count) }));
      } catch { }
    })();
  }, [expanded, coins]);
  async function signer() {
    const provider = new ethers.BrowserProvider((window as any).__merkleProvider || (window as any).ethereum);
    return provider.getSigner();
  }

  async function connect() {
    if (!((window as any).__merkleProvider || (window as any).ethereum)) { setStatus("No wallet found. Install an EVM wallet first."); return ""; }
    setLoading(true);
    try {
      const s = await signer();
      const addr = await s.getAddress();
      setWallet(addr);
      await load(addr);
      setLoading(false);
      return addr;
    } catch (e: any) { setStatus(e?.shortMessage || e?.message || "Connect failed"); }
    setLoading(false);
    return "";
  }

  async function load(addr: string) {
    if (loadGuard.current.addr === addr.toLowerCase() && Date.now() - loadGuard.current.at < 3000) return;
    loadGuard.current = { addr: addr.toLowerCase(), at: Date.now() };
    setStatus("Scanning your tokens...");
    const rpc = makeProvider();
    const registry = new ethers.Contract(COIN_REGISTRY, COIN_REGISTRY_ABI, rpc);
    const created = new Set<string>();
    try {
      const topic0 = new ethers.Interface(FACTORY_ABI).getEvent("TokenCreated")!.topicHash;
      const creatorTopic = "0x" + "0".repeat(24) + addr.slice(2).toLowerCase();
      let url = BLOCKSCOUT + "/api/v2/addresses/" + FACTORY + "/logs";
      for (let page = 0; page < 10 && url; page++) {
        const res = await fetch(url);
        const data = await res.json();
        (data.items || []).forEach((it: any) => {
          const topics = it.topics || [];
          if (topics[0] === topic0 && topics[1] === creatorTopic && topics[2]) created.add(("0x" + topics[2].slice(26)).toLowerCase());
        });
        url = data.next_page_params ? BLOCKSCOUT + "/api/v2/addresses/" + FACTORY + "/logs?" + new URLSearchParams(data.next_page_params).toString() : "";
      }
    } catch {}
    const imported: string[] = await registry.getImportedTokens().catch(() => []);
    const all: string[] = [...new Set([...created, ...imported.map((a: string) => a.toLowerCase())])];
    const iface = new ethers.Interface(TOKEN_ABI);
    const mc = new ethers.Contract("0xcA11bde05977b3631167028862bE2a173976CA11", ["function aggregate3(tuple(address target, bool allowFailure, bytes callData)[] calls) view returns (tuple(bool success, bytes returnData)[])"], rpc);
    const fields = ["name", "symbol", "decimals", "balanceOf", "totalSupply", "owner"];
    const calls = all.flatMap((t) => fields.map((fn) => ({ target: t, allowFailure: true, callData: iface.encodeFunctionData(fn, fn === "balanceOf" ? [addr] : []) })));
    const out: string[] = [];
    for (let i = 0; i < calls.length; i += 120) {
      const part = await mc.aggregate3(calls.slice(i, i + 120));
      part.forEach((r: any) => out.push(r[0] ? r[1] : "0x"));
    }
    const coins: Coin[] = [];
    all.forEach((t, i) => {
      const v = fields.map((fn, j) => { try { return iface.decodeFunctionResult(fn, out[i * fields.length + j])[0]; } catch { return null; } });
      const [name, symbol, decimals, balance, supply, owner] = v;
      if (!symbol || decimals === null) return;
      const owned = !!owner && String(owner).toLowerCase() === addr.toLowerCase();
      if (!owned && !created.has(t)) return;
      coins.push({ address: t, name: name || symbol, symbol, decimals: Number(decimals), supply: ethers.formatUnits(supply ?? 0n, decimals), balance: ethers.formatUnits(balance ?? 0n, decimals), mintable: false, logoURI: "", owned, description: "", website: "", twitter: "", telegram: "", hasMeta: false });
    });
    await Promise.all(coins.filter((c) => c.owned).map(async (c) => {
      const t = new ethers.Contract(c.address, TOKEN_ABI, rpc);
      c.mintable = await t.mintable().catch(() => false);
      c.logoURI = await t.logoURI().catch(() => "");
      try {
        const reg = new ethers.Contract(METADATA_REGISTRY, REGISTRY_ABI, rpc);
        const r = await reg.getMetadata(c.address);
        c.hasMeta = true;
        if (r[0] || r[1] || r[2] || r[3]) { c.description = r[0]; c.website = r[1]; c.twitter = r[2]; c.telegram = r[3]; }
        else { const m = await t.getMetadata(); c.description = m[1]; c.website = m[2]; c.twitter = m[3]; c.telegram = m[4]; }
      } catch {}
    }));
    setCoins(coins.reverse());
    if (!coins.length) setTab("create");
    setStatus(coins.length ? "" : "No tokens found for this wallet yet. Create your first one in the Create Token tab.");
  }

  useEffect(() => {
    const eth = (window as any).__merkleProvider || ((localStorage.getItem("merklefi_wallet_uuid") || localStorage.getItem("merklefi_wallet_rdns")) ? null : (window as any).ethereum);
    if (localStorage.getItem("merklefi_disconnected") !== "1") {
      if ((localStorage.getItem("merklefi_account_mode") || "EOA") === "LOCAL") {
        const local = isLocalWalletUnlocked() ? getActiveLocalWalletAddress() : "";
        if (local) { setWallet(ethers.getAddress(local)); load(local); }
      } else if (eth) {
        eth.request({ method: "eth_accounts" }).then((a: string[]) => {
          if (a[0]) { setWallet(ethers.getAddress(a[0])); load(a[0]); }
        }).catch(() => {});
      }
    }
    const onChanged = (a: string[]) => { if (a[0]) { setWallet(ethers.getAddress(a[0])); setExpanded(""); load(a[0]); } };
    eth?.on?.("accountsChanged", onChanged);
    const onWallet = (e: Event) => { const a = (e as CustomEvent).detail; if (a) { setWallet(ethers.getAddress(a)); load(a); } };
    window.addEventListener("merklefi:wallet", onWallet);
    return () => { eth?.removeListener?.("accountsChanged", onChanged); window.removeEventListener("merklefi:wallet", onWallet); };
  }, []);
  async function act(label: string, fn: (c: ethers.Contract) => Promise<any>, coin: Coin) {
    setLoading(true);
    setStatus(label + " " + coin.symbol + "...");
    try {
      const c = new ethers.Contract(coin.address, TOKEN_ABI, await signer());
      const tx = await fn(c);
      await tx.wait();
      setStatus(label + " done for " + coin.symbol + ".");
      await load(wallet);
    } catch (e: any) { const msg = e?.shortMessage || e?.reason || e?.message || label + " failed"; setStatus(msg.includes("no data present") ? label + " is not supported by this token contract." : msg); }
    setLoading(false);
  }

  async function pmContract(runner: any) {
    const adapter = new ethers.Contract(UNI_ADAPTER, ["function positionManager() view returns (address)"], makeProvider());
    return new ethers.Contract(await adapter.positionManager(), PM_ABI, runner);
  }
  async function loadLpPositions(coin: Coin) {
    if (!wallet) return;
    try {
      const rpc = makeProvider();
      const pm = await pmContract(rpc);
      const count = Number(await pm.balanceOf(wallet));
      const found: LpPos[] = [];
      for (let base = count; base > 0 && found.length < 10; base -= 50) {
        const idx = Array.from({ length: Math.min(50, base) }, (_, i) => base - 1 - i);
        const tids = await Promise.all(idx.map((i) => pm.tokenOfOwnerByIndex(wallet, i).catch(() => null)));
        const poss = await Promise.all(tids.map((tid) => tid === null ? null : pm.positions(tid).catch(() => null)));
        for (let i = 0; i < tids.length; i++) {
          const pos = poss[i]; if (!pos) continue;
          const t0 = pos[2].toLowerCase(), t1 = pos[3].toLowerCase(), me = coin.address.toLowerCase();
          if (t0 !== me && t1 !== me) continue;
          if (BigInt(pos[7].toString()) === BigInt(0) && BigInt(pos[10].toString()) === BigInt(0) && BigInt(pos[11].toString()) === BigInt(0)) continue;
          const meta = async (a: string) => { const c = new ethers.Contract(a, TOKEN_ABI, rpc); return { sym: await c.symbol().catch(() => a.slice(0, 6)), dec: Number(await c.decimals().catch(() => 18)) }; };
          const [m0, m1] = await Promise.all([meta(pos[2]), meta(pos[3])]);
          let a0 = BigInt(pos[10].toString()), a1 = BigInt(pos[11].toString());
          let f0 = a0, f1 = a1;
          try { const max = BigInt("340282366920938463463374607431768211455"); const cs = await pm.collect.staticCall({ tokenId: tids[i], recipient: wallet, amount0Max: max, amount1Max: max }, { from: wallet }); f0 = BigInt(cs[0].toString()); f1 = BigInt(cs[1].toString()); a0 = f0; a1 = f1; } catch { }
          if (BigInt(pos[7].toString()) > BigInt(0)) {
            try { const sim = await pm.decreaseLiquidity.staticCall({ tokenId: tids[i], liquidity: pos[7], amount0Min: 0, amount1Min: 0, deadline: Math.floor(Date.now() / 1000) + 600 }, { from: wallet }); a0 += BigInt(sim[0].toString()); a1 += BigInt(sim[1].toString()); } catch { }
          }
          const fmt = (v: bigint, d: number) => Number(ethers.formatUnits(v, d)).toLocaleString("en-US", { maximumFractionDigits: 6 });
          found.push({ tokenId: tids[i].toString(), pair: m0.sym + " / " + m1.sym, fee: Number(pos[4]), liquidity: pos[7].toString(), amount0: fmt(a0, m0.dec), amount1: fmt(a1, m1.dec), sym0: m0.sym, sym1: m1.sym, fees0: fmt(f0, m0.dec), fees1: fmt(f1, m1.dec) });
        }
      }
      try {
        const locker = new ethers.Contract(LP_LOCKER, LOCKER_ABI, rpc);
        const lcount = Number(await pm.balanceOf(LP_LOCKER));
        for (let i = 0; i < lcount && found.length < 10; i++) {
          const tid = await pm.tokenOfOwnerByIndex(LP_LOCKER, i).catch(() => null);
          if (tid === null) continue;
          const lk = await locker.locks(tid).catch(() => null);
          if (!lk || String(lk[0]).toLowerCase() !== wallet.toLowerCase()) continue;
          const pos = await pm.positions(tid).catch(() => null);
          if (!pos) continue;
          const t0 = pos[2].toLowerCase(), t1 = pos[3].toLowerCase(), me = coin.address.toLowerCase();
          if (t0 !== me && t1 !== me) continue;
          const meta = async (a: string) => { const c = new ethers.Contract(a, TOKEN_ABI, rpc); return { sym: await c.symbol().catch(() => a.slice(0, 6)), dec: Number(await c.decimals().catch(() => 18)) }; };
          const [m0, m1] = await Promise.all([meta(pos[2]), meta(pos[3])]);
          let f0 = BigInt(pos[10].toString()), f1 = BigInt(pos[11].toString());
          try { const max = BigInt("340282366920938463463374607431768211455"); const cs = await pm.collect.staticCall({ tokenId: tid, recipient: wallet, amount0Max: max, amount1Max: max }, { from: LP_LOCKER }); f0 = BigInt(cs[0].toString()); f1 = BigInt(cs[1].toString()); } catch {}
          const fmt = (v: bigint, d: number) => Number(ethers.formatUnits(v, d)).toLocaleString("en-US", { maximumFractionDigits: 6 });
          let a0 = f0, a1 = f1;
          if (BigInt(pos[7].toString()) > BigInt(0)) {
            try { const sim = await pm.decreaseLiquidity.staticCall({ tokenId: tid, liquidity: pos[7], amount0Min: 0, amount1Min: 0, deadline: Math.floor(Date.now() / 1000) + 600 }, { from: LP_LOCKER }); a0 += BigInt(sim[0].toString()); a1 += BigInt(sim[1].toString()); } catch {}
          }
          found.push({ tokenId: tid.toString(), pair: m0.sym + " / " + m1.sym, fee: Number(pos[4]), liquidity: pos[7].toString(), amount0: fmt(a0, m0.dec), amount1: fmt(a1, m1.dec), sym0: m0.sym, sym1: m1.sym, fees0: fmt(f0, m0.dec), fees1: fmt(f1, m1.dec), lockedUntil: Number(lk[2]) });
        }
      } catch {}
      setLpPos((st) => ({ ...st, [coin.address]: found }));
    } catch { setLpPos((st) => ({ ...st, [coin.address]: [] })); }
  }
  async function lpAct(label: string, coin: Coin, pos: LpPos, remove: boolean) {
    setLoading(true); setStatus(label + " position #" + pos.tokenId + "...");
    try {
      const pm = await pmContract(await signer());
      if (pos.lockedUntil && !remove) {
        const locker = new ethers.Contract(LP_LOCKER, LOCKER_ABI, await signer());
        const tx0 = await locker.collectFees(pos.tokenId);
        await tx0.wait();
        setStatus(label + " done for position #" + pos.tokenId + ".");
        setLpPos((st) => { const n = { ...st }; delete n[coin.address]; return n; });
        loadLpPositions(coin);
        setLoading(false);
        return;
      }
      const max = BigInt("340282366920938463463374607431768211455");
      const collectData = pm.interface.encodeFunctionData("collect", [{ tokenId: pos.tokenId, recipient: wallet, amount0Max: max, amount1Max: max }]);
      let tx;
      if (remove) {
        const decData = pm.interface.encodeFunctionData("decreaseLiquidity", [{ tokenId: pos.tokenId, liquidity: pos.liquidity, amount0Min: 0, amount1Min: 0, deadline: Math.floor(Date.now() / 1000) + 600 }]);
        tx = await pm.multicall([decData, collectData]);
      } else {
        tx = await pm.collect({ tokenId: pos.tokenId, recipient: wallet, amount0Max: max, amount1Max: max });
      }
      await tx.wait();
      setStatus(label + " done for position #" + pos.tokenId + ".");
      setLpPos((st) => { const n = { ...st }; delete n[coin.address]; return n; });
      loadLpPositions(coin);
    } catch (e: any) { setStatus(e?.shortMessage || e?.reason || e?.message || label + " failed"); }
    setLoading(false);
  }
  async function lockLp(coin: Coin, pos: LpPos) {
    const unit = lockUnit[pos.tokenId] || "days";
    const days = Number(lockDays[pos.tokenId] || "0") * (unit === "years" ? 365 : unit === "months" ? 30 : 1);
    if (!(days > 0)) { setStatus("Enter lock duration first."); return; }
    setLoading(true); setStatus("Locking position #" + pos.tokenId + " for " + days + " days...");
    try {
      const pm = await pmContract(await signer());
      const unlockTime = Math.floor(Date.now() / 1000) + Math.floor(days * 86400);
      const ap = await pm.approve(LP_LOCKER, pos.tokenId);
      await ap.wait();
      const locker = new ethers.Contract(LP_LOCKER, LOCKER_ABI, await signer());
      const tx = await locker.lock(await pm.getAddress(), pos.tokenId, unlockTime);
      await tx.wait();
      setStatus("Position #" + pos.tokenId + " locked until " + new Date(unlockTime * 1000).toLocaleDateString() + ".");
      setLpPos((st) => { const n = { ...st }; delete n[coin.address]; return n; });
      loadLpPositions(coin);
    } catch (e: any) { setStatus(e?.shortMessage || e?.reason || e?.message || "Lock failed"); }
    setLoading(false);
  }
  async function extendLp(coin: Coin, pos: LpPos) {
    const unit = lockUnit[pos.tokenId] || "days";
    const days = Number(lockDays[pos.tokenId] || "0") * (unit === "years" ? 365 : unit === "months" ? 30 : 1);
    if (!(days > 0)) { setStatus("Enter extend duration first."); return; }
    const newUnlock = (pos.lockedUntil || Math.floor(Date.now() / 1000)) + Math.floor(days * 86400);
    setLoading(true); setStatus("Extending lock #" + pos.tokenId + " until " + new Date(newUnlock * 1000).toLocaleDateString() + "...");
    try {
      const locker = new ethers.Contract(LP_LOCKER, LOCKER_ABI, await signer());
      const tx = await locker.extend(pos.tokenId, newUnlock);
      await tx.wait();
      setStatus("Lock #" + pos.tokenId + " extended until " + new Date(newUnlock * 1000).toLocaleDateString() + ".");
      setLpPos((st) => { const n = { ...st }; delete n[coin.address]; return n; }); loadLpPositions(coin);
    } catch (e: any) { setStatus(e?.shortMessage || e?.reason || e?.message || "Extend failed"); }
    setLoading(false);
  }
  async function unlockLp(coin: Coin, pos: LpPos) {
    setLoading(true); setStatus("Unlocking position #" + pos.tokenId + "...");
    try {
      const locker = new ethers.Contract(LP_LOCKER, LOCKER_ABI, await signer());
      const tx = await locker.unlock(pos.tokenId);
      await tx.wait();
      setStatus("Position #" + pos.tokenId + " unlocked.");
      setLpPos((st) => { const n = { ...st }; delete n[coin.address]; return n; });
      loadLpPositions(coin);
    } catch (e: any) { setStatus(e?.shortMessage || e?.reason || e?.message || "Unlock failed"); }
    setLoading(false);
  }
  async function burnLp(coin: Coin, pos: LpPos) {
    setLoading(true); setStatus("Burning position #" + pos.tokenId + "...");
    try {
      const pm = await pmContract(await signer());
      const tx = await pm.safeTransferFrom(wallet, DEAD, pos.tokenId);
      await tx.wait();
      setStatus("Position #" + pos.tokenId + " burned. Liquidity is locked forever.");
      setLpPos((st) => { const n = { ...st }; delete n[coin.address]; return n; });
      loadLpPositions(coin);
    } catch (e: any) { setStatus(e?.shortMessage || e?.reason || e?.message || "Burn LP failed"); }
    setLoading(false);
  }
  async function loadTopHolders(coin: Coin) {
    try {
      const res = await fetch(BLOCKSCOUT + "/api/v2/tokens/" + coin.address + "/holders");
      if (!res.ok) throw new Error("api");
      const data = await res.json();
      const supply = ethers.parseUnits(coin.supply || "0", coin.decimals);
      const list = (data.items || []).slice(0, 10).map((item: any) => {
        const v = BigInt(item.value);
        return { addr: String(item.address.hash), amt: Number(ethers.formatUnits(v, coin.decimals)).toLocaleString("en-US", { maximumFractionDigits: 2 }), pct: supply > BigInt(0) ? Number((v * BigInt(10000)) / supply) / 100 : 0 };
      });
      setTopHolders((st) => ({ ...st, [coin.address]: list }));
    } catch { setTopHolders((st) => ({ ...st, [coin.address]: [] })); }
  }
  async function uploadLogo(coin: Coin, file: File) {
    setStatus("Uploading logo...");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload-logo", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) { setStatus(data.error || "Logo upload failed"); return; }
    await act("Set logo", (c) => c.setLogo(data.url), coin);
  }

  async function uploadCreateLogo(file: File) {
    setStatus("Uploading logo...");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload-logo", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) { setStatus(data.error || "Logo upload failed"); return; }
    setForm({ ...form, logoURI: data.url });
    setStatus("Logo uploaded.");
  }

  function normUrl(v: string) { const t = v.trim().replace(/^https?:\/\//i, ""); return t ? "https://" + t : ""; }
  function normSocial(v: string, domain: string) {
    const t = v.trim().replace(/^@/, "").replace(/^https?:\/\//i, "").replace(new RegExp("^" + domain.replace(".", "\\.") + "/", "i"), "");
    return t ? "https://" + domain + "/" + t : "";
  }
  function stripPrefix(v: string, domain: string) {
    return (v || "").replace(/^https?:\/\//i, "").replace(new RegExp("^" + domain.replace(".", "\\.") + "/", "i"), "").replace(/^@/, "");
  }
  async function saveMetadata(coin: Coin, mf: { description: string; website: string; twitter: string; telegram: string }) {
    setLoading(true);
    setStatus("Save metadata " + coin.symbol + "...");
    try {
      const reg = new ethers.Contract(METADATA_REGISTRY, REGISTRY_ABI, await signer());
      const tx = await reg.setMetadata(coin.address, mf.description.trim(), normUrl(mf.website), normSocial(mf.twitter, "x.com"), normSocial(mf.telegram, "t.me"));
      await tx.wait();
      setStatus("Save metadata done for " + coin.symbol + ".");
      setMetaEdit((st) => ({ ...st, [coin.address]: false }));
      setMetaForm((st) => { const n = { ...st }; delete n[coin.address]; return n; });
      loadGuard.current = { addr: "", at: 0 };
      await load(wallet);
    } catch (e: any) { setStatus(e?.shortMessage || e?.reason || e?.message || "Save metadata failed"); }
    setLoading(false);
  }
  async function snapshotHolders(coin: Coin) {
    setLoading(true);
    setStatus("Fetching holders of " + coin.symbol + "...");
    try {
      const base = BLOCKSCOUT + "/api/v2/tokens/" + coin.address + "/holders";
      const holders: [string, bigint][] = [];
      let url: string | null = base;
      while (url) {
        const res = await fetch(url);
        if (!res.ok) throw new Error("Explorer API error " + res.status);
        const data = await res.json();
        for (const item of data.items || []) holders.push([String(item.address.hash).toLowerCase(), BigInt(item.value)]);
        if (data.next_page_params) {
          const q = new URLSearchParams();
          for (const [k, v] of Object.entries(data.next_page_params)) if (v !== null && v !== undefined) q.set(k, String(v));
          url = base + "?" + q.toString();
        } else url = null;
      }
      holders.sort((a, b) => (b[1] > a[1] ? 1 : -1));
      const supply = holders.reduce((s, [, v]) => s + v, 0n);
      const block = await makeProvider().getBlockNumber().catch(() => 0);
      const lines = [
        coin.name + " (" + coin.symbol + ")",
        "Token: " + coin.address,
        "Snapshot block: " + block,
        "Date: " + new Date().toISOString(),
        "Total holders: " + holders.length,
        "Total supply: " + ethers.formatUnits(supply, coin.decimals),
        "",
        ...holders.map(([addr, v]) => addr + "  " + ethers.formatUnits(v, coin.decimals) + "  " + (supply > 0n ? (Number((v * 10000n) / supply) / 100).toFixed(2) : "0.00") + "%"),
      ];
      const blob = new Blob([lines.join("\n")], { type: "text/plain" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = coin.symbol + "-holders-" + block + ".txt";
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus("Snapshot done: " + holders.length + " holders at block " + block + ".");
    } catch (e: any) { setStatus(e?.message || "Snapshot failed"); }
    setLoading(false);
  }


  async function scanExternalCoins() {
    if (!wallet || scanning) return;
    setScanning(true);
    setCandidates([]);
    setScanMsg("Looking up coins minted to your wallet...");
    try {
      const rpc = makeProvider();
      const factory = new ethers.Contract(FACTORY, FACTORY_ABI, rpc);
      const registry = new ethers.Contract(COIN_REGISTRY, COIN_REGISTRY_ABI, rpc);
      const known = new Set([...(await factory.getAllTokens()), ...(await registry.getImportedTokens().catch(() => []))].map((a: string) => a.toLowerCase()));
      const rawChain = Number(localStorage.getItem("merklefi-chain")) || selectedChainId();
      const res = await fetch("/api/external-coins?address=" + wallet + "&chainId=" + rawChain);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Explorer lookup failed");
      const found: { address: string; name: string; symbol: string }[] = json.tokens || [];
      const list: { address: string; name: string; symbol: string }[] = [];
      for (const c of found) {
        if (known.has(c.address)) continue;
        const t = new ethers.Contract(c.address, TOKEN_ABI, rpc);
        const owner: string = await t.owner().catch(() => "");
        if (!owner || owner.toLowerCase() !== wallet.toLowerCase()) continue;
        if (!c.symbol) continue;
        list.push(c);
      }
      setCandidates(list);
      setScanMsg(list.length ? "" : "No external coins found for this wallet. Paste the contract address below to import manually.");
    } catch (e: any) {
      setScanMsg("Scan failed: " + (e?.shortMessage || e?.message || "unknown error") + ". Paste the contract address below to import manually.");
    } finally { setScanning(false); }
  }

  useEffect(() => {
    if (tab === "import" && wallet && scanGuard.current !== wallet.toLowerCase() + ":" + (localStorage.getItem("merklefi-chain") || "")) {
      scanGuard.current = wallet.toLowerCase() + ":" + (localStorage.getItem("merklefi-chain") || "");
      scanExternalCoins();
    }
  }, [tab, wallet]);

  async function importCoin(addrOverride?: string) {
    const tokenAddr = (addrOverride || importAddr).trim();
    if (!ethers.isAddress(tokenAddr)) { setStatus("Paste a valid token contract address first."); return; }
    setLoading(true);
    try {
      const rpc = makeProvider();
      const token = new ethers.Contract(tokenAddr, TOKEN_ABI, rpc);
      const tokenOwner: string = await token.owner().catch(() => "");
      if (!tokenOwner) { setStatus("This token has no owner() function, so ownership cannot be verified. It cannot be imported."); return; }
      if (tokenOwner.toLowerCase() !== wallet.toLowerCase()) { setStatus("This token is owned by " + tokenOwner.slice(0, 6) + "..." + tokenOwner.slice(-4) + ", not by your connected wallet. Only the token owner can import it."); return; }
      const registryRead = new ethers.Contract(COIN_REGISTRY, COIN_REGISTRY_ABI, rpc);
      if (await registryRead.isImported(tokenAddr)) { setStatus("This coin is already imported. Find it in My Tokens."); setTab("mine"); return; }
      const fee: bigint = await registryRead.importFee();
      const registry = new ethers.Contract(COIN_REGISTRY, COIN_REGISTRY_ABI, await signer());
      setStatus("Importing coin, confirm in your wallet...");
      const tx = await registry.importCoin(tokenAddr, { value: fee });
      await tx.wait();
      setImportAddr("");
      setTab("mine");
      loadGuard.current = { addr: "", at: 0 };
      await load(wallet);
      setStatus("Coin imported. It now appears in My Tokens and can be managed here.");
    } catch (e: any) {
      setStatus("Import failed: " + (e?.shortMessage || e?.reason || e?.message || "unknown error"));
    } finally { setLoading(false); }
  }

  async function createToken() {
    if (!form.name.trim() || !form.symbol.trim()) { setStatus("Create Token needs name and symbol."); return; }
    if (!(Number(form.supply) > 0)) { setStatus("Create Token needs a total supply above 0."); return; }
    let addr = wallet;
    if (!addr) { addr = await connect(); if (!addr) return; }
    setLoading(true);
    setStatus("Creating " + form.symbol.trim().toUpperCase() + "...");
    try {
      const factory = new ethers.Contract(FACTORY, FACTORY_ABI, await signer());
      const fee: bigint = await factory.creationFee();
      const tx = await factory.createToken(form.name.trim(), form.symbol.trim().toUpperCase(), BigInt(form.supply), Number(form.decimals || "18"), form.mintable, form.logoURI.trim(), { value: fee });
      const receipt = await tx.wait();
      let tokenAddr = "";
      for (const log of receipt.logs) {
        try {
          const parsed = factory.interface.parseLog(log);
          if (parsed && parsed.name === "TokenCreated") tokenAddr = parsed.args.token;
        } catch {}
      }
      setStatus("Token created" + (tokenAddr ? ": " + tokenAddr : "") + ". Find it in My Tokens.");
      setForm({ name: "", symbol: "", supply: "", decimals: "18", mintable: false, logoURI: "" });
      await load(addr);
      setTab("mine");
    } catch (e: any) { setStatus(e?.shortMessage || e?.reason || e?.message || "Create failed"); }
    setLoading(false);
  }

  function formatAmountInput(v: string) {
    if (!v) return "";
    return v.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function compactAmount(v: string) {
    const n = Number(v);
    if (!(n >= 100000)) return "";
    return "= " + n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
  }
  const secOpen = (coin: Coin, key: string) => openSec[coin.address + ":" + key] ?? key === "overview";
  const SEC_ICONS: Record<string, string[]> = {
    overview: ["M4 4h7v7H4z", "M13 4h7v7h-7z", "M4 13h7v7H4z", "M13 13h7v7h-7z"],
    liquidity: ["M12 2.7c3.6 4.3 6.3 7.9 6.3 11.3a6.3 6.3 0 1 1-12.6 0C5.7 10.6 8.4 7 12 2.7Z"],
    holders: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M22 21v-2a4 4 0 0 0-3-3.9", "M16 3.1a4 4 0 0 1 0 7.8"],
    metadata: ["M12 2H2v10l9.3 9.3a1 1 0 0 0 1.4 0l8.6-8.6a1 1 0 0 0 0-1.4Z", "M7 7h.01"],
    supply: ["M12 2v20", "M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"],
    ownership: ["M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8zm0 0L19 3m-3.5 3.5L18 9"],
  };
  const secHead = (coin: Coin, key: string, title: string) => (
    <button onClick={() => setOpenSec({ ...openSec, [coin.address + ":" + key]: !secOpen(coin, key) })} style={{ width: "100%", display: "flex", alignItems: "center", marginTop: 16, padding: "18px 20px", border: "1px solid var(--border)", borderRadius: 20, background: secOpen(coin, key) ? "var(--bg)" : "var(--surface)", boxShadow: "0 8px 24px rgba(0,0,0,0.05)", cursor: "pointer", fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)", fontFamily: FONT, textAlign: "left" }}>
      <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 38, height: 38, borderRadius: 12, background: "rgba(var(--accent-rgb),0.12)", marginRight: 10, flexShrink: 0 }}>
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{(SEC_ICONS[key] || []).map((d, i) => <path key={i} d={d} />)}</svg>
      </span>
      {title}
      <span style={{ marginLeft: "auto", fontSize: 18, color: "var(--muted)", transform: secOpen(coin, key) ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>{"\u25BE"}</span>
    </button>
  );
  const tabBtn = (active: boolean): React.CSSProperties => ({ padding: "10px 22px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 14, fontWeight: 800, fontFamily: FONT, background: active ? "var(--accent)" : "transparent", color: active ? "#fff" : "var(--muted)" });

  return (
    <div style={PAGE}>
      <div style={CONTAINER}>
        <div style={{ padding: "36px 0 8px" }}>
          <h1 style={HERO_TITLE}>Create Your Coin.<br />Manage it in <span style={{ color: "var(--accent)" }}>One Place.</span></h1>
          <p style={HERO_DESC}>Launch your token in one transaction, then manage it here. Mint more supply, update the logo, or renounce ownership when you are ready.</p>
        </div>
        <div style={{ maxWidth: 860, margin: "0 auto" }}>

        <div style={{ marginTop: 24, display: "inline-flex", gap: 4, padding: 4, borderRadius: 999, background: "var(--surface)", border: "1px solid var(--border)" }}>
          <button onClick={() => setTab("mine")} style={tabBtn(tab === "mine")}>My Tokens</button>
          <button onClick={() => setTab("create")} style={tabBtn(tab === "create")}>Create Token</button>
          <button onClick={() => setTab("import")} style={tabBtn(tab === "import")}>Import Coin</button>
        </div>

        {!wallet ? (
          <div><button onClick={connect} disabled={loading} style={{ ...BTN, marginTop: 24, padding: "16px 32px", fontSize: 15 }}>{loading ? "Connecting..." : "Connect Wallet"}</button></div>
        ) : (
          <div style={{ marginTop: 24, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, fontWeight: 700, padding: "10px 16px", borderRadius: 999, background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)" }}>{wallet.slice(0, 6)}...{wallet.slice(-4)}</span>
            <button onClick={() => load(wallet)} disabled={loading} style={BTN2}>Refresh</button>
          </div>
        )}

        {status && <div style={{ marginTop: 20, fontSize: 14, padding: "14px 18px", borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)", lineHeight: 1.6 }}>{status}</div>}

        {tab === "create" && (
          <div style={{ marginTop: 20, padding: 20, borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "0 12px 32px rgba(0,0,0,0.06)" }}>
            <label style={{ ...LABEL, marginTop: 0 }}>Token Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="My Token" style={INPUT} />
            <label style={LABEL}>Token Symbol</label>
            <input value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value.toUpperCase().replace(/\s/g, "").slice(0, 11) })} placeholder="MTK" style={{ ...INPUT, textTransform: "uppercase" }} />
            <label style={LABEL}>Total Supply</label>
            <div style={{ position: "relative" }}>
              <input value={formatAmountInput(form.supply)} inputMode="numeric" onChange={(e) => setForm({ ...form, supply: e.target.value.replace(/[^0-9]/g, "") })} placeholder="1000000" style={{ ...INPUT, paddingRight: 76 }} />
              {compactAmount(form.supply) && <span style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", fontSize: 13, fontWeight: 800, color: "var(--accent)", pointerEvents: "none" }}>{compactAmount(form.supply).slice(2)}</span>}
            </div>
            <label style={LABEL}>Decimals</label>
            <input value={form.decimals} inputMode="numeric" onChange={(e) => setForm({ ...form, decimals: e.target.value.replace(/[^0-9]/g, "").slice(0, 2) })} placeholder="18" style={INPUT} />
            <label style={LABEL}>Logo (optional)</label>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <button onClick={() => document.getElementById("create-logo")?.click()} style={{ padding: "12px 18px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", cursor: "pointer", fontSize: 13, fontWeight: 800, fontFamily: FONT, whiteSpace: "nowrap" }}>Choose Image</button>
              <input id="create-logo" type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadCreateLogo(f); }} />
              <input value={form.logoURI.includes("gateway.pinata.cloud") ? "Logo uploaded to IPFS" : form.logoURI} onChange={(e) => setForm({ ...form, logoURI: e.target.value })} placeholder="or paste image URL" style={{ ...INPUT, flex: 1 }} />
              {form.logoURI ? <img src={form.logoURI} alt="" width={96} height={96} style={{ borderRadius: 999, objectFit: "cover", border: "1px solid var(--border)", flexShrink: 0 }} onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} /> : null}
            </div>
            <label style={{ display: "flex", gap: 8, marginTop: 14, alignItems: "center", fontSize: 14, fontWeight: 700, color: "var(--text)" }}>
              <input type="checkbox" checked={form.mintable} onChange={(e) => setForm({ ...form, mintable: e.target.checked })} style={{ width: 16, height: 16, accentColor: "var(--accent)" }} /> Mintable (owner can create more supply later)
            </label>
            {form.mintable && <div style={{ fontSize: 12, color: "#F5C66B", marginTop: 6, lineHeight: 1.55 }}>Buyers can see this on-chain. Mintable tokens are usually trusted less than fixed supply.</div>}
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 14, lineHeight: 1.6 }}>{form.decimals || "18"} decimals, {form.mintable ? "mintable" : "fixed"} supply, minted to your wallet.{form.supply && Number(form.supply) > 0 ? ` Supply: ${Number(form.supply).toLocaleString("en-US")}${compactAmount(form.supply) ? " (" + compactAmount(form.supply).slice(2) + ")" : ""} ${form.symbol || "tokens"}.` : ""}<br /><span style={{ fontWeight: 800, color: "var(--text)" }}>Factory fee: 0.01 ETH</span> per token created. Want launch pool in the same transaction? Use Create Token in the Bundler.</div>
            <button onClick={createToken} disabled={loading} style={{ ...BTN, marginTop: 20, padding: "16px 36px", fontSize: 15, width: "100%" }}>{loading ? "Working..." : "Create Token"}</button>
          </div>
        )}
        {tab === "import" && (
          <div style={{ marginTop: 20, padding: 20, borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "0 12px 32px rgba(0,0,0,0.06)" }}>
                        {scanning && <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4, lineHeight: 1.6 }}>{scanMsg}</div>}
            {!scanning && candidates.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text)" }}>Coins you created outside MerkleFi</div>
                {candidates.map((c) => (
                  <div key={c.address} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 16, border: "1px solid var(--border)", background: "var(--bg)" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 15 }}>{c.name} <span style={{ color: "var(--accent)" }}>{c.symbol}</span></div>
                      <div style={{ fontSize: 12, color: "var(--muted)", wordBreak: "break-all" }}>{c.address}</div>
                    </div>
                    <button onClick={() => importCoin(c.address)} disabled={loading} style={BTN}>Import 0.005 ETH</button>
                  </div>
                ))}
              </div>
            )}
            {!scanning && scanMsg && candidates.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.6 }}>{scanMsg} <button onClick={() => { scanGuard.current = ""; scanExternalCoins(); }} style={{ ...BTN_OUTLINE, padding: "6px 14px", fontSize: 12, marginLeft: 8 }}>Scan Again</button></div>}
            <label style={LABEL}>Or Paste Address Manually</label>
            <label style={{ ...LABEL, marginTop: 0, display: "none" }}>Token Contract Address</label>
            <input value={importAddr} onChange={(e) => setImportAddr(e.target.value.trim())} placeholder="0x..." style={INPUT} />
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 14, lineHeight: 1.6 }}>Created your coin somewhere else? Import it once and manage it here like a MerkleFi coin: liquidity, holders, metadata, and more.<br /><span style={{ fontWeight: 800, color: "var(--text)" }}>Import fee: 0.005 ETH</span>, one time. Your connected wallet must be the token owner.</div>
            <button onClick={() => importCoin()} disabled={loading || !wallet} style={{ ...BTN, marginTop: 20, padding: "16px 36px", fontSize: 15, width: "100%" }}>{loading ? "Working..." : wallet ? "Import Coin" : "Connect Wallet First"}</button>
          </div>
        )}
        {tab === "mine" && coins.length > 0 && !expanded && (
          <div style={{ position: "relative", marginTop: 20 }}>
            <span style={{ position: "absolute", left: 18, top: "50%", transform: "translateY(-50%)", color: "var(--muted)", fontSize: 16, pointerEvents: "none" }}>{"\u2315"}</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, symbol, or address" style={{ ...INPUT, marginTop: 0, paddingLeft: 44, borderRadius: 999, background: "var(--surface)" }} />
            {query && <button onClick={() => setQuery("")} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", width: 30, height: 30, borderRadius: 999, border: "none", background: "var(--border)", color: "var(--muted)", cursor: "pointer", fontSize: 14, fontWeight: 800, fontFamily: FONT }}>{"\u00D7"}</button>}
          </div>
        )}
        {tab === "mine" && coins.length > 0 && query && !coins.some((c) => (c.name + " " + c.symbol + " " + c.address).toLowerCase().includes(query.toLowerCase())) && (
          <div style={{ marginTop: 20, fontSize: 14, color: "var(--muted)", padding: "18px 20px", borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)" }}>No coin matches "{query}".</div>
        )}
        {tab === "mine" && expanded && (
          <button onClick={() => setExpanded("")} style={{ ...BTN2, marginTop: 20 }}>{"\u2190"} All Coins</button>
        )}        {tab === "mine" && coins.filter((c) => (!expanded || c.address === expanded) && (!query || (c.name + " " + c.symbol + " " + c.address).toLowerCase().includes(query.toLowerCase()))).map((coin) => (
          <div key={coin.address} style={{ marginTop: 14, padding: 20, borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)", boxShadow: expanded === coin.address ? "0 12px 32px rgba(0,0,0,0.06)" : "none" }}>
            <div onClick={() => setExpanded(expanded === coin.address ? "" : coin.address)} style={{ display: "flex", gap: 16, alignItems: "center", cursor: "pointer" }}>
              {coin.logoURI ? <img src={coin.logoURI} alt="" width={56} height={56} style={{ borderRadius: 999, objectFit: "cover", border: "1px solid var(--border)" }} onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} /> : <span style={{ width: 56, height: 56, borderRadius: 999, background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 22 }}>{coin.symbol.slice(0, 1)}</span>}
              <div>
                <div style={{ fontWeight: 800, fontSize: 19 }}>{coin.name} <span style={{ color: "var(--accent)" }}>{coin.symbol}</span></div>
                <div style={{ fontSize: 12, color: "var(--muted)", wordBreak: "break-all" }}>{coin.address} <button onClick={async (e) => { e.stopPropagation(); try { await navigator.clipboard.writeText(coin.address); setCopiedAddr(coin.address); setTimeout(() => setCopiedAddr(""), 1500); } catch { setStatus("Copy failed. Select the address and copy it manually."); } }} style={{ marginLeft: 4, padding: "1px 9px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", fontSize: 11, fontWeight: 800, fontFamily: FONT, color: copiedAddr === coin.address ? "var(--accent)" : "var(--text)" }}>{copiedAddr === coin.address ? "Copied" : "Copy"}</button></div>
              </div>
              <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", padding: "6px 12px", borderRadius: 999, background: coin.mintable ? "rgba(245,158,11,0.12)" : "rgba(var(--accent-rgb),0.12)", color: coin.mintable ? "#F5C66B" : "var(--accent)" }}>{coin.mintable ? "MINTABLE" : "FIXED SUPPLY"}</span><span style={{ fontSize: 18, color: "var(--muted)", transform: expanded === coin.address ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>{"\u25BE"}</span>
            </div>
            {expanded === coin.address && (<>
            <>
            <div style={{ display: "flex", gap: 28, marginTop: 14, flexWrap: "wrap", fontSize: 14 }}>
              <div><div style={{ color: "var(--muted)", fontSize: 12, fontWeight: 700 }}>Total Supply</div><div style={{ fontWeight: 800 }}>{Number(coin.supply).toLocaleString("en-US")} {coin.symbol}</div></div>
              <div><div style={{ color: "var(--muted)", fontSize: 12, fontWeight: 700 }}>Your Balance</div><div style={{ fontWeight: 800 }}>{Number(coin.balance).toLocaleString("en-US")} {coin.symbol}</div></div>
              <div><div style={{ color: "var(--muted)", fontSize: 12, fontWeight: 700 }}>Decimals</div><div style={{ fontWeight: 800 }}>{coin.decimals}</div></div>
              <div><div style={{ color: "var(--muted)", fontSize: 12, fontWeight: 700 }}>Holders</div><div style={{ fontWeight: 800 }}>{holders[coin.address] !== undefined ? holders[coin.address].toLocaleString("en-US") : "..."}</div></div>
              {(() => { const list = pools[coin.address] || []; const best = list.find((x) => x.pair === "USDC") || list[0]; return best ? (<>
                <div><div style={{ color: "var(--muted)", fontSize: 12, fontWeight: 700 }}>Price</div><div style={{ fontWeight: 800 }}>{best.price.toPrecision(4)} {best.pair}</div></div>
                <div><div style={{ color: "var(--muted)", fontSize: 12, fontWeight: 700 }}>Market Cap</div><div style={{ fontWeight: 800 }}>{(best.price * Number(coin.supply)).toLocaleString("en-US", { maximumFractionDigits: 2 })} {best.pair}</div></div>
              </>) : null; })()}
            </div>
            <div style={{ marginTop: 12 }}><a href={EXPLORER + "/token/" + coin.address} target="_blank" rel="noreferrer" style={{ ...BTN2, textDecoration: "none" }}>Explorer</a></div>
            </>
            {secHead(coin, "liquidity", "Liquidity")}
            {secOpen(coin, "liquidity") && (<>
            {!pools[coin.address] ? (
              <div style={{ marginTop: 14, fontSize: 14, color: "var(--muted)" }}>Checking pools...</div>
            ) : pools[coin.address].length === 0 ? (
              <div style={{ marginTop: 14, display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: 14, color: "var(--muted)" }}>No pool yet. This coin cannot be traded until liquidity exists.</span>
                <a href={"/bundler?action=create-pool&token=" + coin.address} style={{ ...BTN, textDecoration: "none" }}>Launch Pool in Bundler</a>
              </div>
            ) : pools[coin.address].map((pl) => (
              <div key={pl.pool} style={{ marginTop: 12, padding: "14px 16px", borderRadius: 16, background: "var(--bg)", border: "1px solid var(--border)", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
                <span style={{ fontWeight: 800 }}>{coin.symbol} / {pl.pair}</span>
                <span style={{ padding: "4px 10px", borderRadius: 999, background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)", fontSize: 11, fontWeight: 800 }}>{pl.fee / 10000}% fee</span>
                <span style={{ color: "var(--muted)" }}>{pl.price.toPrecision(4)} {pl.pair} per {coin.symbol}</span>
                <a href={EXPLORER + "/address/" + pl.pool} target="_blank" rel="noreferrer" style={{ marginLeft: "auto", color: "var(--accent)", fontWeight: 800, textDecoration: "none", fontSize: 13 }}>Pool {pl.pool.slice(0, 6)}...{pl.pool.slice(-4)}</a>
              </div>
            ))}            {(lpPos[coin.address] || []).map((pos) => (
              <div key={pos.tokenId} style={{ marginTop: 12, padding: "14px 16px", borderRadius: 16, background: "var(--surface)", border: "1px solid rgba(var(--accent-rgb),0.35)", fontSize: 14 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 800 }}>LP Position #{pos.tokenId}</span>{pos.lockedUntil ? <span style={{ fontSize: 11, fontWeight: 800, padding: "3px 10px", borderRadius: 999, background: "rgba(245,158,11,0.12)", color: "#F5C66B" }}>Locked until {new Date(pos.lockedUntil * 1000).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span> : null}
                  <span style={{ color: "var(--muted)" }}>{pos.pair} - {pos.fee / 10000}% fee</span>
                  <span style={{ marginLeft: "auto", fontWeight: 800 }}>{pos.amount0} {pos.sym0} + {pos.amount1} {pos.sym1}</span>
                </div>
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>Uncollected fees: {pos.fees0} {pos.sym0} + {pos.fees1} {pos.sym1}</span>
                  <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                    <button disabled={loading} onClick={() => lpAct("Collect fees", coin, pos, false)} style={BTN2}>Collect Fees</button>
                    {pos.lockedUntil ? (
                      <>
                      {extendOpen[pos.tokenId] ? (<>
                      <input value={lockDays[pos.tokenId] || ""} inputMode="numeric" onChange={(e) => setLockDays({ ...lockDays, [pos.tokenId]: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="Extend" style={{ width: 70, padding: "9px 10px", borderRadius: 999, border: "1px solid var(--border)", fontSize: 13, fontFamily: FONT, outline: "none" }} />
                      <select value={lockUnit[pos.tokenId] || "days"} onChange={(e) => setLockUnit({ ...lockUnit, [pos.tokenId]: e.target.value })} style={{ padding: "10px 12px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", fontSize: 14, fontFamily: FONT, color: "var(--text)", cursor: "pointer" }}>
                        <option value="days">Days</option>
                        <option value="months">Months</option>
                        <option value="years">Years</option>
                      </select>
                      <button disabled={loading} onClick={() => extendLp(coin, pos)} style={BTN}>Confirm Extend</button>
                      <button disabled={loading} onClick={() => setExtendOpen({ ...extendOpen, [pos.tokenId]: false })} style={BTN2}>Cancel</button>
                    </>) : (
                      <button disabled={loading} onClick={() => setExtendOpen({ ...extendOpen, [pos.tokenId]: true })} style={BTN2}>Extend Lock</button>
                    )}
                      <button disabled={loading || Date.now() / 1000 < pos.lockedUntil} onClick={() => unlockLp(coin, pos)} style={BTN2}>Unlock</button>
                    </>
                    ) : (<>
                      <input value={lockDays[pos.tokenId] || ""} inputMode="numeric" onChange={(e) => setLockDays({ ...lockDays, [pos.tokenId]: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="Days" style={{ width: 64, padding: "9px 10px", borderRadius: 999, border: "1px solid var(--border)", fontSize: 13, fontFamily: FONT, outline: "none" }} />
                      <select value={lockUnit[pos.tokenId] || "days"} onChange={(e) => setLockUnit({ ...lockUnit, [pos.tokenId]: e.target.value })} style={{ padding: "10px 12px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", fontSize: 14, fontFamily: FONT, color: "var(--text)", cursor: "pointer" }}>
                        <option value="days">Days</option>
                        <option value="months">Months</option>
                        <option value="years">Years</option>
                      </select>
                      <button disabled={loading} onClick={() => lockLp(coin, pos)} style={BTN2}>Lock LP</button>
                      <button disabled={loading} onClick={() => setConfirmBox({ title: "Burn LP", body: "Burn LP position #" + pos.tokenId + "? The liquidity stays in the pool forever and can never be removed. Fees can no longer be collected.", label: "Burn LP", onOk: () => burnLp(coin, pos) })} style={{ ...BTN2, color: "#FF5C5C", borderColor: "rgba(255,92,92,0.35)" }}>Burn LP</button>
                    </>)}
                    {!pos.lockedUntil && <button disabled={loading} onClick={() => setConfirmBox({ title: "Remove liquidity", body: "Remove all liquidity from position #" + pos.tokenId + "? You receive " + pos.amount0 + " " + pos.sym0 + " + " + pos.amount1 + " " + pos.sym1 + ".", label: "Remove", onOk: () => lpAct("Remove liquidity", coin, pos, true) })} style={{ ...BTN2, color: "#FF5C5C", borderColor: "rgba(255,92,92,0.35)" }}>Remove Liquidity</button>}
                  </span>
                </div>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <a href={"/bundler?action=add-liquidity&token=" + coin.address} style={{ ...BTN, textDecoration: "none" }}>Add Liquidity</a>
              <a href={"/bundler?action=create-pool&token=" + coin.address} style={{ ...BTN2, textDecoration: "none" }}>Create New Pool</a>
              <a href="/bundler?action=remove-liquidity" style={{ ...BTN2, textDecoration: "none", color: "#FF5C5C", borderColor: "rgba(255,92,92,0.35)" }}>Remove Liquidity</a>
            </div>
            </>)}
            {secHead(coin, "holders", "Top Holders")}
            {secOpen(coin, "holders") && (<>
            {!topHolders[coin.address] ? (
              <div style={{ marginTop: 14, fontSize: 14, color: "var(--muted)" }}>Loading holders...</div>
            ) : topHolders[coin.address].length === 0 ? (
              <div style={{ marginTop: 14, fontSize: 14, color: "var(--muted)" }}>No holder data yet.</div>
            ) : (
              <div style={{ marginTop: 12, border: "1px solid var(--border)", borderRadius: 16, overflow: "hidden" }}>
                {topHolders[coin.address].map((h, i) => {
                  const poolAddrs = (pools[coin.address] || []).map((x) => x.pool.toLowerCase());
                  const tag = h.addr.toLowerCase() === wallet.toLowerCase() ? "You" : h.addr.toLowerCase() === DEAD.toLowerCase() ? "Burned" : poolAddrs.includes(h.addr.toLowerCase()) ? "Liquidity Pool" : "";
                  return (
                    <div key={h.addr} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 16px", background: i % 2 ? "var(--bg)" : "var(--surface)", borderBottom: i < topHolders[coin.address].length - 1 ? "1px solid var(--border)" : "none", fontSize: 13, flexWrap: "wrap" }}>
                      <span style={{ fontWeight: 800, color: "var(--muted)", width: 24 }}>{i + 1}</span>
                      <a href={EXPLORER + "/address/" + h.addr} target="_blank" rel="noreferrer" style={{ color: "var(--text)", fontWeight: 700, textDecoration: "none" }}>{h.addr.slice(0, 6)}...{h.addr.slice(-4)}</a>
                      {tag && <span style={{ padding: "2px 9px", borderRadius: 999, background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)", fontSize: 11, fontWeight: 800 }}>{tag}</span>}
                      <span style={{ marginLeft: "auto", fontWeight: 800 }}>{h.amt} {coin.symbol}</span>
                      <span style={{ color: h.pct >= 20 && !tag ? "#FF8A8A" : "var(--muted)", fontWeight: 800, width: 64, textAlign: "right" }}>{h.pct > 0 && h.pct < 0.01 ? "<0.01%" : h.pct.toFixed(2) + "%"}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap", alignItems: "center" }}><button disabled={loading} onClick={() => snapshotHolders(coin)} style={BTN2}>Snapshot Holders</button></div>
            <div style={{ marginTop: 14 }}>
              <a href={"/batch-sender?token=" + coin.address + "&holders=1"} style={{ ...BTN, textDecoration: "none", display: "inline-block" }}>Open in Batch Sender</a>
              <div style={{ marginTop: 8, fontSize: 12, color: "var(--muted)" }}>Holder list is loaded automatically. Remove your own wallet and pool addresses before sending.</div>
            </div>
            </>)}
            {secHead(coin, "metadata", "Metadata")}
            {secOpen(coin, "metadata") && (<>
            {(coin.website || coin.twitter || coin.telegram) && (
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                {coin.website && <a href={coin.website.startsWith("http") ? coin.website : "https://" + coin.website} target="_blank" rel="noreferrer" style={{ ...BTN2, textDecoration: "none" }}>Website</a>}
                {coin.twitter && <a href={coin.twitter.startsWith("http") ? coin.twitter : "https://x.com/" + coin.twitter.replace("@", "")} target="_blank" rel="noreferrer" style={{ ...BTN2, textDecoration: "none" }}>Twitter</a>}
                {coin.telegram && <a href={coin.telegram.startsWith("http") ? coin.telegram : "https://t.me/" + coin.telegram.replace("@", "")} target="_blank" rel="noreferrer" style={{ ...BTN2, textDecoration: "none" }}>Telegram</a>}
              </div>
            )}
            {coin.description && !metaEdit[coin.address] && <p style={{ marginTop: 12, fontSize: 14, color: "var(--muted)", lineHeight: 1.6 }}>{coin.description}</p>}
            {coin.owned && !coin.hasMeta && <div style={{ marginTop: 12, fontSize: 13, color: "var(--muted)", padding: "12px 16px", border: "1px solid var(--border)", borderRadius: 14, background: "var(--bg)" }}>This token was created with an older factory version without on-chain metadata. New tokens support description and social links.</div>}
            {coin.owned && coin.hasMeta && !metaEdit[coin.address] && (coin.description || coin.website || coin.twitter || coin.telegram) && (
              <button onClick={() => { setMetaForm((st) => { const n = { ...st }; delete n[coin.address]; return n; }); setMetaEdit({ ...metaEdit, [coin.address]: true }); }} style={{ ...BTN2, marginTop: 12 }}>Edit Metadata</button>
            )}
            {coin.owned && coin.hasMeta && (metaEdit[coin.address] || !(coin.description || coin.website || coin.twitter || coin.telegram)) && (() => {
              const mf = metaForm[coin.address] || { description: coin.description, website: stripPrefix(coin.website, ""), twitter: stripPrefix(coin.twitter, "x.com"), telegram: stripPrefix(coin.telegram, "t.me") };
              const setMf = (patch: Partial<typeof mf>) => setMetaForm({ ...metaForm, [coin.address]: { ...mf, ...patch } });
              return (
                <div>
                  <textarea value={mf.description} onChange={(e) => setMf({ description: e.target.value })} placeholder="Description" rows={2} style={{ ...INPUT, resize: "vertical", fontFamily: FONT }} />
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", border: "1px solid var(--border)", borderRadius: 12, padding: "0 12px", background: "var(--surface)", marginTop: 10 }}>
                      <span style={{ fontSize: 13, color: "var(--muted)", whiteSpace: "nowrap" }}>https://</span>
                      <input value={mf.website} onChange={(e) => setMf({ website: e.target.value.replace(/\s/g, "") })} placeholder="" style={{ border: "none", outline: "none", flex: 1, minWidth: 0, padding: "11px 2px", fontSize: 14, fontFamily: FONT, background: "transparent" }} />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", border: "1px solid var(--border)", borderRadius: 12, padding: "0 12px", background: "var(--surface)", marginTop: 10 }}>
                      <span style={{ fontSize: 13, color: "var(--muted)", whiteSpace: "nowrap" }}>x.com/</span>
                      <input value={mf.twitter} onChange={(e) => setMf({ twitter: e.target.value.replace(/\s/g, "") })} placeholder="twitter handle" style={{ border: "none", outline: "none", flex: 1, minWidth: 0, padding: "11px 2px", fontSize: 14, fontFamily: FONT, background: "transparent" }} />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", border: "1px solid var(--border)", borderRadius: 12, padding: "0 12px", background: "var(--surface)", marginTop: 10 }}>
                      <span style={{ fontSize: 13, color: "var(--muted)", whiteSpace: "nowrap" }}>t.me/</span>
                      <input value={mf.telegram} onChange={(e) => setMf({ telegram: e.target.value.replace(/\s/g, "") })} placeholder="telegram handle" style={{ border: "none", outline: "none", flex: 1, minWidth: 0, padding: "11px 2px", fontSize: 14, fontFamily: FONT, background: "transparent" }} />
                    </div>
                  </div>
                  <span style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    <button disabled={loading} onClick={() => document.getElementById("logo-" + coin.address)?.click()} style={BTN2}>Change Logo</button>
              <input id={"logo-" + coin.address} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(coin, f); }} />
                    <button disabled={loading} onClick={() => saveMetadata(coin, mf)} style={BTN}>Save Metadata</button>
                    {(coin.description || coin.website || coin.twitter || coin.telegram) && <button disabled={loading} onClick={() => setMetaEdit({ ...metaEdit, [coin.address]: false })} style={BTN2}>Cancel</button>}
                  </span>
                </div>
              );
            })()}
            </>)}
            {secHead(coin, "supply", "Supply")}
            {secOpen(coin, "supply") && (<>
            <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap", alignItems: "flex-end" }}>
              {coin.mintable && (
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <input value={mintAmt[coin.address] || ""} inputMode="numeric" onChange={(e) => setMintAmt({ ...mintAmt, [coin.address]: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="Mint amount" style={{ ...INPUT, width: 160, marginTop: 0 }} />
                  <button disabled={loading || !(Number(mintAmt[coin.address]) > 0)} onClick={() => act("Mint", (c) => c.mint(wallet, ethers.parseUnits(mintAmt[coin.address], coin.decimals)), coin)} style={BTN}>Mint</button>
                </div>
              )}
              {!coin.mintable && (
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input disabled placeholder="Mint amount" style={{ ...INPUT, width: 160, marginTop: 0, background: "var(--surface)", color: "var(--muted)" }} />
                  <button disabled style={{ ...BTN, background: "var(--border)", color: "var(--muted)", cursor: "not-allowed" }}>Mint</button>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>Minting was disabled at creation. Supply can only go down.</span>
                </div>
              )}
              <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                <input value={burnAmt[coin.address] || ""} inputMode="numeric" onChange={(e) => setBurnAmt({ ...burnAmt, [coin.address]: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="Burn amount" style={{ ...INPUT, width: 160, marginTop: 0 }} />
                <button disabled={loading} onClick={() => setBurnAmt({ ...burnAmt, [coin.address]: coin.balance })} style={BTN2}>MAX</button>
                <button disabled={loading || !(Number(burnAmt[coin.address]) > 0) || Number(burnAmt[coin.address]) > Number(coin.balance)} onClick={() => { const amt = burnAmt[coin.address]; const pct = Number(coin.supply) > 0 ? ((Number(amt) / Number(coin.supply)) * 100).toFixed(2) : "0"; setConfirmBox({ title: "Burn " + coin.symbol, body: "Burn " + Number(amt).toLocaleString("en-US") + " " + coin.symbol + " (" + pct + "% of supply)? Total supply is reduced permanently.", label: "Burn", onOk: () => act("Burn", (c) => c.burn(ethers.parseUnits(amt, coin.decimals)), coin) }); }} style={{ ...BTN2, color: "#FF5C5C", borderColor: "rgba(255,92,92,0.35)" }}>Burn</button>
              </div>
              </div>
            </>)}
            {secHead(coin, "ownership", "Ownership")}
            {secOpen(coin, "ownership") && (<>
            <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap", alignItems: "flex-end" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                <input value={transferTo[coin.address] || ""} onChange={(e) => setTransferTo({ ...transferTo, [coin.address]: e.target.value.trim() })} placeholder="New owner address" style={{ ...INPUT, width: 220, marginTop: 0 }} />
                <button disabled={loading || !ethers.isAddress(transferTo[coin.address] || "") || (transferTo[coin.address] || "").toLowerCase() === wallet.toLowerCase() || (transferTo[coin.address] || "").toLowerCase() === DEAD.toLowerCase()} onClick={() => { const to = transferTo[coin.address]; setConfirmBox({ title: "Transfer ownership", body: "Transfer ownership of " + coin.symbol + " to " + to + "? The new owner gains full control: mint, logo, and metadata. You lose all owner rights.", label: "Transfer", onOk: () => act("Transfer ownership", (c) => c.transferOwnership(to), coin) }); }} style={BTN2}>Transfer Ownership</button>
              </div>
              <button disabled={loading} onClick={() => setConfirmBox({ title: "Renounce ownership", body: "Renounce ownership of " + coin.symbol + "? This cannot be undone. Mint and logo changes will be disabled forever.", label: "Renounce", onOk: () => act("Renounce", (c) => c.transferOwnership(DEAD), coin) })} style={{ ...BTN2, color: "#FF5C5C", borderColor: "rgba(255,92,92,0.35)", marginLeft: "auto" }}>Renounce</button>
            </div>
            </>)}
            </>)}
          </div>
        ))}
        </div>
      </div>
      {confirmBox && (
        <div onClick={() => setConfirmBox(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--surface)", borderRadius: 20, padding: 26, width: "100%", maxWidth: 420, boxShadow: "0 24px 60px rgba(0,0,0,0.25)", fontFamily: FONT }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text)" }}>{confirmBox.title}</div>
            <div style={{ marginTop: 10, fontSize: 14, lineHeight: 1.6, color: "var(--muted)" }}>{confirmBox.body}</div>
            <div style={{ display: "flex", gap: 10, marginTop: 22, justifyContent: "flex-end" }}>
              <button onClick={() => setConfirmBox(null)} style={BTN2}>Cancel</button>
              <button onClick={() => { const fn = confirmBox.onOk; setConfirmBox(null); fn(); }} style={{ ...BTN, background: "#FF5C5C" }}>{confirmBox.label}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}





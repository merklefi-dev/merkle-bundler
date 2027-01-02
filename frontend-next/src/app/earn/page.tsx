"use client";
import { useState, useEffect } from "react";
import { ethers } from "ethers";
import { CONTRACTS } from "../../lib/contracts";
import { CHAIN } from "../../lib/chain";
import { VENUES_BY_CHAIN, RPC_BY_CHAIN } from "@merklefi/sdk/constants";
import { makeProvider } from "../../lib/rpc";
import { FONT, PAGE, CONTAINER, HERO_TITLE, HERO_DESC, BTN_PRIMARY, BTN_OUTLINE, CARD, INPUT } from "../../lib/ui";

const EARN_ID = CHAIN.id === 84532 ? 8453 : CHAIN.id === 46630 ? 4663 : 42161;
const EARN = { id: EARN_ID, name: EARN_ID === 8453 ? "Base" : EARN_ID === 4663 ? "Robinhood" : "Arbitrum One", rpc: RPC_BY_CHAIN[EARN_ID] };
const VENUES: Record<string, string> = VENUES_BY_CHAIN[EARN.id] || {};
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

const AAVE_POOL = CONTRACTS.aavePool;
const AAVE_ADAPTER = CONTRACTS.aaveAdapter;
const AAVE_USDC = CONTRACTS.aaveUsdc;
const AAVE_WETH = CONTRACTS.aaveWeth;
const MAINNET_AAVE_POOL = VENUES.aavePool;
const COMET_NAMES: Record<string, string> = { compoundUsdc: "cUSDCv3", compoundUsdcE: "cUSDCev3", compoundWeth: "cWETHv3", compoundUsdt: "cUSDTv3", compoundAero: "cAEROv3" };
const MAINNET_COMETS = Object.entries(VENUES)
  .filter(([k]) => k.startsWith("compound"))
  .map(([k, comet]) => ({ name: COMET_NAMES[k] || k, comet }));
const COMET_ABI = [
  "function baseToken() view returns (address)",
  "function getUtilization() view returns (uint256)",
  "function getSupplyRate(uint256) view returns (uint64)",
  "function getBorrowRate(uint256) view returns (uint64)",
  "function totalSupply() view returns (uint256)",
  "function totalBorrow() view returns (uint256)",
  "function numAssets() view returns (uint8)",
  "function getAssetInfo(uint8) view returns (tuple(uint8,address,address,uint64,uint64,uint64,uint128))",
];
const FLUID_RESOLVER = "0x48D32f49aFeAEC7AE66ad7B9264f446fc11a1569";
const FLUID_ABI = [
  "function getAllFTokens() view returns (address[])",
  "function getFTokenDetails(address) view returns (tuple(address,bool,bool,string,string,uint256,address,uint256,uint256,uint256,uint256,uint256,uint256,int256))",
];
const cleanSym = (sym: string) => String(sym || "")
  .replace(/\s*\[.*\]\s*$/, "")
  .replace(/-\d{1,2}[A-Z]{3}\d{4}$/, "");
const EULER_VAULTS = [
  "0x44C10DA836d2aBe881b77bbB0b3DCE5f85C0C1Cc",
  "0x6aFB8d3F6D4A34e9cB2f217317f4dc8e05Aa673b",
  "0x0a1eCC5Fe8C9be3C809844fcBe615B46A869b899",
  "0x37512F45B4ba8808910632323b73783Ca938CD51",
  "0x78E3E051D32157AACD550fBB78458762d8f7edFF",
  "0xA8616E4D9f3f0aa01aff1d7c3b66249f8a5f1A58",
  "0x889E1c458B2469b70aCcdfb5B59726dC1668896C",
];
const EULER_ABI = [
  "function asset() view returns (address)",
  "function totalAssets() view returns (uint256)",
  "function totalBorrows() view returns (uint256)",
  "function interestRate() view returns (uint256)",
  "function interestFee() view returns (uint16)",
  "function decimals() view returns (uint8)",
];
const SILO_CONFIGS = [
  "0x6A00c0A19b51F55C1fa8B21fE956aA1B339073CC",
  "0xB6C4FCEbf4b865A2234Cd32B4d5f69A471260dE3",
  "0xE6eb6926e17E504f71F46adf60443EC2f716De99",
  "0x8c6d73d9Dd667CfD0f0e7405cE0BA92c36D3361E",
];
const SILO_LENS = "0xBDD37B244E5e02FdE2e3F0510AB0bF3Fd621d089";
const SILO_CFG_ABI = [
  "function getSilos() view returns (address,address)",
  "function getConfig(address) view returns (tuple(uint256 daoFee,uint256 deployerFee,address silo,address token,address protectedShareToken,address collateralShareToken,address debtShareToken,address solvencyOracle,address maxLtvOracle,address interestRateModel,uint256 maxLtv,uint256 lt,uint256 liquidationTargetLtv,uint256 liquidationFee,uint256 flashloanFee,address hookReceiver,bool callBeforeQuote))",
];
const SILO_LENS_ABI = [
  "function getDepositAPR(address) view returns (uint256)",
  "function getBorrowAPR(address) view returns (uint256)",
  "function getUtilization(address) view returns (uint256)",
  "function liquidity(address) view returns (uint256)",
  "function totalDepositsWithInterest(address) view returns (uint256)",
];
const AAVE_POOL_ABI = [
  "function getReservesList() view returns (address[])",
  "function getUserAccountData(address user) view returns (uint256,uint256,uint256,uint256,uint256,uint256)",
  "function getReserveData(address asset) view returns (tuple(uint256,uint128,uint128,uint128,uint128,uint128,uint40,uint16,address,address,address,address,uint128,uint128,uint128))",
];
const DEBT_ABI = [
  "function approveDelegation(address delegatee, uint256 amount)",
  "function borrowAllowance(address fromUser, address toUser) view returns (uint256)",
];
const MORPHO = CONTRACTS.morpho;
const MORPHO_ADAPTER = CONTRACTS.morphoAdapter;
const MARKET = {
  loanToken: CONTRACTS.usdc,
  collateralToken: CONTRACTS.weth,
  oracle: CONTRACTS.morphoOracle,
  irm: CONTRACTS.morphoIrm,
  lltv: ethers.parseEther("0.86"),
};
const MARKET_DATA = ethers.AbiCoder.defaultAbiCoder().encode(
  ["tuple(address,address,address,address,uint256)"],
  [[MARKET.loanToken, MARKET.collateralToken, MARKET.oracle, MARKET.irm, MARKET.lltv]]
);
const MAINNET_MORPHO = VENUES.morpho;
const MAINNET_MARKET_ID = "0xca83d02be579485cc10945c9597a6" + "141e772f1cf0e0aa28d09a327b6cbd8642c";
const MAINNET_PARAMS = [
  "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
  "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
  "0x282FEB10549fde52bD61A6979424Ddf18A4971A2",
  "0x66F30587FB8D4206918deb78ecA7d5eBbafD06DA",
  ethers.parseEther("0.86"),
];
const MORPHO_ABI = [
  "function market(bytes32) view returns (uint128,uint128,uint128,uint128,uint128,uint128)",
  "function setAuthorization(address authorized, bool newIsAuthorized)",
  "function isAuthorized(address authorizer, address authorized) view returns (bool)",
  "function position(bytes32 id, address user) view returns (uint256 supplyShares, uint128 borrowShares, uint128 collateral)",
  "function market(bytes32 id) view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)",
];
const ADAPTER_ABI = [
  "function supply(bytes data, uint256 amount, address user) returns (uint256)",
  "function supplyCollateral(bytes data, uint256 amount, address user) returns (uint256)",
  "function borrow(bytes data, uint256 amount, address user) returns (uint256)",
  "function repay(bytes data, uint256 amount, address user) returns (uint256)",
  "function withdraw(bytes data, uint256 amount, address user) returns (uint256)",
  "function withdrawCollateral(bytes data, uint256 amount, address user) returns (uint256)",
  "function marketId(tuple(address loanToken, address collateralToken, address oracle, address irm, uint256 lltv) params) view returns (bytes32)",
];
const TOKEN_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function symbol() view returns (string)",
];
type LpFee = {
  tokenId: string; token0: string; token1: string; symbol0: string; symbol1: string;
  fee: number; fee0: string; fee1: string; hasFees: boolean; venue: string; claimable: boolean;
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
  const [scanning, setScanning] = useState(false);
  const [claiming, setClaiming] = useState("");
  const [lend, setLend] = useState<{ supply: string; borrow: string; collateral: string; authorized: boolean; loanBal: string; collBal: string; loanDec: number; collDec: number; maxBorrow?: string } | null>(null);
  const [mkt, setMkt] = useState<{ supplyApy: string; borrowApy: string; liquidity: string; utilization: string; totalSupply: string; totalBorrow: string; price: string } | null>(null);
  const [selectedMarket, setSelectedMarket] = useState<any | null>(null);
  const [markets, setMarkets] = useState<any[]>([]);
  const [vaults, setVaults] = useState<any[]>([]);
  const [selectedVault, setSelectedVault] = useState<any | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [supplyMode, setSupplyMode] = useState<"supply" | "withdraw">("supply");
  const [protoFilter, setProtoFilter] = useState("All");
  const [sortKey, setSortKey] = useState<"supply" | "borrow">("supply");
  const [aavePos, setAavePos] = useState<any | null>(null);
  const [borrowMode, setBorrowMode] = useState<"supplyCollateral" | "borrow" | "repay" | "withdrawCollateral">("supplyCollateral");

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
      if (tab === "lp") await load(addr);
      else if (tab === "lending") { loadMarkets(addr); loadLending(addr); }
      else loadVaults(addr);
    } catch (e: any) { setStatus(e?.shortMessage || e?.message || "Connect failed"); }
    setLoading(false);
  }

  async function scanPm(rpc: any, pmAddr: string, venue: string, claimable: boolean, addr: string): Promise<LpFee[]> {
    const pm = new ethers.Contract(pmAddr, PM_ABI, rpc);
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
      } catch (e) { console.error("scanPm fees", venue, e); }
      const fmt = (raw: bigint, dec: number) => Number(ethers.formatUnits(raw < BigInt(0) ? BigInt(0) : raw, dec)).toLocaleString("en-US", { maximumFractionDigits: 6 });
      found.push({
        tokenId: tid.toString(), token0: pos[2], token1: pos[3],
        symbol0: m0.sym, symbol1: m1.sym, fee: Number(pos[4]),
        fee0: fmt(fee0Raw, m0.dec), fee1: fmt(fee1Raw, m1.dec),
        hasFees: fee0Raw > BigInt(0) || fee1Raw > BigInt(0),
        venue, claimable,
      });
    }
    return found;
  }

  async function load(addr: string) {
    setLoading(true);
    setStatus("Scanning LP positions...");
    try {
      const all: LpFee[] = [];
      if (UNI_ADAPTER !== ZERO) {
        try {
          const rpc = makeProvider();
          const adapter = new ethers.Contract(UNI_ADAPTER, ["function positionManager() view returns (address)"], rpc);
          all.push(...await scanPm(rpc, await adapter.positionManager(), "Uniswap V3 - " + CHAIN.name, true, addr));
        } catch (e) { console.error("testnet LP scan", e); }
      }
      const managers: [string, string][] = [
        ["uniswapV3PositionManager", "Uniswap V3"],
        ["pancakePositionManager", "Pancake V3"],
        ["sushiPositionManager", "Sushi V3"],
        ["aeroPositionManager", "Aero"],
        ["gigaPositionManager", "Giga"],
        ["upPositionManager", "Up"],
      ];
      const mainRpc = new ethers.JsonRpcProvider(EARN.rpc, EARN.id, { staticNetwork: true });
      for (const [key, label] of managers) {
        if (!VENUES[key]) continue;
        try { all.push(...await scanPm(mainRpc, VENUES[key], label + " - " + EARN.name, false, addr)); }
        catch (e) { console.error("mainnet LP scan", label, e); }
      }
      all.sort((a, b) => Number(b.claimable) - Number(a.claimable) || Number(b.hasFees) - Number(a.hasFees));
      setPositions(all);
      setStatus(all.length ? "" : "No LP positions with liquidity found for this wallet on " + CHAIN.name + " or " + EARN.name + ".");
    } catch (e: any) {
      setStatus(e?.shortMessage || e?.message || "Scan failed");
    }
    setLoading(false);
  }

  async function claim(p: LpFee) {
    setClaiming(p.venue + p.tokenId);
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

  async function loadLending(addr: string, venue?: string, row?: any) {
    if (MORPHO === ZERO) { setStatus("Showing " + EARN.name + " mainnet markets. Supply and borrow actions go live on mainnet."); return; }
    try {
      const rpc = makeProvider();
      const morpho = new ethers.Contract(MORPHO, MORPHO_ABI, rpc);
      const adapter = new ethers.Contract(MORPHO_ADAPTER, ADAPTER_ABI, rpc);
      const loan = new ethers.Contract(MARKET.loanToken, TOKEN_ABI, rpc);
      const coll = new ethers.Contract(MARKET.collateralToken, TOKEN_ABI, rpc);
      const id: string = await adapter.marketId([MARKET.loanToken, MARKET.collateralToken, MARKET.oracle, MARKET.irm, MARKET.lltv]);
      const oracle = new ethers.Contract(MARKET.oracle, ["function price() view returns (uint256)"], rpc);
      const [pos, mkt, authorized, loanDec, collDec, loanBal, collBal, oraclePrice] = await Promise.all([
        morpho.position(id, addr), morpho.market(id), morpho.isAuthorized(addr, MORPHO_ADAPTER),
        loan.decimals(), coll.decimals(), loan.balanceOf(addr), coll.balanceOf(addr), oracle.price(),
      ]);
      const supplyAssets = BigInt(mkt[1].toString()) > BigInt(0) ? (BigInt(pos[0].toString()) * BigInt(mkt[0].toString())) / BigInt(mkt[1].toString()) : BigInt(0);
      const borrowAssets = BigInt(mkt[3].toString()) > BigInt(0) ? (BigInt(pos[1].toString()) * BigInt(mkt[2].toString())) / BigInt(mkt[3].toString()) : BigInt(0);
      const fmt = (raw: bigint, dec: number) => Number(ethers.formatUnits(raw, dec)).toLocaleString("en-US", { maximumFractionDigits: 6 });
      const collRaw = BigInt(pos[2].toString());
      const maxBorrowRaw = (collRaw * BigInt(oraclePrice.toString()) / (10n ** 36n)) * BigInt(MARKET.lltv.toString()) / (10n ** 18n);
      const availBorrowRaw = maxBorrowRaw > borrowAssets ? maxBorrowRaw - borrowAssets : 0n;
      const morphoPos = {
        maxBorrow: fmt(availBorrowRaw, Number(loanDec)),
        supply: fmt(supplyAssets, Number(loanDec)), borrow: fmt(borrowAssets, Number(loanDec)),
        collateral: fmt(BigInt(pos[2].toString()), Number(collDec)), authorized,
        loanBal: fmt(BigInt(loanBal.toString()), Number(loanDec)), collBal: fmt(BigInt(collBal.toString()), Number(collDec)),
        loanDec: Number(loanDec), collDec: Number(collDec),
      };
      if (AAVE_ADAPTER !== ZERO) {
        const pool = new ethers.Contract(AAVE_POOL, AAVE_POOL_ABI, rpc);
        const loanAsset = row?.testnetAsset || AAVE_USDC;
        const collAsset = row?.testnetCollAsset || AAVE_WETH;
        const loanDecA = row?.loanDec ?? 6;
        const collDecA = row?.collDec ?? 18;
        const [resU, resW] = await Promise.all([pool.getReserveData(loanAsset), pool.getReserveData(collAsset)]);
        const aUsdc = resU[8], varDebt = resU[10], aWeth = resW[8];
        const t = (a: string) => new ethers.Contract(a, TOKEN_ABI, rpc);
        const [sup, bor, col, lb, cb] = await Promise.all([
          t(aUsdc).balanceOf(addr), t(varDebt).balanceOf(addr), t(aWeth).balanceOf(addr),
          t(loanAsset).balanceOf(addr), t(collAsset).balanceOf(addr),
        ]);
        const acct = await pool.getUserAccountData(addr).catch(() => null);
        const ap = {
          maxBorrow: acct ? fmt(BigInt(acct[2].toString()) * 100n, loanDecA) : "0",
          supply: fmt(BigInt(sup.toString()), loanDecA), borrow: fmt(BigInt(bor.toString()), loanDecA),
          collateral: fmt(BigInt(col.toString()), collDecA), authorized: true,
          loanBal: fmt(BigInt(lb.toString()), loanDecA), collBal: fmt(BigInt(cb.toString()), collDecA),
          loanDec: loanDecA, collDec: collDecA, aUsdc, aWeth, varDebt,
        };
        setAavePos(ap);
        setLend(venue === "Aave" ? ap : morphoPos);
      } else {
        setLend(morphoPos);
      }
    } catch (e: any) {
      setStatus(e?.shortMessage || e?.message || "Failed to load lending position");
    }
  }

  async function loadMarketStats() {
    try {
      if (EARN.id !== 42161) return;
      const rpc = new ethers.JsonRpcProvider(EARN.rpc);
      const morpho = new ethers.Contract(MAINNET_MORPHO, MORPHO_ABI, rpc);
      const m = await morpho.market(MAINNET_MARKET_ID);
      const totalSupply = Number(ethers.formatUnits(m[0], 6));
      const totalBorrow = Number(ethers.formatUnits(m[2], 6));
      const irm = new ethers.Contract(MAINNET_PARAMS[3] as string, [
        "function borrowRateView(tuple(address,address,address,address,uint256), tuple(uint128,uint128,uint128,uint128,uint128,uint128)) view returns (uint256)",
      ], rpc);
      const oracle = new ethers.Contract(MAINNET_PARAMS[2] as string, ["function price() view returns (uint256)"], rpc);
      const [rate, price] = await Promise.all([
        irm.borrowRateView(MAINNET_PARAMS, [...m]),
        oracle.price(),
      ]);
      const borrowApy = Math.exp(Number(rate) / 1e18 * 31536000) - 1;
      const util = totalSupply > 0 ? totalBorrow / totalSupply : 0;
      const supplyApy = borrowApy * util * (1 - Number(ethers.formatEther(m[5])));
      const money = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
      setMkt({
        supplyApy: (supplyApy * 100).toFixed(2) + "%",
        borrowApy: (borrowApy * 100).toFixed(2) + "%",
        liquidity: money(totalSupply - totalBorrow),
        utilization: (util * 100).toFixed(1) + "%",
        totalSupply: money(totalSupply),
        totalBorrow: money(totalBorrow),
        price: Number(ethers.formatUnits(price, 24)).toLocaleString("en-US", { maximumFractionDigits: 2 }),
      });
    } catch (e) { console.error("loadMarketStats", e); }
  }
  async function loadMarkets(who?: string) {
    setScanning(true);
    try {
      const query = "{ markets(first: 100, orderBy: SupplyAssetsUsd, orderDirection: Desc, where: { chainId_in: [" + EARN.id + "] }) { items { marketId loanAsset { symbol } collateralAsset { symbol } lltv state { supplyApy borrowApy utilization liquidityAssetsUsd } } } }";
      const res = await fetch("https://api.morpho.org/graphql", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const json = await res.json();
      const usd = (n: number) => n >= 1e6 ? "$" + (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? "$" + (n / 1e3).toFixed(1) + "K" : "$" + Math.round(n);
      const rows = (json.data?.markets?.items || [])
        .filter((m: any) => m.collateralAsset && m.state && m.state.liquidityAssetsUsd > 10000 && m.state.utilization > 0.5 && m.state.supplyApy < 1 && m.state.borrowApy < 1)
        .map((m: any) => ({
          id: m.marketId,
          protocol: "Morpho",
          actionable: EARN.id === 42161 && m.loanAsset.symbol === "USDC" && m.collateralAsset.symbol === "WETH",
          collSymbol: m.collateralAsset.symbol,
          loan: m.loanAsset.symbol,
          collateral: m.collateralAsset.symbol,
          lltv: (Number(m.lltv) / 1e16).toFixed(0) + "%",
          supplyApy: (m.state.supplyApy * 100).toFixed(2) + "%",
          borrowApy: (m.state.borrowApy * 100).toFixed(2) + "%",
          supplyApyNum: m.state.supplyApy * 100,
          borrowApyNum: m.state.borrowApy * 100,
          liquidity: usd(m.state.liquidityAssetsUsd),
          utilization: (m.state.utilization * 100).toFixed(1) + "%",
          liqUsd: m.state.liquidityAssetsUsd,
        }));
      try { if ((EARN.id === 42161 && AAVE_ADAPTER !== ZERO) || EARN.id === 8453) {
        const rpc = new ethers.JsonRpcProvider(EARN.rpc, EARN.id, { staticNetwork: true, batchMaxCount: 50 });
        const pool = new ethers.Contract(MAINNET_AAVE_POOL, AAVE_POOL_ABI, rpc);
        const reserves: string[] = await pool.getReservesList();
        const ray = (r: any) => Number(r.toString()) / 1e25;
        const compact = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : n.toFixed(2);
        const aaveRows = await Promise.all(reserves.map(async (asset) => {
          const token = new ethers.Contract(asset, TOKEN_ABI, rpc);
          const [symbolRaw, dec, res] = await Promise.all([token.symbol(), token.decimals(), pool.getReserveData(asset)]);
          const aToken = new ethers.Contract(res[8], TOKEN_ABI, rpc);
          const debt = new ethers.Contract(res[10], TOKEN_ABI, rpc);
          const [sup, bor] = await Promise.all([aToken.totalSupply(), debt.totalSupply()]);
          const supN = Number(ethers.formatUnits(sup, dec));
          const borN = Number(ethers.formatUnits(bor, dec));
          const symbol = asset.toLowerCase() === "0xff970a61a04b1ca14834a43f5de4533ebddb5cc8" ? "USDC.e" : String(symbolRaw).replace("\u20ae", "T");
          const isUsdc = ["0xaf88d065e77c8cc2239327c5edb3a432268e5831", "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"].includes(asset.toLowerCase());
          const isWeth = ["0x82af49447d8a07e3bd95bd0d56f35241523fbab1", "0x4200000000000000000000000000000000000006"].includes(asset.toLowerCase());
          const lt = Number((BigInt(res[0].toString()) >> BigInt(16)) & BigInt(0xffff)) / 100;
          return {
            id: "aave-" + asset, protocol: "Aave", loan: symbol, collateral: "Pooled",
            collSymbol: isUsdc ? "WETH" : isWeth ? "USDC" : "-",
            lltv: lt > 0 ? lt.toFixed(0) + "%" : "-",
            supplyApy: ray(res[2]).toFixed(2) + "%", borrowApy: ray(res[4]).toFixed(2) + "%",
            supplyApyNum: ray(res[2]), borrowApyNum: ray(res[4]),
            liquidity: compact(Math.max(supN - borN, 0)) + " " + symbol,
            utilization: (supN > 0 ? (borN / supN) * 100 : 0).toFixed(1) + "%",
            liqUsd: Math.max(supN - borN, 0),
            actionable: EARN.id === 42161 && (isUsdc || isWeth),
            testnetAsset: isUsdc ? AAVE_USDC : isWeth ? AAVE_WETH : null,
            testnetCollAsset: isUsdc ? AAVE_WETH : isWeth ? AAVE_USDC : null,
            loanDec: isUsdc ? 6 : 18, collDec: isUsdc ? 18 : 6,
          };
        }));
        rows.push(...aaveRows.filter((r: any) => r.supplyApyNum > 0 || r.borrowApyNum > 0));
      } } catch (e) { console.warn("aave rows", e); }
      try {
        const rpc = new ethers.JsonRpcProvider(EARN.rpc, EARN.id, { staticNetwork: true, batchMaxCount: 50 });
        if (EARN.id !== 42161 && EARN.id !== 8453) throw new Error("skip");
        const apy = (r: any) => (Math.exp(Number(r.toString()) / 1e18 * 31536000) - 1) * 100;
        const compact = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : n.toFixed(2);
        const compoundRows = await Promise.all(MAINNET_COMETS.map(async ({ name, comet }) => {
          const c = new ethers.Contract(comet, COMET_ABI, rpc);
          const base = await c.baseToken();
          const token = new ethers.Contract(base, TOKEN_ABI, rpc);
          const [symbolRaw, dec, util, ts, tb, na] = await Promise.all([
            token.symbol(), token.decimals(), c.getUtilization(), c.totalSupply(), c.totalBorrow(), c.numAssets(),
          ]);
          const [sr, br] = await Promise.all([c.getSupplyRate(util), c.getBorrowRate(util)]);
          const colls: { symbol: string; factor: number }[] = [];
          for (let i = 0; i < Number(na); i++) {
            const info = await c.getAssetInfo(i);
            const factor = Number(info[4].toString()) / 1e16;
            if (factor <= 0) continue;
            const ct = new ethers.Contract(info[1], TOKEN_ABI, rpc);
            colls.push({ symbol: String(await ct.symbol()).replace("\u20ae", "T"), factor });
          }
          colls.sort((a, b) => b.factor - a.factor);
          const symbol = name === "cUSDCev3" ? "USDC.e" : String(symbolRaw).replace("\u20ae", "T");
          const supN = Number(ethers.formatUnits(ts, dec));
          const borN = Number(ethers.formatUnits(tb, dec));
          return {
            id: "compound-" + comet, protocol: "Compound", loan: symbol,
            collateral: colls.slice(0, 2).map((x) => x.symbol).join("/") + (colls.length > 2 ? "+" + (colls.length - 2) : ""),
            collSymbol: colls[0]?.symbol || "-",
            lltv: colls.length ? colls[0].factor.toFixed(0) + "%" : "-",
            supplyApy: apy(sr).toFixed(2) + "%", borrowApy: apy(br).toFixed(2) + "%",
            supplyApyNum: apy(sr), borrowApyNum: apy(br),
            liquidity: compact(Math.max(supN - borN, 0)) + " " + symbol,
            utilization: (Number(util.toString()) / 1e16).toFixed(1) + "%",
            liqUsd: Math.max(supN - borN, 0),
            actionable: false,
          };
        }));
        rows.push(...compoundRows);
      } catch (e) { console.warn("compound rows", e); }
      try {
        const rpc = new ethers.JsonRpcProvider(EARN.rpc, EARN.id, { staticNetwork: true, batchMaxCount: 50 });
        const compact = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : n.toFixed(2);
        if (EARN.id !== 42161) throw new Error("skip");
        const resolver = new ethers.Contract(FLUID_RESOLVER, FLUID_ABI, rpc);
        const fTokens: string[] = await resolver.getAllFTokens();
        const fluidRows = await Promise.all(fTokens.map(async (fToken) => {
          const d = await resolver.getFTokenDetails(fToken);
          const totalN = Number(ethers.formatUnits(d[7], Number(d[5])));
          if (totalN <= 0 || String(d[4]).startsWith("ffl")) return null;
          const token = new ethers.Contract(d[6], TOKEN_ABI, rpc);
          const symbol = String(await token.symbol()).replace("\u20ae", "T");
          const sup = (Number(d[12]) + Number(d[11])) / 100;
          return {
            id: "fluid-" + fToken, protocol: "Fluid", loan: symbol,
            collateral: "-", collSymbol: "-", lltv: "-",
            supplyApy: sup.toFixed(2) + "%", borrowApy: "-",
            supplyApyNum: sup, borrowApyNum: 0,
            liquidity: compact(totalN) + " " + symbol,
            utilization: "-", liqUsd: totalN, actionable: false,
          };
        }));
        rows.push(...fluidRows.filter(Boolean));
      } catch (e) { console.warn("fluid rows", e); }
      try {
        const rpc = new ethers.JsonRpcProvider(EARN.rpc, EARN.id, { staticNetwork: true, batchMaxCount: 50 });
        const compact = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : n.toFixed(2);
        if (EARN.id !== 42161) throw new Error("skip");
        const eulerRows = await Promise.all(EULER_VAULTS.map(async (vault) => {
          const v = new ethers.Contract(vault, EULER_ABI, rpc);
          const [asset, ta, tb, ir, fee, dec] = await Promise.all([v.asset(), v.totalAssets(), v.totalBorrows(), v.interestRate(), v.interestFee(), v.decimals()]);
          const token = new ethers.Contract(asset, TOKEN_ABI, rpc);
          const symbol = String(await token.symbol()).replace("\u20ae", "T");
          const totalN = Number(ethers.formatUnits(ta, dec));
          const borN = Number(ethers.formatUnits(tb, dec));
          const util = totalN > 0 ? borN / totalN : 0;
          const borrowApy = (Math.exp(Number(ir) / 1e27 * 31536000) - 1) * 100;
          const supplyApy = borrowApy * util * (1 - Number(fee) / 10000);
          return {
            id: "euler-" + vault, protocol: "Euler", loan: symbol,
            collateral: "-", collSymbol: "-", lltv: "-",
            supplyApy: supplyApy.toFixed(2) + "%", borrowApy: borrowApy.toFixed(2) + "%",
            supplyApyNum: supplyApy, borrowApyNum: borrowApy,
            liquidity: compact(Math.max(totalN - borN, 0)) + " " + symbol,
            utilization: (util * 100).toFixed(1) + "%",
            liqUsd: Math.max(totalN - borN, 0), actionable: false,
          };
        }));
        rows.push(...eulerRows);
      } catch (e) { console.warn("euler rows", e); }
      try {
        const rpc = new ethers.JsonRpcProvider(EARN.rpc, EARN.id, { staticNetwork: true, batchMaxCount: 50 });
        const compact = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : n.toFixed(2);
        if (EARN.id !== 42161) throw new Error("skip");
        const lens = new ethers.Contract(SILO_LENS, SILO_LENS_ABI, rpc);
        const siloRows: any[] = [];
        await Promise.all(SILO_CONFIGS.map(async (cfgAddr) => {
          const cfg = new ethers.Contract(cfgAddr, SILO_CFG_ABI, rpc);
          const [s0, s1] = await cfg.getSilos();
          const sides = await Promise.all([s0, s1].map(async (silo: string) => {
            const c = await cfg.getConfig(silo);
            const token = new ethers.Contract(c.token, TOKEN_ABI, rpc);
            const [symbol, dec, dep, bor, util, liq, tot] = await Promise.all([
              token.symbol(), token.decimals(),
              lens.getDepositAPR(silo), lens.getBorrowAPR(silo), lens.getUtilization(silo),
              lens.liquidity(silo), lens.totalDepositsWithInterest(silo),
            ]);
            return { silo, symbol: String(symbol).replace("\u20ae", "T"), dec: Number(dec), maxLtv: Number(c.maxLtv) / 1e18, dep, bor, util, liq, tot };
          }));
          sides.forEach((side, i) => {
            const other = sides[1 - i];
            const totalN = Number(ethers.formatUnits(side.tot, side.dec));
            if (totalN <= 0) return;
            const liqN = Number(ethers.formatUnits(side.liq, side.dec));
            const supplyApy = (Math.exp(Number(side.dep) / 1e18) - 1) * 100;
            const borrowApy = (Math.exp(Number(side.bor) / 1e18) - 1) * 100;
            siloRows.push({
              id: "silo-" + side.silo, protocol: "Silo", loan: side.symbol,
              collateral: other.symbol, collSymbol: other.symbol,
              lltv: other.maxLtv > 0 ? (other.maxLtv * 100).toFixed(0) + "%" : "-",
              supplyApy: supplyApy.toFixed(2) + "%", borrowApy: borrowApy.toFixed(2) + "%",
              supplyApyNum: supplyApy, borrowApyNum: borrowApy,
              liquidity: compact(liqN) + " " + side.symbol,
              utilization: (Number(side.util) / 1e16).toFixed(1) + "%",
              liqUsd: liqN, actionable: false,
            });
          });
        }));
        rows.push(...siloRows);
      } catch (e) { console.warn("silo rows", e); }
      const owner = who || wallet;
      if (owner) {
        try {
          const rpc3 = new ethers.JsonRpcProvider(EARN.rpc, EARN.id, { staticNetwork: true, batchMaxCount: 50 });
          const fmtN = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n < 1 ? 6 : 2 });
          await Promise.all(rows.map(async (row: any) => {
            try {
              if (row.protocol === "Euler" || row.protocol === "Fluid") {
                const v = new ethers.Contract(row.id.split("-")[1], [
                  "function balanceOf(address) view returns (uint256)",
                  "function convertToAssets(uint256) view returns (uint256)",
                  "function decimals() view returns (uint8)",
                ], rpc3);
                const shares = await v.balanceOf(owner);
                if (shares === 0n) return;
                const [assets, dec] = await Promise.all([v.convertToAssets(shares), v.decimals()]);
                row.position = "Lent " + fmtN(Number(ethers.formatUnits(assets, dec))) + " " + row.loan;
              } else if (row.protocol === "Compound") {
                const c = new ethers.Contract(row.id.split("-")[1], [
                  "function balanceOf(address) view returns (uint256)",
                  "function borrowBalanceOf(address) view returns (uint256)",
                  "function decimals() view returns (uint8)",
                ], rpc3);
                const [sup, bor, dec] = await Promise.all([c.balanceOf(owner), c.borrowBalanceOf(owner), c.decimals()]);
                const parts = [];
                if (sup > 0n) parts.push("Lent " + fmtN(Number(ethers.formatUnits(sup, dec))) + " " + row.loan);
                if (bor > 0n) parts.push("Borrowed " + fmtN(Number(ethers.formatUnits(bor, dec))) + " " + row.loan);
                if (parts.length) row.position = parts.join(" - ");
              }
            } catch {}
          }));
          const q = "{ userByAddress(address: \"" + owner + "\", chainId: " + EARN.id + ") { marketPositions { market { marketId loanAsset { symbol decimals } collateralAsset { symbol decimals } } state { supplyAssets borrowAssets collateral } } } }";
          const res = await fetch("https://api.morpho.org/graphql", {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ query: q }),
          });
          const json = await res.json();
          for (const p of json.data?.userByAddress?.marketPositions || []) {
            const row = rows.find((r: any) => r.id === p.market.marketId);
            if (!row || row.actionable) continue;
            const parts = [];
            const sup = Number(ethers.formatUnits(p.state.supplyAssets, p.market.loanAsset.decimals));
            const bor = Number(ethers.formatUnits(p.state.borrowAssets, p.market.loanAsset.decimals));
            const col = p.market.collateralAsset ? Number(ethers.formatUnits(p.state.collateral, p.market.collateralAsset.decimals)) : 0;
            if (sup > 0) parts.push("Lent " + fmtN(sup) + " " + row.loan);
            if (col > 0) parts.push("Collateral " + fmtN(col) + " " + row.collSymbol);
            if (bor > 0) parts.push("Borrowed " + fmtN(bor) + " " + row.loan);
            if (parts.length) row.position = parts.join(" - ");
          }
        } catch (e) { console.warn("lending positions", e); }
      }
      rows.sort((a: any, b: any) => b.supplyApyNum - a.supplyApyNum);
      setMarkets(rows);
    } catch (e) { console.warn("loadMarkets", e); }
    setScanning(false);
  }
  async function loadVaults(who?: string) {
    setScanning(true);
    try {
      const query = "{ vaults(first: 100, orderBy: TotalAssetsUsd, orderDirection: Desc, where: { chainId_in: [" + EARN.id + "] }) { items { address name listed asset { symbol decimals address } state { apy netApy totalAssetsUsd } } } }";
      const res = await fetch("https://api.morpho.org/graphql", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const json = await res.json();
      const usd = (n: number) => n >= 1e6 ? "$" + (n / 1e6).toFixed(2) + "M" : n >= 1e3 ? "$" + (n / 1e3).toFixed(1) + "K" : "$" + Math.round(n);
      const rows = (json.data?.vaults?.items || [])
        .filter((v: any) => v.listed && v.state && v.state.totalAssetsUsd > 10000 && (v.state.netApy ?? v.state.apy) < 1)
        .map((v: any) => ({
          id: v.address,
          protocol: "Morpho",
          name: v.name,
          asset: v.asset.symbol,
          assetAddress: v.asset.address,
          assetDecimals: v.asset.decimals,
          apy: ((v.state.netApy ?? v.state.apy) * 100).toFixed(2) + "%",
          tvl: usd(v.state.totalAssetsUsd),
          tvlUsd: v.state.totalAssetsUsd,
        }));
      try {
        const q2 = "{ vaultV2s(first: 50, where: { chainId_in: [" + EARN.id + "] }, orderBy: TotalAssetsUsd, orderDirection: Desc) { items { address name asset { symbol decimals address } totalAssetsUsd apy netApy } } }";
        const res2 = await fetch("https://api.morpho.org/graphql", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ query: q2 }),
        });
        const json2 = await res2.json();
        for (const v of json2.data?.vaultV2s?.items || []) {
          if (!v.totalAssetsUsd || v.totalAssetsUsd <= 10000) continue;
          if (rows.some((r: any) => r.name.toLowerCase() === v.name.toLowerCase() && r.asset === v.asset.symbol)) continue;
          rows.push({
            id: v.address, protocol: "Morpho", name: v.name,
            asset: v.asset.symbol, assetAddress: v.asset.address, assetDecimals: v.asset.decimals,
            apy: ((v.netApy ?? v.apy) * 100).toFixed(2) + "%",
            tvl: usd(v.totalAssetsUsd), tvlUsd: v.totalAssetsUsd,
          });
        }
      } catch (e) { console.warn("morpho v2 vaults", e); }
      try {
        const rpc = new ethers.JsonRpcProvider(EARN.rpc, EARN.id, { staticNetwork: true, batchMaxCount: 50 });
        if (EARN.id !== 42161) throw new Error("skip");
        const EULER_EARN = "0xe4783824593a50Bfe9dc873204CEc171ebC62dE0";
        const earn = new ethers.Contract(EULER_EARN, [
          "function withdrawQueueLength() view returns (uint256)",
          "function withdrawQueue(uint256) view returns (address)",
          "function totalAssets() view returns (uint256)",
          "function asset() view returns (address)",
        ], rpc);
        const [totalRaw, assetAddr, qLen] = await Promise.all([earn.totalAssets(), earn.asset(), earn.withdrawQueueLength()]);
        const total = Number(ethers.formatUnits(totalRaw, 6));
        let weighted = 0;
        await Promise.all(Array.from({ length: Number(qLen) }, (_, i) => i).map(async (i) => {
          const strat = await earn.withdrawQueue(i);
          const v = new ethers.Contract(strat, [
            "function balanceOf(address) view returns (uint256)",
            "function convertToAssets(uint256) view returns (uint256)",
            "function totalAssets() view returns (uint256)",
            "function totalBorrows() view returns (uint256)",
            "function interestRate() view returns (uint256)",
            "function interestFee() view returns (uint16)",
          ], rpc);
          const shares = await v.balanceOf(EULER_EARN);
          if (shares === 0n) return;
          const [allocRaw, taRaw, tbRaw, ir, fee] = await Promise.all([
            v.convertToAssets(shares), v.totalAssets(), v.totalBorrows(), v.interestRate(), v.interestFee()]);
          const alloc = Number(ethers.formatUnits(allocRaw, 6));
          const ta = Number(ethers.formatUnits(taRaw, 6));
          const tb = Number(ethers.formatUnits(tbRaw, 6));
          const util = ta > 0 ? tb / ta : 0;
          const borrowApy = (Math.exp(Number(ir) / 1e27 * 31536000) - 1) * 100;
          weighted += alloc * borrowApy * util * (1 - Number(fee) / 10000);
        }));
        const apyNum = total > 0 ? weighted / total : 0;
        rows.push({
          id: EULER_EARN, protocol: "Euler Earn", name: "Euler Earn USDC",
          asset: "USDC", assetAddress: assetAddr, assetDecimals: 6,
          apy: apyNum.toFixed(2) + "%", tvl: usd(total), tvlUsd: total,
        });
      } catch (e) { console.warn("euler earn row", e); }
      const owner = who || wallet;
      if (owner) {
        try {
          const rpc2 = new ethers.JsonRpcProvider(EARN.rpc, EARN.id, { staticNetwork: true, batchMaxCount: 50 });
          await Promise.all(rows.map(async (row: any) => {
            try {
              const v = new ethers.Contract(row.id, [
                "function balanceOf(address) view returns (uint256)",
                "function convertToAssets(uint256) view returns (uint256)",
              ], rpc2);
              const shares = await v.balanceOf(owner);
              if (shares === 0n) return;
              const assets = await v.convertToAssets(shares);
              const n = Number(ethers.formatUnits(assets, row.assetDecimals));
              row.position = n.toLocaleString("en-US", { maximumFractionDigits: n < 1 ? 6 : 2 }) + " " + row.asset;
            } catch {}
          }));
        } catch (e) { console.warn("vault positions", e); }
      }
      rows.sort((a: any, b: any) => b.tvlUsd - a.tvlUsd);
      setVaults(rows);
    } catch (e) { console.error("loadVaults", e); }
    setScanning(false);
  }
  useEffect(() => {
    if (tab === "lending") { loadMarkets(); if (wallet) loadLending(wallet); }
    if (tab === "vaults") loadVaults();
  }, [tab, wallet]);

  async function authorize() {
    setBusy("authorize");
    try {
      const s = await signer();
      const morpho = new ethers.Contract(MORPHO, MORPHO_ABI, s);
      setStatus("Authorizing Morpho adapter...");
      await (await morpho.setAuthorization(MORPHO_ADAPTER, true)).wait();
      setStatus("Adapter authorized. Borrow and withdraw are enabled.");
      await loadLending(wallet);
    } catch (e: any) { setStatus(e?.shortMessage || e?.message || "Authorization failed"); }
    setBusy("");
  }

  async function doLend(action: string) {
    if (!lend) return;
    const raw = (amounts[action] || "").replace(/,/g, "").trim();
    const isColl = action === "supplyCollateral" || action === "withdrawCollateral";
    const dec = isColl ? lend.collDec : lend.loanDec;
    const isMax = raw.toLowerCase() === "max";
    if (!isMax && (!raw || Number(raw) <= 0)) { setStatus("Enter an amount first."); return; }
    setBusy(action);
    try {
      const s = await signer();
      const isAave = selectedMarket?.protocol === "Aave";
      const adapterAddr = isAave ? AAVE_ADAPTER : MORPHO_ADAPTER;
      const adapter = new ethers.Contract(adapterAddr, ADAPTER_ABI, s);
      const amount = isMax ? ethers.MaxUint256 : ethers.parseUnits(raw, dec);
      const need = isMax ? ethers.MaxUint256 : amount;
      const approveTo = async (tokenAddr: string) => {
        const token = new ethers.Contract(tokenAddr, TOKEN_ABI, s);
        const allowance: bigint = await token.allowance(wallet, adapterAddr);
        if (allowance < need) {
          setStatus("Approving token to " + (isAave ? "Aave" : "Morpho") + " adapter...");
          await (await token.approve(adapterAddr, need)).wait();
        }
      };
      if (action === "supply" || action === "supplyCollateral" || action === "repay") {
        await approveTo(isAave ? (isColl ? selectedMarket.testnetCollAsset : selectedMarket.testnetAsset) : (isColl ? MARKET.collateralToken : MARKET.loanToken));
      }
      if (isAave && (action === "withdraw" || action === "withdrawCollateral")) {
        await approveTo(action === "withdraw" ? (lend as any).aUsdc : (lend as any).aWeth);
      }
      if (isAave && action === "borrow") {
        const debt = new ethers.Contract((lend as any).varDebt, DEBT_ABI, s);
        const allowance: bigint = await debt.borrowAllowance(wallet, adapterAddr);
        if (allowance < need) {
          setStatus("Approving borrow delegation to Aave adapter...");
          await (await debt.approveDelegation(adapterAddr, need)).wait();
        }
      }
      setStatus("Submitting " + action + "...");
      const data = isAave
        ? ethers.AbiCoder.defaultAbiCoder().encode(["address"], [isColl ? selectedMarket.testnetCollAsset : selectedMarket.testnetAsset])
        : MARKET_DATA;
      const tx = await adapter[action](data, amount, wallet, isAave ? { gasLimit: 600000 } : {});
      setStatus("Submitted: " + tx.hash);
      await tx.wait();
      setStatus(action + " done.");
      setAmounts((prev) => ({ ...prev, [action]: "" }));
      await loadLending(wallet, selectedMarket?.protocol, selectedMarket);
    } catch (e: any) { setStatus(e?.shortMessage || e?.message || action + " failed"); }
    setBusy("");
  }
  const STABLE_LOANS = ["USDC", "USDT", "USDT0", "USDG", "DAI", "GHO", "USDS", "PYUSD", "USDC.e"];
  const visibleMarkets = markets
    .filter((r) => protoFilter === "All" || r.protocol === protoFilter)
    .filter((r) => r.actionable || !STABLE_LOANS.includes(r.loan) || (r.liqUsd ?? 0) >= 1000)
    .slice()
    .sort((a, b) => (sortKey === "supply" ? b.supplyApyNum - a.supplyApyNum : b.borrowApyNum - a.borrowApyNum));
  const tabBtn = (active: boolean): React.CSSProperties => ({ padding: "10px 22px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 14, fontWeight: 800, fontFamily: FONT, background: active ? "var(--accent)" : "transparent", color: active ? "#fff" : "var(--muted)" });

  return (
    <div style={PAGE}>
      <div style={CONTAINER}>
        <div style={{ padding: "36px 0 8px" }}>
          <h1 style={HERO_TITLE}>Earn From Your<br />Positions in <span style={{ color: "var(--accent)" }}>One Place.</span></h1>
          <p style={HERO_DESC}>Claim LP fees, supply to lending markets, and deposit into vaults. Every action runs through the bundler, so claims can compound in a single transaction.</p>
        </div>
        <div style={{ maxWidth: 860, margin: "0 auto" }}>
          <div style={{ marginTop: 24, display: "inline-flex", gap: 4, padding: 4, borderRadius: 999, background: "var(--surface)", border: "1px solid var(--border)" }}>
            <button onClick={() => { setTab("lp"); setStatus(""); }} style={tabBtn(tab === "lp")}>LP Fees</button>
            <button onClick={() => { setTab("lending"); setStatus(""); }} style={tabBtn(tab === "lending")}>Lending</button>
            <button onClick={() => { setTab("vaults"); setStatus(""); }} style={tabBtn(tab === "vaults")}>Vaults</button>
          </div>

          {!wallet ? (
            <div><button onClick={connect} disabled={loading} style={{ ...BTN_PRIMARY, marginTop: 24 }}>{loading ? "Connecting..." : "Connect Wallet"}</button></div>
          ) : (
            <div style={{ marginTop: 24, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 13, fontWeight: 700, padding: "10px 16px", borderRadius: 999, background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)" }}>{wallet.slice(0, 6)}...{wallet.slice(-4)}</span>
              <button onClick={() => { setStatus(""); if (tab === "lp") load(wallet); else if (tab === "lending") { loadMarkets(); if (wallet) loadLending(wallet, selectedMarket?.protocol, selectedMarket); } else loadVaults(); }} disabled={loading || scanning} style={BTN_OUTLINE}>{loading || scanning ? "Scanning..." : "Refresh"}</button>
            </div>
          )}

          {status && <div style={{ marginTop: 20, fontSize: 14, padding: "14px 18px", borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)", lineHeight: 1.6, wordBreak: "break-all" }}>{status}</div>}

          {tab === "lp" && wallet && (
            <div style={{ marginTop: 20, display: "grid", gap: 12 }}>
              {positions.map((p) => (
                <div key={p.venue + p.tokenId} style={{ ...CARD, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800 }}>{p.symbol0}/{p.symbol1} <span style={{ color: "var(--muted)", fontWeight: 700 }}>#{p.tokenId} - fee {p.fee / 10000}% - {p.venue}</span></div>
                    <div style={{ marginTop: 6, fontSize: 13.5, color: "var(--muted)" }}>Claimable: <span style={{ color: "var(--text)", fontWeight: 700 }}>{p.fee0} {p.symbol0} + {p.fee1} {p.symbol1}</span></div>
                  </div>
                  {p.claimable ? (
                    <button onClick={() => claim(p)} disabled={!p.hasFees || claiming === p.venue + p.tokenId} style={{ ...BTN_PRIMARY, padding: "12px 26px", fontSize: 14, opacity: !p.hasFees ? 0.4 : 1 }}>
                      {claiming === p.venue + p.tokenId ? "Claiming..." : "Claim Fees"}
                    </button>
                  ) : (
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--muted)" }}>Mainnet preview</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === "lending" && !selectedMarket && (
            <div style={{ marginTop: 20 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
                {["All", ...Array.from(new Set(markets.map((r) => r.protocol)))].map((name) => (
                  <button key={name} onClick={() => setProtoFilter(name)} style={{ padding: "8px 18px", borderRadius: 999, border: "1px solid var(--border)", cursor: "pointer", fontSize: 13, fontWeight: 800, fontFamily: FONT, background: protoFilter === name ? "var(--accent)" : "transparent", color: protoFilter === name ? "#fff" : "var(--muted)" }}>{name}</button>
                ))}
              </div>
            <div style={{ ...CARD, padding: 0, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "2.2fr 0.85fr 0.55fr 0.95fr 0.95fr 0.95fr 0.95fr 1fr", gap: 12, padding: "16px 22px", fontSize: 12, fontWeight: 800, letterSpacing: 0.6, color: "var(--muted)", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                <span>MARKET</span><span>PROTOCOL</span><span>LLTV</span>
                <span onClick={() => setSortKey("supply")} style={{ cursor: "pointer", color: sortKey === "supply" ? "var(--accent)" : "var(--muted)" }}>SUPPLY APY{sortKey === "supply" ? " \u2193" : ""}</span>
                <span onClick={() => setSortKey("borrow")} style={{ cursor: "pointer", color: sortKey === "borrow" ? "var(--accent)" : "var(--muted)" }}>BORROW APY{sortKey === "borrow" ? " \u2193" : ""}</span>
                <span>LIQUIDITY</span><span>UTILIZATION</span><span>YOUR POSITION</span>
              </div>
              {visibleMarkets.map((row) => (
                <div key={row.id} onClick={() => { setSelectedMarket(row); setStatus(""); if (wallet) loadLending(wallet, row.protocol, row); }}
                  style={{ display: "grid", gridTemplateColumns: "2.2fr 0.85fr 0.55fr 0.95fr 0.95fr 0.95fr 0.95fr 1fr", gap: 12, padding: "20px 22px", alignItems: "center", cursor: "pointer", fontSize: 14.5 }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(var(--accent-rgb),0.06)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                  <span title={row.loan + " / " + row.collateral} style={{ fontWeight: 800, fontSize: 16, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{cleanSym(row.loan)} <span style={{ color: "var(--muted)", fontWeight: 700 }}>/ {cleanSym(row.collateral)}</span></span>
                  <span style={{ color: "var(--accent)", fontWeight: 700 }}>{row.protocol}</span>
                  <span>{row.lltv}</span>
                  <span style={{ color: "#3DD68C", fontWeight: 800 }}>{row.supplyApy || "..."}</span>
                  <span style={{ fontWeight: 700 }}>{row.borrowApy || "..."}</span>
                  <span style={{ whiteSpace: "nowrap" }}>{row.liquidity || "..."}</span>
                  <span>{row.utilization || "..."}</span>
                  <span style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.5 }}>
                    {!row.actionable ? (row.position || "-") : !wallet ? "Connect wallet" : (() => {
                        const pos = row.protocol === "Aave" ? aavePos : lend;
                        if (!pos) return "...";
                        return (pos.supply !== "0" || pos.collateral !== "0" || pos.borrow !== "0")
                          ? [pos.supply !== "0" ? "Lent " + pos.supply + " " + row.loan : "", pos.collateral !== "0" ? "Collateral " + pos.collateral + " " + row.collSymbol : "", pos.borrow !== "0" ? "Borrowed " + pos.borrow + " " + row.loan : ""].filter(Boolean).join(" - ") + " (testnet)"
                          : "-";
                      })()}
                  </span>
                </div>
              ))}
            </div>
            </div>
          )}
          {tab === "lending" && selectedMarket && (
            <div style={{ marginTop: 20, display: "grid", gap: 14 }}>
              <button onClick={() => setSelectedMarket(null)} style={{ ...BTN_OUTLINE, justifySelf: "start", padding: "9px 18px", fontSize: 13 }}>Back to Markets</button>
              <div style={{ ...CARD, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
                <div>
                  <div style={{ fontSize: 19, fontWeight: 800 }}>{cleanSym(selectedMarket.loan)} <span style={{ color: "var(--muted)" }}>/ {cleanSym(selectedMarket.collateral)}</span> <span style={{ fontSize: 13, color: "var(--accent)", fontWeight: 700 }}>{selectedMarket.protocol} - LLTV {selectedMarket.lltv}</span></div>
                  <div style={{ marginTop: 10, display: "flex", gap: 24, flexWrap: "wrap", fontSize: 13.5, color: "var(--muted)" }}>
                    <span>Supply APY <b style={{ color: "#3DD68C" }}>{selectedMarket.supplyApy}</b></span>
                    <span>Borrow APY <b style={{ color: "var(--text)" }}>{selectedMarket.borrowApy}</b></span>
                    <span>Liquidity <b style={{ color: "var(--text)" }}>{selectedMarket.liquidity}</b></span>
                    <span>Utilization <b style={{ color: "var(--text)" }}>{selectedMarket.utilization}</b></span>
                    
                  </div>
                  {lend && (
                    <div style={{ marginTop: 8, display: "flex", gap: 24, flexWrap: "wrap", fontSize: 13.5, color: "var(--muted)" }}>
                      <span>Lent <b style={{ color: "var(--text)" }}>{lend.supply} {selectedMarket.loan}</b></span>
                      <span>Collateral <b style={{ color: "var(--text)" }}>{lend.collateral} {selectedMarket.collSymbol}</b></span>
                      <span>Borrowed <b style={{ color: "var(--text)" }}>{lend.borrow} {selectedMarket.loan}</b></span>
                    </div>
                  )}
                </div>
                {lend && !lend.authorized && (
                  <button onClick={authorize} disabled={busy === "authorize"} style={{ ...BTN_PRIMARY, padding: "12px 24px", fontSize: 14 }}>
                    {busy === "authorize" ? "Authorizing..." : "Enable Borrow / Withdraw"}
                  </button>
                )}
              </div>
              {selectedMarket.actionable === false ? (
                <div style={{ ...CARD, color: "var(--muted)", fontSize: 14 }}>Mainnet market data. Actions open for this market at mainnet launch.</div>
              ) : !wallet ? (
                <div style={{ ...CARD, color: "var(--muted)", fontSize: 14 }}>Connect your wallet to supply or borrow in this market.</div>
              ) : !lend ? (
                <div style={{ ...CARD, color: "var(--muted)", fontSize: 14 }}>Loading position...</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 14 }}>
                  <div style={CARD}>
                    <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 999, background: "var(--surface)", border: "1px solid var(--border)" }}>
                      {(["supply", "withdraw"] as const).map((mode) => (
                        <button key={mode} onClick={() => setSupplyMode(mode)} style={{ flex: 1, padding: "9px 0", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 13.5, fontWeight: 800, fontFamily: FONT, background: supplyMode === mode ? "var(--accent)" : "transparent", color: supplyMode === mode ? "#fff" : "var(--muted)" }}>
                          {mode === "supply" ? "Lend" : "Withdraw"}
                        </button>
                      ))}
                    </div>
                    <div style={{ marginTop: 18, fontSize: 13, color: "var(--muted)" }}>{supplyMode === "supply" ? "Wallet balance" : "Lent"}: <b style={{ color: "var(--text)" }}>{supplyMode === "supply" ? lend.loanBal : lend.supply} {selectedMarket.loan}</b></div>
                    <div style={{ marginTop: 10, display: "flex", gap: 10 }}>
                      <input value={amounts[supplyMode] || ""} onChange={(e) => setAmounts((prev) => ({ ...prev, [supplyMode]: e.target.value.replace(/[^0-9.]/g, "") }))} placeholder={"0.0 " + selectedMarket.loan} style={{ ...INPUT, flex: 1, padding: "13px 15px", fontSize: 15, borderRadius: 14 }} />
                      <button onClick={() => setAmounts((prev) => ({ ...prev, [supplyMode]: (supplyMode === "supply" ? lend.loanBal : lend.supply).replace(/,/g, "") }))} style={{ ...BTN_OUTLINE, padding: "0 18px", fontSize: 13 }}>MAX</button>
                    </div>
                    <button onClick={() => doLend(supplyMode)} disabled={!!busy} style={{ ...BTN_PRIMARY, width: "100%", marginTop: 14, padding: "14px 0", fontSize: 15, opacity: busy ? 0.5 : 1 }}>
                      {busy === supplyMode ? "Working..." : supplyMode === "supply" ? "Lend " + selectedMarket.loan : "Withdraw " + selectedMarket.loan}
                    </button>
                  </div>
                  <div style={CARD}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, padding: 4, borderRadius: 18, background: "var(--surface)", border: "1px solid var(--border)" }}>
                      {([["supplyCollateral", "Add Collateral"], ["borrow", "Borrow"], ["repay", "Repay"], ["withdrawCollateral", "Remove Collateral"]] as const).map(([mode, label]) => (
                        <button key={mode} onClick={() => setBorrowMode(mode)} style={{ padding: "9px 0", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 800, fontFamily: FONT, background: borrowMode === mode ? "var(--accent)" : "transparent", color: borrowMode === mode ? "#fff" : "var(--muted)" }}>
                          {label}
                        </button>
                      ))}
                    </div>
                    <div style={{ marginTop: 18, fontSize: 13, color: "var(--muted)" }}>
                      {borrowMode === "supplyCollateral" && <>Wallet balance: <b style={{ color: "var(--text)" }}>{lend.collBal} {selectedMarket.collSymbol}</b></>}
                      {borrowMode === "borrow" && <>Collateral: <b style={{ color: "var(--text)" }}>{lend.collateral} {selectedMarket.collSymbol}</b> - Borrowed: <b style={{ color: "var(--text)" }}>{lend.borrow} {selectedMarket.loan}</b> - Max borrow: <b style={{ color: "var(--text)" }}>{lend.maxBorrow || "0"} {selectedMarket.loan}</b></>}
                      {borrowMode === "repay" && <>Borrowed: <b style={{ color: "var(--text)" }}>{lend.borrow} {selectedMarket.loan}</b> - Wallet: <b style={{ color: "var(--text)" }}>{lend.loanBal} {selectedMarket.loan}</b></>}
                      {borrowMode === "withdrawCollateral" && <>Collateral: <b style={{ color: "var(--text)" }}>{lend.collateral} {selectedMarket.collSymbol}</b></>}
                    </div>
                    <div style={{ marginTop: 10, display: "flex", gap: 10 }}>
                      <input value={amounts[borrowMode] || ""} onChange={(e) => setAmounts((prev) => ({ ...prev, [borrowMode]: e.target.value.replace(/[^0-9.]/g, "") }))} placeholder={borrowMode === "supplyCollateral" || borrowMode === "withdrawCollateral" ? "0.0 " + selectedMarket.collSymbol : "0.0 " + selectedMarket.loan} style={{ ...INPUT, flex: 1, padding: "13px 15px", fontSize: 15, borderRadius: 14 }} />
                      <button onClick={() => setAmounts((prev) => ({ ...prev, [borrowMode]: (borrowMode === "supplyCollateral" ? lend.collBal : borrowMode === "borrow" ? (lend.maxBorrow || "0") : borrowMode === "repay" ? lend.borrow : lend.collateral).replace(/,/g, "") }))} style={{ ...BTN_OUTLINE, padding: "0 18px", fontSize: 13 }}>MAX</button>
                    </div>
                    {borrowMode === "borrow" && Number(amounts.borrow || 0) > Number((lend.maxBorrow || "0").replace(/,/g, "")) && (
                      <div style={{ marginTop: 10, fontSize: 13, color: "#FF6B6B" }}>Amount exceeds max borrow at {selectedMarket.lltv} LLTV.</div>
                    )}
                    <button onClick={() => doLend(borrowMode)} disabled={!!busy || (borrowMode === "borrow" && Number(amounts.borrow || 0) > Number((lend.maxBorrow || "0").replace(/,/g, "")))} style={{ ...BTN_PRIMARY, width: "100%", marginTop: 14, padding: "14px 0", fontSize: 15, opacity: busy ? 0.5 : 1 }}>
                      {busy === borrowMode ? "Working..." : borrowMode === "supplyCollateral" ? "Supply Collateral" : borrowMode === "borrow" ? "Borrow " + selectedMarket.loan : borrowMode === "repay" ? "Repay " + selectedMarket.loan : "Withdraw Collateral"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          {tab === "vaults" && !selectedVault && (
            <div style={{ ...CARD, marginTop: 20, padding: 0, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "2.4fr 1fr 0.8fr 1fr 1fr 1.3fr", gap: 12, padding: "16px 22px", fontSize: 12, fontWeight: 800, letterSpacing: 0.6, color: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                <span>VAULT</span><span>PROTOCOL</span><span>ASSET</span><span>APY</span><span>TVL</span><span>YOUR POSITION</span>
              </div>
              {vaults.length === 0 && (
                <div style={{ padding: "20px 22px", color: "var(--muted)", fontSize: 14 }}>Loading vaults...</div>
              )}
              {vaults.map((row) => (
                <div key={row.id} onClick={() => setSelectedVault(row)}
                  style={{ display: "grid", gridTemplateColumns: "2.4fr 1fr 0.8fr 1fr 1fr 1.3fr", gap: 12, padding: "20px 22px", alignItems: "center", cursor: "pointer", fontSize: 14.5 }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(var(--accent-rgb),0.06)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                  <span style={{ fontWeight: 800, fontSize: 15.5 }}>{row.name}</span>
                  <span style={{ color: "var(--accent)", fontWeight: 700 }}>{row.protocol}</span>
                  <span>{row.asset}</span>
                  <span style={{ color: "#3DD68C", fontWeight: 800 }}>{row.apy}</span>
                  <span>{row.tvl}</span>
                  <span style={{ fontSize: 13, fontWeight: row.position ? 800 : 400, color: row.position ? "var(--text)" : "var(--muted)" }}>{row.position || "-"}</span>
                </div>
              ))}
            </div>
          )}
          {tab === "vaults" && selectedVault && (
            <div style={{ marginTop: 20, display: "grid", gap: 14 }}>
              <button onClick={() => setSelectedVault(null)} style={{ ...BTN_OUTLINE, justifySelf: "start", padding: "9px 18px", fontSize: 13 }}>Back to Vaults</button>
              <div style={CARD}>
                <div style={{ fontSize: 19, fontWeight: 800 }}>{selectedVault.name} <span style={{ fontSize: 13, color: "var(--accent)", fontWeight: 700 }}>{selectedVault.protocol}</span></div>
                <div style={{ marginTop: 10, display: "flex", gap: 24, flexWrap: "wrap", fontSize: 13.5, color: "var(--muted)" }}>
                  <span>Asset <b style={{ color: "var(--text)" }}>{selectedVault.asset}</b></span>
                  <span>APY <b style={{ color: "#3DD68C" }}>{selectedVault.apy}</b></span>
                  <span>TVL <b style={{ color: "var(--text)" }}>{selectedVault.tvl}</b></span>
                </div>
                <div style={{ marginTop: 14, fontSize: 13.5, color: "var(--muted)", lineHeight: 1.65 }}>
                  Deposits run through the bundler as a single ERC-4626 vault action. Vault data is live from Arbitrum One, deposit and withdraw open at mainnet launch.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

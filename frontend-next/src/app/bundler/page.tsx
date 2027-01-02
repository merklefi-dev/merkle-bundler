"use client";
"use client";

declare global {
  interface Window {
    ethereum?: any;
  }
}

import { useState, useEffect, useRef } from "react";
import { CONTRACTS } from "../../lib/contracts";
import { USDC_ADDRESS, WETH_ADDRESS } from "../../lib/chain";
import { USDC_DECIMALS } from "../../lib/chain";
import { CHAIN, CHAIN_ID, EXPLORER } from "../../lib/chain";
import { ethers } from "ethers";
import { makeProvider, rpcSend } from "../../lib/rpc";
import { getLocalWallet, getActiveLocalWalletAddress, signAuthorization } from "../../lib/merkleWallet";
import { FONT, CONTAINER, HERO_TITLE, HERO_DESC, CARD, INPUT, LABEL, BTN_OUTLINE } from "../../lib/ui";

const BUNDLER = CONTRACTS.bundler;
const FACTORY = CONTRACTS.tokenFactory;

const WETH = WETH_ADDRESS;
const NEW_TOKEN = "0x0000000000000000000000000000000000000001";
const USDC = USDC_ADDRESS;
const NVDAX = CONTRACTS.nvdax;
const MUSDT = CHAIN_ID === 421614 ? "0x199A6621F2AfA79024d15c7E9119bB1C04593bC2" : "";

const KNOWN_TOKENS = [WETH, USDC, NVDAX, ...(MUSDT ? [MUSDT] : [])];
const PINNED = new Set([WETH.toLowerCase(), USDC.toLowerCase(), NVDAX.toLowerCase(), ...(MUSDT ? [MUSDT.toLowerCase()] : [])]);
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const SLIPPAGE_OPTIONS = ["0.1", "0.3", "0.5", "1"];

const ADAPTERS = {
  UniswapV3: CONTRACTS.uniAdapter,
  CamelotV3: CHAIN_ID === 421614 ? "0x01b5a1cD1c95a7A0c1A23d69F8d28Cb6262635A9" : ZERO_ADDRESS,
  CamelotV2: CHAIN_ID === 421614 ? "0xDAB6e916d56A1E10AC00F5b49bDABc127993fc86" : ZERO_ADDRESS,
  PancakeV3: CHAIN_ID === 421614 ? "0xf8f2aBE70F1358f5A4a43559696599c1B9267806" : ZERO_ADDRESS,
  SushiV3: CHAIN_ID === 421614 ? "0x16672cAA148BAf917c8ccF2A403A18049CF87193" : ZERO_ADDRESS,
  UniswapV4: ZERO_ADDRESS,
  Aero: ZERO_ADDRESS,
  Ramses: ZERO_ADDRESS,
  Metric: ZERO_ADDRESS,
  Giga: ZERO_ADDRESS,
  Alandale: ZERO_ADDRESS,
  Fables: ZERO_ADDRESS,
  Up: ZERO_ADDRESS,
  Fluid: ZERO_ADDRESS,
  Curve: ZERO_ADDRESS,
} as const;

const UNI_QUOTER = CONTRACTS.uniQuoter;
const CAMELOT_V3_QUOTER = "0xe49ef2F48539EA7498605CC1B3a242042cb5FC83";
const CAMELOT_V2_ROUTER = "0xCf4062Ee235BbeB4C7c0336ada689ed1c17547b6";
const FEE_TIERS = [100, 500, 2500, 3000, 10000];

type DexKey = keyof typeof ADAPTERS;

const DEX_OPTIONS: { label: string; key: DexKey | "AUTO" | ""; mainnet?: boolean }[] = [
  { label: "Auto (Best Route)", key: "AUTO" },
  { label: "Uniswap V3", key: "UniswapV3" },
  { label: "Camelot V3", key: "CamelotV3" },
  { label: "Camelot V2", key: "CamelotV2" },
  { label: "PancakeSwap V3", key: "PancakeV3" },
  { label: "SushiSwap V3", key: "SushiV3" },
  { label: "Uniswap V4", key: "UniswapV4", mainnet: true },
  { label: "Aerodrome", key: "Aero", mainnet: true },
  { label: "Ramses", key: "Ramses", mainnet: true },
  { label: "Metric", key: "Metric", mainnet: true },
  { label: "Giga", key: "Giga", mainnet: true },
  { label: "Alandale", key: "Alandale", mainnet: true },
  { label: "Fables", key: "Fables", mainnet: true },
  { label: "Up", key: "Up", mainnet: true },
  { label: "Fluid", key: "Fluid", mainnet: true },
  { label: "Curve", key: "Curve", mainnet: true },
];

const DEX_BY_CHAIN: Record<number, DexKey[]> = {
  421614: ["UniswapV3", "UniswapV4", "CamelotV3", "CamelotV2", "PancakeV3", "SushiV3", "Fluid", "Curve"],
  42161: ["UniswapV3", "UniswapV4", "CamelotV3", "CamelotV2", "PancakeV3", "SushiV3", "Fluid", "Curve"],
  84532: ["UniswapV3", "UniswapV4", "Aero", "PancakeV3", "SushiV3", "Fluid", "Curve"],
  8453: ["UniswapV3", "UniswapV4", "Aero", "PancakeV3", "SushiV3", "Fluid", "Curve"],
  46630: ["UniswapV3", "UniswapV4", "Aero", "Ramses", "Metric", "Giga", "Alandale", "Fables", "Up", "Fluid"],
  4663: ["UniswapV3", "UniswapV4", "Aero", "Ramses", "Metric", "Giga", "Alandale", "Fables", "Up", "Fluid"],
};
const CHAIN_DEXES: DexKey[] = DEX_BY_CHAIN[CHAIN_ID] || ["UniswapV3"];
const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function name() view returns (string)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
];

const QUOTER_V2_ABI = [
  "function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96) params) view returns (uint256 amountOut,uint160 sqrtPriceX96After,uint32 initializedTicksCrossed,uint256 gasEstimate)",
];

const CAMELOT_V2_ROUTER_ABI = [
  "function getAmountsOut(uint256 amountIn, address[] memory path) view returns (uint256[] memory amounts)",
];

const PM_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function tokenOfOwnerByIndex(address,uint256) view returns (uint256)",
  "function positions(uint256) view returns (uint96,address,address,address,uint24,int24,int24,uint128,uint256,uint256,uint128,uint128)",
  "function approve(address,uint256)",
  "function getApproved(uint256) view returns (address)",
  "function isApprovedForAll(address,address) view returns (bool)",
  "function decreaseLiquidity((uint256 tokenId,uint128 liquidity,uint256 amount0Min,uint256 amount1Min,uint256 deadline) params) returns (uint256 amount0,uint256 amount1)",
];
const ADAPTER_PM_ABI = ["function positionManager() view returns (address)"];
const CAMELOT_PM_ABI = ["function balanceOf(address) view returns (uint256)", "function tokenOfOwnerByIndex(address,uint256) view returns (uint256)", "function positions(uint256) view returns (uint96,address,address,address,int24,int24,uint128,uint256,uint256,uint128,uint128)", "function decreaseLiquidity((uint256 tokenId,uint128 liquidity,uint256 amount0Min,uint256 amount1Min,uint256 deadline) params) returns (uint256 amount0,uint256 amount1)"];
const VAULT_ABI = ["function asset() view returns (address)", "function decimals() view returns (uint8)", "function symbol() view returns (string)", "function balanceOf(address) view returns (uint256)", "function convertToAssets(uint256) view returns (uint256)", "function convertToShares(uint256) view returns (uint256)", "function totalAssets() view returns (uint256)", "function name() view returns (string)", "function totalSupply() view returns (uint256)"]; const MOCK_VAULT = CONTRACTS.mockVault; const PAYMASTER_LEGACY = CONTRACTS.paymasterLegacy; const ENTRYPOINT_V06 = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789"; const SMART_ACCOUNT_FACTORY = "0xee11FA48793afBfCCcd2F3a2455DC0846E7fF5c7"; const SMART_ACCOUNT_SALT = 2;

const VAULT_CATALOG: { address: string; name: string; protocol: string; asset: string; apr: string | null }[] = [
  { address: MOCK_VAULT, name: "mvUSDC Vault", protocol: "MerkleFi Testnet", asset: "USDC", apr: null },
];

const BUNDLER_ABI = [
  "function executeActions((uint8 actionType,address adapter,address tokenA,address tokenB,address to,uint256 amountA,uint256 amountB,uint256 deadline,bytes data)[] actions,bool atomic,address referrer,uint256 estimatedGasFee) payable",
  "function executeActionsWithTip((uint8 actionType,address adapter,address tokenA,address tokenB,address to,uint256 amountA,uint256 amountB,uint256 deadline,bytes data)[] actions,bool atomic,address referrer,uint256 userTip,uint256 estimatedGasFee) payable",
  "function previewBundleCost(uint256 actionCount,uint256 estimatedGasFee,uint256 createTokenCount) view returns (uint256 tip,uint256 factoryFees,uint256 total)",
];



const INPUT_STYLE = { ...INPUT, background: "var(--bg)", color: "var(--text)", border: "1px solid var(--surface-2)" };

const TOKEN_LOGOS: Record<string, string> = {
  ETH: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png",
  WETH: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2/logo.png",
  USDC: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png",
  USDT: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xdAC17F958D2ee523a2206206994597C13D831ec7/logo.png",
  MUSDT: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xdAC17F958D2ee523a2206206994597C13D831ec7/logo.png",
  DAI: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x6B175474E89094C44Da98b954EedeAC495271d0F/logo.png",
  WBTC: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599/logo.png",
  LINK: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x514910771AF9a656af840dff83E8264EcF986CA/logo.png",
  ARB: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/assets/0x912CE59144191C1204E64559FE8253a0e49E6548/logo.png",
};
const CARD_STYLE = { ...CARD, background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "none", color: "var(--text)", padding: 20, borderRadius: 16 };

const BUTTON_OUTLINE = { ...BTN_OUTLINE, background: "var(--surface)", color: "var(--text)", border: "1px solid var(--surface-2)" };

const LABEL_STYLE = { ...LABEL, color: "var(--muted)" };

type TokenInfo = { address: string; symbol: string; decimals: number; balance: string; raw: bigint };
type ActionKind = "SEND" | "SWAP" | "ADD_LIQUIDITY" | "REMOVE_LIQUIDITY" | "WRAP" | "UNWRAP" | "CREATE_POOL" | "DEPOSIT_VAULT" | "WITHDRAW_VAULT" | "CREATE_TOKEN";
type Action = { id: number; kind: ActionKind; token: string; tokenTo: string; amount: string; amountB: string; to: string; dex: DexKey | "AUTO" | "ALL" | ""; slippage: string; fee: string; tokenName: string; tokenSymbol: string; vault: string; positionId: string; poolAmountA?: string; poolAmountB?: string; tokenDecimals?: string; mintable?: boolean; logoURI?: string; advOpen?: boolean; launchPool?: boolean; launchPair?: string; launchPct?: string; launchAmount?: string; launchFee?: string };
type LpPosition = { dex?: string; tokenId: string; token0: string; token1: string; fee: number; liquidity: string; label: string; symbol0?: string; symbol1?: string; amount0?: string; amount1?: string; raw0?: string; raw1?: string; valueUsd?: number };
type SwapQuote = { loading: boolean; quote: string; minOut: string; error: string };
type RouteQuote = { dex: DexKey; fee: number; quoteRaw: bigint; quote: string; minOut: string; minOutRaw: bigint; autoSlippage: string; autoSlipBps: number; impact: number };

const ACTION_LIST: { kind: ActionKind; label: string }[] = [
  { kind: "SEND", label: "Send" },
  { kind: "SWAP", label: "Swap" },
  { kind: "ADD_LIQUIDITY", label: "Add Liquidity" },
  { kind: "REMOVE_LIQUIDITY", label: "Remove Liquidity" },
  { kind: "WRAP", label: "Wrap" },
  { kind: "UNWRAP", label: "Unwrap" },
  { kind: "CREATE_POOL", label: "Create Pool" },
  { kind: "DEPOSIT_VAULT", label: "Deposit Vault" },
  { kind: "WITHDRAW_VAULT", label: "Withdraw Vault" },
  { kind: "CREATE_TOKEN", label: "Create Token" },
];

const ACTION_ICON_PATHS: Record<ActionKind, string[]> = {
  SEND: ["M22 2 11 13", "M22 2 15 22l-4-9-9-4Z"],
  SWAP: ["M4 7h13l-3.5-3.5", "M20 17H7l3.5 3.5"],
  ADD_LIQUIDITY: ["M12 2.7c3.6 4.3 6.3 7.9 6.3 11.3a6.3 6.3 0 1 1-12.6 0C5.7 10.6 8.4 7 12 2.7Z", "M12 10.5v7", "M8.5 14h7"],
  REMOVE_LIQUIDITY: ["M12 2.7c3.6 4.3 6.3 7.9 6.3 11.3a6.3 6.3 0 1 1-12.6 0C5.7 10.6 8.4 7 12 2.7Z", "M8.5 14h7"],
  WRAP: ["M3 12.5 12 17l9-4.5", "M3 12.5V18l9 4.5L21 18v-5.5", "M12 2.5v9", "m7.5 7.5 4.5 4.5 4.5-4.5"],
  UNWRAP: ["M3 12.5 12 17l9-4.5", "M3 12.5V18l9 4.5L21 18v-5.5", "M12 11.5v-9", "m7.5 6.5 4.5-4.5 4.5 4.5"],
  CREATE_POOL: ["M2 12c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2.4 5-1.5", "M2 18c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2.4 5-1.5", "M12 3v4"],
  DEPOSIT_VAULT: ["M12 3v11", "m7 10 5 5 5-5", "M4 19h16"],
  WITHDRAW_VAULT: ["M12 14V3", "m7 7 5-5 5 5", "M4 19h16"],
  CREATE_TOKEN: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 7v10", "M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.1 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.2-1.7"],
};

function ActionIcon({ kind, size = 20 }: { kind: ActionKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ACTION_ICON_PATHS[kind].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

function isSpamToken(symbol: string, address: string) {
  if (PINNED.has(address.toLowerCase())) return false;
  const s = symbol.toUpperCase();
  if (s === "TEST" || s === "TEST2" || s === "MRKLT") return true;
  if (/^TST\d+$/.test(s)) return true;
  if (/^T\d+$/.test(s)) return true;
  if (/^MTC$/.test(s)) return true;
  return false;
}

function autoSlippageForFee(fee: number): { bps: number; label: string } {
  if (fee <= 0) return { bps: 10, label: "0.1" };
  const bps = Math.max(10, Math.round(fee / 100));
  const label = (bps / 100).toString();
  return { bps, label };
}

export default function BundlerPage() {
  const [wallet, setWallet] = useState("");
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [ethBalance, setEthBalance] = useState("");
  const [tokens, setTokens] = useState<TokenInfo[]>([]);
  const [spamTokens, setSpamTokens] = useState<TokenInfo[]>([]);
  const [loadingTokens, setLoadingTokens] = useState(false);
  const [customToken, setCustomToken] = useState(""); const [showPortfolio, setShowPortfolio] = useState(false); const [openPicker, setOpenPicker] = useState<string | null>(null); const [accountMode, setAccountMode] = useState<"EOA" | "SMART" | "LOCAL">("EOA"); const [smartAddr, setSmartAddr] = useState(""); const [delegatedImpl, setDelegatedImpl] = useState(""); const [, setSmartDeployed] = useState(false); const [customFor, setCustomFor] = useState<{ id: number; field: "token" | "tokenTo" } | null>(null); const sanitizeAmount = (v: string) => { const m = v.replace(/,/g, "").match(/^[0-9]*\.?[0-9]*/); return m ? m[0] : ""; };
  const [showSpam, setShowSpam] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [actions, setActions] = useState<Action[]>([]); const [openActionId, setOpenActionId] = useState<number | null>(null);
  const urlActionDone = useRef(false); const connectedRef = useRef("");
  useEffect(() => {
    if (urlActionDone.current) return;
    urlActionDone.current = true;
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("action");
    if (wanted === "create-token") addAction("CREATE_TOKEN");
    if (wanted === "add-liquidity") {
      const tok = params.get("token") || "";
      if (ethers.isAddress(tok)) {
        const saved: string[] = JSON.parse(localStorage.getItem("merklefi_custom_tokens") || "[]");
        if (!saved.some((x) => x.toLowerCase() === tok.toLowerCase())) localStorage.setItem("merklefi_custom_tokens", JSON.stringify([...saved, tok]));
        addAction("ADD_LIQUIDITY", ethers.getAddress(tok));
      } else addAction("ADD_LIQUIDITY");
    }
    if (wanted === "remove-liquidity") addAction("REMOVE_LIQUIDITY");
    if (wanted === "create-pool") {
      const tok = params.get("token") || "";
      if (ethers.isAddress(tok)) {
        const saved: string[] = JSON.parse(localStorage.getItem("merklefi_custom_tokens") || "[]");
        if (!saved.some((a) => a.toLowerCase() === tok.toLowerCase())) localStorage.setItem("merklefi_custom_tokens", JSON.stringify([...saved, tok]));
        addAction("CREATE_POOL", ethers.getAddress(tok));
      } else addAction("CREATE_POOL");
    }
  }, []);
  const [quotes, setQuotes] = useState<Record<number, SwapQuote>>({});
  const [routeQuotes, setRouteQuotes] = useState<Record<number, RouteQuote[]>>({});
  const [manualOpen, setManualOpen] = useState<Record<number, boolean>>({});
  const [routeLoading, setRouteLoading] = useState<Record<number, boolean>>({});
  const [lpPositions, setLpPositions] = useState<Record<number, LpPosition[]>>({});
  const [lpLoading, setLpLoading] = useState<Record<number, boolean>>({});
  const [lpPoolInfo, setLpPoolInfo] = useState<Record<number, string>>({}); const [poolCheck, setPoolCheck] = useState<Record<number, { pool: string; price: number } | null>>({}); const poolCheckCache = useRef<Record<number, string>>({}); const poolCheckTimer = useRef<any>(null); const [vaultMeta, setVaultMeta] = useState<Record<number, { tvl: string; sharePrice: string; assetSym: string; yourShares: string; yourWorth: string; estShares: string }>>({}); const [vaultInfo, setVaultInfo] = useState<Record<number, string>>({}); const [vaultPositions, setVaultPositions] = useState<{ address: string; symbol: string; shares: string }[]>([]); const vaultCache = useRef<Record<number, string>>({}); const vaultAutoFilled = useRef<Record<number, boolean>>({});
  const lpDetectTimer = useRef<any>(null);
  const lpDetectCache = useRef<Record<number, string>>({});
  const [status, setStatus] = useState(""); const [walletChecked, setWalletChecked] = useState(false);
  const [atomic, setAtomic] = useState(false); const [actionErrors, setActionErrors] = useState<Record<number, string>>({}); const [paymasterOn, setPaymasterOn] = useState(CHAIN_ID === 421614); const [customPriorityInput, setCustomPriorityInput] = useState("0.1"); const [priorityTier, setPriorityTier] = useState<"standard" | "fast" | "priority" | "sniper" | "custom">("standard"); const customPriorityWei = (() => { try { const v = ethers.parseUnits(customPriorityInput || "0", 9); return v > BigInt(500000000) ? BigInt(500000000) : v; } catch { return BigInt(0); } })(); const priorityFeeWei = priorityTier === "fast" ? BigInt(10000000) : priorityTier === "priority" ? BigInt(50000000) : priorityTier === "sniper" ? BigInt(500000000) : priorityTier === "custom" ? customPriorityWei : BigInt(0); const estBundleGas = 200000 + 150000 * actions.length + 250000 * actions.filter((a) => ["SWAP", "ADD_LIQUIDITY", "REMOVE_LIQUIDITY", "CREATE_POOL", "CREATE_TOKEN"].includes(a.kind)).length; const priorityEstLabel = (wei: bigint) => "+" + Number(ethers.formatEther(wei * BigInt(estBundleGas))).toFixed(9).replace(/0+$/, "").replace(/\.$/, ".0") + " ETH est."; const [tipInput, setTipInput] = useState(""); const [priorityEnabled, setPriorityEnabled] = useState(false);
  const [txHash, setTxHash] = useState(""); const [lastBundle, setLastBundle] = useState<Action[]>([]);
  const [result, setResult] = useState<{ token?: string; pool?: string; lpId?: string }>({});
  const quoteTimer = useRef<any>(null);

  useEffect(() => {
    const onConnect = () => connectWallet();
    const onDisconnect = () => disconnectWallet();
    const onPortfolio = () => setShowPortfolio((v) => !v);
    window.addEventListener("merklefi:connect", onConnect);
    window.addEventListener("merklefi:disconnect", onDisconnect);
    window.addEventListener("merklefi:toggle-portfolio", onPortfolio); const onMode = (e: Event) => switchAccountMode((e as CustomEvent).detail); window.addEventListener("merklefi:account-mode", onMode);
    const autoConnect = () => {
      if (localStorage.getItem("merklefi_disconnected") === "1" || localStorage.getItem("merklefi_account_mode") === "LOCAL") { setWalletChecked(true); return; }
      const eth = (window as any).__merkleProvider || (localStorage.getItem("merklefi_wallet_rdns") ? null : (window as any).ethereum);
      if (!eth) { setWalletChecked(true); return; }
      eth.request({ method: "eth_accounts" }).then((a: string[]) => { if (a[0] && a[0].toLowerCase() !== connectedRef.current) connectWallet(); else setWalletChecked(true); }).catch(() => setWalletChecked(true));
    };
    autoConnect();
    window.addEventListener("merklefi:wallet", autoConnect);
    return () => {
      window.removeEventListener("merklefi:connect", onConnect);
      window.removeEventListener("merklefi:disconnect", onDisconnect);
      window.removeEventListener("merklefi:account-mode", onMode);
      window.removeEventListener("merklefi:toggle-portfolio", onPortfolio); window.removeEventListener("merklefi:wallet", autoConnect);
    };
  }, []);

  useEffect(() => {
    if (!wallet) return;
    (async () => {
    const rpcProvider = makeProvider();
      try {
          
        const ownCode = await rpcProvider.getCode(wallet); const impl = ownCode.startsWith("0xef0100") ? "0x" + ownCode.slice(8) : ""; setDelegatedImpl(impl); const addr: string = wallet;
        setSmartAddr(addr);
        setSmartDeployed(impl !== ""); if (accountMode === "SMART") loadAllTokens(addr);
      } catch { }
    })();
  }, [wallet, accountMode]);

  function switchAccountMode(mode: "EOA" | "SMART" | "LOCAL") {
    setAccountMode(mode);
    if (mode === "LOCAL") {
      const lwAddr = getActiveLocalWalletAddress(); if (!lwAddr) return; const lw = { address: lwAddr };
      sessionStorage.setItem("merklefi_active_wallet", "LOCAL:" + lw.address.toLowerCase());
      setWallet(lw.address);
      setSmartAddr(lw.address);
      loadAllTokens(lw.address);
      return;
    }
    const addr = mode === "SMART" ? smartAddr : wallet;
    if (addr) loadAllTokens(addr);
  }

  function disconnectWallet() {
    setWallet("");
    setProvider(null);
    setEthBalance("");
    setTokens([]);
    setSpamTokens([]);
    setShowPortfolio(false);
    setAccountMode("EOA");
    setSmartAddr("");
    setDelegatedImpl("");
    setSmartDeployed(false);
    setQuotes({});
    setRouteQuotes({});
    setManualOpen({});
    setRouteLoading({});
    setLpPositions({});
    setLpLoading({});
    setLpPoolInfo({});
    setVaultInfo({});
    setVaultPositions([]);
    vaultCache.current = {};
    lpDetectCache.current = {};
    (window as any).__merklePendingApprovals = [];
    setTxHash("");
    setStatus("Wallet disconnected");
  }

  async function connectWallet() {
    localStorage.removeItem("merklefi_disconnected");
    const injected = (window as any).__merkleProvider || window.ethereum; if (!injected) { setStatus("Install an EVM wallet first"); return; }
    const p = new ethers.BrowserProvider(injected);
    const signer = await p.getSigner();
    const addr = await signer.getAddress();
    const prevActive = sessionStorage.getItem("merklefi_active_wallet") || "";
    
    sessionStorage.setItem("merklefi_active_wallet", "EOA:" + addr.toLowerCase());
    setProvider(p);
    connectedRef.current = addr.toLowerCase(); setWallet(addr); setWalletChecked(true); window.dispatchEvent(new CustomEvent("merklefi:wallet", { detail: addr }));
    setStatus("");
    await loadAllTokens(addr);
  }

  async function loadAllTokens(addr: string) {
    const rpcProvider = makeProvider();
    setLoadingTokens(true);
    setStatus("Loading balances...");
    try {
      const ethRaw = await rpcProvider.getBalance(addr);
      setEthBalance(ethers.formatEther(ethRaw));
      const customSaved: string[] = JSON.parse(localStorage.getItem("merklefi_custom_tokens") || "[]");
      const customSet = new Set(customSaved.map((a) => a.toLowerCase()));
      const byAddr = new Map<string, TokenInfo>();
      let discovered: string[] = [];
      try {
        const res = await fetch("/api/wallet-tokens?address=" + addr);
        const json = await res.json();
        if (Array.isArray(json.tokens)) discovered = json.tokens;
      } catch { }
      const missing = [...new Set([...KNOWN_TOKENS, ...customSaved, ...discovered].map((a) => a.toLowerCase()))].filter((a) => ethers.isAddress(a) && !byAddr.has(a));
      const mc = new ethers.Contract("0xcA11bde05977b3631167028862bE2a173976CA11", ["function aggregate(tuple(address target, bytes callData)[] calls) view returns (uint256 blockNumber, bytes[] returnData)"], rpcProvider);
      const erc20Iface = new ethers.Interface(ERC20_ABI);
      const fields = ["balanceOf", "decimals", "symbol"];
      const scanChunk = async (chunk: string[]): Promise<void> => {
        if (!chunk.length) return;
        const calls = chunk.flatMap((t) => fields.map((f) => ({ target: t, callData: erc20Iface.encodeFunctionData(f, f === "balanceOf" ? [addr] : []) })));
        try {
          const [, res] = await mc.aggregate(calls);
          chunk.forEach((t, i) => {
            const v = fields.map((f, j) => { try { return erc20Iface.decodeFunctionResult(f, res[i * fields.length + j])[0]; } catch { return null; } });
            const [raw, dec, sym] = v;
            if (raw === null || dec === null || !sym) return;
            if (raw <= BigInt(0) && !customSet.has(t)) return;
            byAddr.set(t, { address: ethers.getAddress(t), symbol: sym, decimals: Number(dec), balance: ethers.formatUnits(raw, dec), raw } as TokenInfo);
          });
        } catch (e: any) {
          if (chunk.length === 1) return;
          const mid = Math.ceil(chunk.length / 2);
          await scanChunk(chunk.slice(0, mid));
          await scanChunk(chunk.slice(mid));
        }
      };
      for (let i = 0; i < missing.length; i += 40) await scanChunk(missing.slice(i, i + 40));
      const good: TokenInfo[] = [];
      const spam: TokenInfo[] = [];
      for (const info of byAddr.values()) {
        if (isSpamToken(info.symbol, info.address) && !customSet.has(info.address.toLowerCase())) spam.push(info);
        else good.push(info);
      }
      good.sort((a, b) => {
        const ap = PINNED.has(a.address.toLowerCase()) ? 0 : 1;
        const bp = PINNED.has(b.address.toLowerCase()) ? 0 : 1;
        if (ap !== bp) return ap - bp;
        return a.symbol.localeCompare(b.symbol);
      });
      spam.sort((a, b) => a.symbol.localeCompare(b.symbol));
      setTokens(good); setStatus("");
      setSpamTokens(spam);
    } catch (e: any) {
      setStatus("Detection failed: " + e.message.slice(0, 120));
    }
    setLoadingTokens(false);
  }
  function visibleTokens() {
    const base = showSpam ? [...tokens, ...spamTokens] : tokens;
    return base;
  }

  function addAction(kind: ActionKind, preset: string = "") {
    if (actions.length >= 7) { setStatus("Max 7 actions per bundle"); return; }
    const presetToken = preset || (kind === "WRAP" ? "ETH" : kind === "UNWRAP" ? WETH : "");
    setActions([...actions, { id: Date.now(), kind, token: presetToken, tokenTo: "", amount: "", amountB: "", to: "", dex: kind === "SWAP" ? "AUTO" : kind === "REMOVE_LIQUIDITY" ? "ALL" : (kind === "ADD_LIQUIDITY" || kind === "CREATE_POOL") ? "UniswapV3" : "", slippage: "AUTO", fee: "3000", tokenName: "", tokenSymbol: "", tokenDecimals: "18", mintable: false, logoURI: "", vault: kind === "DEPOSIT_VAULT" ? MOCK_VAULT : "", positionId: "" }]);
  }

  function updateAction(id: number, patch: Partial<Action>) {
    setActions((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a))); setActionErrors((prev) => { const n = { ...prev }; delete n[id]; return n; });
  }

  function removeAction(id: number) {
    setActions(actions.filter((a) => a.id !== id));
    setQuotes((q) => { const n = { ...q }; delete n[id]; return n; });
    setRouteQuotes((q) => { const n = { ...q }; delete n[id]; return n; });
  }

  function clearActions() {
    setActions([]);
    setQuotes({});
    setRouteQuotes({});
  }

  function plainAmount(v: number, sig = 12): string { if (!(v > 0)) return "0"; const dec = Math.max(0, sig - 1 - Math.floor(Math.log10(v))); return v.toFixed(Math.min(dec, 18)).replace(/\.?0+$/, ""); }
  function setPercent(action: Action, pct: number) {
    if (action.kind === "WITHDRAW_VAULT") {
      const meta = vaultMeta[action.id]; const worth = parseFloat((meta?.yourWorth || "").replace(/,/g, "")) || (parseFloat(meta?.yourShares || "0") * parseFloat(meta?.sharePrice || "0"));
      if (!(worth > 0)) return;
      updateAction(action.id, { amount: plainAmount(worth * pct / 100, 12) });
      return;
    }
    const tok = action.kind === "WRAP" ? "ETH" : action.kind === "UNWRAP" ? WETH : action.token;
    if (!tok) return;
    const avail = Math.max(0, availableBefore(action.id, tok));
    const v = avail * pct / 100;
    updateAction(action.id, { amount: v > 0 ? plainAmount(v, 12) : "0" });
  }

  function getBalanceText(addr: string) {
    if (addr === "ETH") return ethBalance ? `${parseFloat(ethBalance).toFixed(4)} ETH` : "0 ETH";
    const t = [...tokens, ...spamTokens].find((x) => x.address === addr);
    return t ? `${parseFloat(t.balance).toFixed(4)} ${t.symbol}` : "";
  }


  // Credit/debit ledger: Available = wallet + prior credits - prior debits
  function ledgerKey(token: string) { return token === "ETH" ? "ETH" : token.toLowerCase(); }
  function walletBalanceOf(token: string): number {
    if (token === "ETH") return parseFloat(ethBalance || "0") || 0;
    const t = [...tokens, ...spamTokens].find((x) => x.address.toLowerCase() === token.toLowerCase());
    return t ? parseFloat(t.balance) || 0 : 0;
  }
  function symbolOf(token: string): string {
    if (token === "ETH") return "ETH";
    if (token.toLowerCase() === NEW_TOKEN.toLowerCase()) return "New Token";
    const t = [...tokens, ...spamTokens].find((x) => x.address.toLowerCase() === token.toLowerCase());
    return t ? t.symbol : token.slice(0, 6);
  }
  function ethReserve(): number {
    const paymaster = paymasterOn && accountMode !== "EOA";
    if (paymaster) return 0;
    return 0.00002 + actions.length * 0.000001;
  }
  function availableBefore(actionId: number, token: string): number {
    let avail = walletBalanceOf(token);
    const key = ledgerKey(token);
    const add = (tok: string, amt: number) => { if (tok && ledgerKey(tok) === key && amt > 0) avail += amt; };
    const sub = (tok: string, amt: number) => { if (tok && ledgerKey(tok) === key && amt > 0) avail -= amt; };
    for (let ai = 0; ai < actions.length; ai++) { const a = actions[ai];
      if (a.id === actionId) break;
      const amt = parseFloat(a.amount) || 0;
      if (a.kind === "WRAP") { sub("ETH", amt); add(WETH, amt); }
      else if (a.kind === "UNWRAP") { sub(WETH, amt); add("ETH", amt); }
      else if (a.kind === "SEND") sub(a.token, amt);
      else if (a.kind === "SWAP") {
        sub(a.token, amt);
        const q = quotes[a.id];
        add(a.tokenTo, q ? parseFloat(q.minOut) || 0 : 0);
      }
      else if (a.kind === "ADD_LIQUIDITY") { sub(a.token, amt); sub(a.tokenTo, parseFloat(a.amountB) || 0); }
      else if (a.kind === "REMOVE_LIQUIDITY") {
          const pos = (lpPositions[a.id] || []).find((x) => x.tokenId === a.positionId);
        if (pos) {
          add(pos.token0, parseFloat((pos.amount0 || "0").replace(/,/g, "")) || 0);
          add(pos.token1, parseFloat((pos.amount1 || "0").replace(/,/g, "")) || 0);
        }
      }
      else if (a.kind === "CREATE_POOL") {
        sub(a.token, parseFloat(a.poolAmountA || "0") || 0);
        sub(a.tokenTo, parseFloat(a.poolAmountB || "0") || 0);
      }
      else if (a.kind === "DEPOSIT_VAULT") sub(a.token, amt);
      else if (a.kind === "WITHDRAW_VAULT") add(a.token || USDC, amt);
      else if (a.kind === "CREATE_TOKEN") {
        add(NEW_TOKEN, amt);
        if (a.launchPool) {
          const pct = parseFloat(a.launchPct || "80") || 0;
          sub(NEW_TOKEN, amt * pct / 100);
          sub((a.launchPair || "ETH") === "ETH" ? "ETH" : USDC, parseFloat(a.launchAmount || "0") || 0);
        }
      }
    }
    if (key === "ETH") avail -= ethReserve();
    return avail;
  }
  function ledgerLine(action: Action, token: string, using: number) {
    if (!token) return null;
    const avail = availableBefore(action.id, token);
    const remaining = avail - using;
    const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 6 });
    const sym = symbolOf(token);
    return (
      <div style={{ fontSize: 12, marginTop: 6, color: remaining < 0 ? "#FF5C5C" : "var(--muted)", fontWeight: remaining < 0 ? 800 : 600 }}>
        Available {fmt(avail)} {sym} · Using {fmt(using)} · Remaining {fmt(remaining)}{remaining < 0 ? " (insufficient)" : ""}
        {token === "ETH" && ethReserve() > 0 ? " · gas/tip reserve kept aside" : ""}
      </div>
    );
  }

  function tokenLabel(t: TokenInfo) {
    return `${t.symbol} - ${parseFloat(t.balance).toFixed(4)} - ${t.address.slice(0, 6)}...${t.address.slice(-4)}`;
  }

  function getTokenDecimals(tokenAddr: string): number {
    if (tokenAddr === "ETH") return 18;
    const t = [...tokens, ...spamTokens].find((x) => x.address.toLowerCase() === tokenAddr.toLowerCase());
    return t ? t.decimals : 18;
  }

  function getActionTokenLabel(a: Action) {
    if (a.kind === "WRAP") return "ETH";
    if (a.kind === "UNWRAP") return "WETH";
    if (a.kind === "CREATE_TOKEN") return a.tokenSymbol || "New Token";
    if (a.token === "ETH") return "ETH";
    const t = [...tokens, ...spamTokens].find((x) => x.address === a.token);
    return t ? t.symbol : a.token ? a.token.slice(0, 6) : "-";
  }

  function getTokenToLabel(a: Action) {
    if (a.tokenTo === "ETH") return "ETH";
    const t = [...tokens, ...spamTokens].find((x) => x.address === a.tokenTo);
    return t ? t.symbol : a.tokenTo ? a.tokenTo.slice(0, 6) : "-";
  }

  function getBestRoute(a: Action): RouteQuote | null {
    const list = routeQuotes[a.id] || [];
    if (list.length === 0) return null;
    return list[0];
  }

  function effectiveSlippageLabel(a: Action, route?: RouteQuote | null): string {
    if (a.slippage === "AUTO") {
      if (route) return `${route.autoSlippage}% (Auto from DEX)`;
      return "Auto (from DEX)";
    }
    return `${a.slippage}%`;
  }

  function previewLine(a: Action, i: number) {
    if (a.kind === "SEND") return `${i + 1}. SEND ${a.amount || "-"} ${getActionTokenLabel(a)} -> ${a.to ? `${a.to.slice(0, 6)}...` : "-"}`;
    if (a.kind === "SWAP") {
      if (a.dex === "AUTO") {
        const best = getBestRoute(a);
        const est = best ? `~ ${best.quote} ${getTokenToLabel(a)} (min ${best.minOut}) via ${best.dex} fee ${best.fee} - Max Slippage ${effectiveSlippageLabel(a, best)}` : routeLoading[a.id] ? "scanning routes..." : "no route";
        return `${i + 1}. SWAP ${a.amount || "-"} ${getActionTokenLabel(a)} -> ${est}`;
      }
      const q = quotes[a.id];
      const est = q?.quote ? `~ ${q.quote} ${getTokenToLabel(a)} (min ${q.minOut})` : q?.loading ? "estimating..." : q?.error ? q.error : "-";
      return `${i + 1}. SWAP ${a.amount || "-"} ${getActionTokenLabel(a)} -> ${est} via ${a.dex || "-"}`;
    }
    if (a.kind === "WRAP") return `${i + 1}. WRAP ${a.amount || "-"} ETH -> WETH`;
    if (a.kind === "UNWRAP") return `${i + 1}. UNWRAP ${a.amount || "-"} WETH -> ETH`;
    if (a.kind === "ADD_LIQUIDITY") return `${i + 1}. ADD LIQUIDITY ${a.amount || "-"} ${getActionTokenLabel(a)} + ${a.amountB || "-"} ${getTokenToLabel(a)}`;
    if (a.kind === "REMOVE_LIQUIDITY") return `${i + 1}. REMOVE LIQUIDITY ${(lpPositions[a.id] || []).find((x) => x.tokenId === a.positionId)?.label || "select position"} via ${a.dex || "-"}`;
    if (a.kind === "CREATE_POOL") return `${i + 1}. CREATE POOL ${getActionTokenLabel(a)} / ${getTokenToLabel(a)} via ${a.dex || "-"} fee ${a.fee} price ${a.amount || "-"}`;
    if (a.kind === "DEPOSIT_VAULT") return `${i + 1}. DEPOSIT VAULT ${a.amount || "-"} ${vaultMeta[a.id]?.assetSym || VAULT_CATALOG.find((c) => c.address.toLowerCase() === a.vault.toLowerCase())?.asset || getActionTokenLabel(a)}`;
    if (a.kind === "WITHDRAW_VAULT") return `${i + 1}. WITHDRAW VAULT ${a.amount || "-"} ${vaultMeta[a.id]?.assetSym || VAULT_CATALOG.find((c) => c.address.toLowerCase() === a.vault.toLowerCase())?.asset || getActionTokenLabel(a)}`;
    if (a.kind === "CREATE_TOKEN") return `${i + 1}. CREATE TOKEN ${a.tokenName || "(name not set)"}${a.tokenSymbol ? " (" + a.tokenSymbol + ")" : " (symbol not set)"} supply ${a.amount ? Number(a.amount).toLocaleString("en-US") + (compactAmount(a.amount) ? " (" + compactAmount(a.amount).slice(2) + ")" : "") : "(not set)"}${a.launchPool ? ` + LAUNCH POOL ${a.launchPct ?? "80"}% supply / ${a.launchAmount || "-"} ${a.launchPair || "ETH"} fee ${Number(a.launchFee || "10000") / 10000}%` : ""}`;
    return `${i + 1}. ${a.kind}`;
  }

  async function getSwapQuote(rpcProvider: ethers.Provider, dex: DexKey, tokenIn: string, tokenOut: string, amountIn: bigint, fee: number): Promise<bigint> {
    const adapterAddr = ADAPTERS[dex];
    if (!adapterAddr || adapterAddr === ZERO_ADDRESS) throw new Error("mainnet only");
    const adapter = new ethers.Contract(adapterAddr, ["function getQuote(address tokenIn, address tokenOut, uint256 amountIn) view returns (uint256)"], rpcProvider);
    const out = await adapter.getQuote(tokenIn, tokenOut, amountIn);
    return BigInt(out.toString());
  }

  function slipBpsFor(a: Action, route?: RouteQuote | { fee: number }): number {
    if (a.slippage === "AUTO") {
      if (route) return autoSlippageForFee(route.fee).bps;
      return 10;
    }
    if (!a.slippage) return 10;
    return Math.round(parseFloat(a.slippage) * 100);
  }

  async function getAllRouteQuotes(a: Action): Promise<RouteQuote[]> {
    const rpcProvider = makeProvider();
    const tokenIn = a.token === "ETH" ? WETH : a.token;
    const tokenOut = a.tokenTo === "ETH" ? WETH : a.tokenTo;
    const amountIn = ethers.parseUnits(a.amount, a.token === "ETH" ? 18 : getTokenDecimals(a.token));
    const outDec = getTokenDecimals(a.tokenTo);
    const results: RouteQuote[] = [];
    const impactFor = async (dex: DexKey, fee: number, quote: bigint): Promise<number> => { try { const small = amountIn / BigInt(1000); if (small <= BigInt(0)) return 0; const qs = await getSwapQuote(rpcProvider, dex, tokenIn, tokenOut, small, fee); if (qs <= BigInt(0)) return 0; const spot = Number(qs) / Number(small); const eff = Number(quote) / Number(amountIn); return Math.max(0, (1 - eff / spot) * 100); } catch { return 0; } }; const tasks: Promise<void>[] = [];
    const allDexes: DexKey[] = CHAIN_DEXES;
    for (const dex of allDexes) {
      tasks.push((async () => {
        try {
          const quote = await getSwapQuote(rpcProvider, dex, tokenIn, tokenOut, amountIn, 0);
          if (quote <= BigInt(0)) return;
          const auto = autoSlippageForFee(0);
          const slipBps = a.slippage === "AUTO" ? auto.bps : slipBpsFor(a);
          const minOut = (quote * BigInt(10000 - slipBps)) / BigInt(10000);
          const impact = await impactFor(dex, 0, quote);
          results.push({ dex, fee: 0, quoteRaw: quote, quote: parseFloat(ethers.formatUnits(quote, outDec)).toFixed(6), minOut: parseFloat(ethers.formatUnits(minOut, outDec)).toFixed(6), minOutRaw: minOut, autoSlippage: auto.label, autoSlipBps: auto.bps, impact });
        } catch { }
      })());
    }
    await Promise.all(tasks);
    if (results.length > 2) { const sorted = [...results].sort((x, y) => (x.quoteRaw > y.quoteRaw ? 1 : -1)); const median = sorted[Math.floor(sorted.length / 2)].quoteRaw; for (let i = results.length - 1; i >= 0; i--) { if (results[i].quoteRaw > median * BigInt(3)) results.splice(i, 1); } }
    results.sort((x, y) => (y.quoteRaw > x.quoteRaw ? 1 : y.quoteRaw < x.quoteRaw ? -1 : 0));
    return results;
  }

  useEffect(() => {
    if (quoteTimer.current) clearTimeout(quoteTimer.current);
    const swaps = actions.filter((a) => a.kind === "SWAP");
    if (swaps.length === 0) return;
    quoteTimer.current = setTimeout(async () => {
      for (const a of swaps) {
        if (!a.token || !a.tokenTo || !a.dex || !a.amount || parseFloat(a.amount) <= 0 || a.token === a.tokenTo) continue;
        if (a.dex === "AUTO") {
          setRouteLoading((s) => ({ ...s, [a.id]: true }));
          const list = await getAllRouteQuotes(a);
          setRouteQuotes((s) => ({ ...s, [a.id]: list }));
          setRouteLoading((s) => ({ ...s, [a.id]: false }));
          if (list.length > 0) {
            const best = list[0];
            setQuotes((q) => ({ ...q, [a.id]: { loading: false, quote: best.quote, minOut: best.minOut, error: "" } }));
          } else {
            setQuotes((q) => ({ ...q, [a.id]: { loading: false, quote: "", minOut: "", error: "No pool on any DEX" } }));
          }
          continue;
        }
        const fee = parseInt(a.fee || "3000", 10);
        setQuotes((q) => ({ ...q, [a.id]: { loading: true, quote: "", minOut: "", error: "" } }));
        try {
          const all = await getAllRouteQuotes(a); setRouteQuotes((s) => ({ ...s, [a.id]: all })); const list = all.filter((r) => r.dex === a.dex);
          if (list.length === 0) throw new Error("No direct pool for this pair on this DEX");
          const best = list[0];
          if (best.fee !== fee) updateAction(a.id, { fee: String(best.fee) });
          setQuotes((q) => ({ ...q, [a.id]: { loading: false, quote: best.quote, minOut: best.minOut, error: "" } }));
        } catch {
          setQuotes((q) => ({ ...q, [a.id]: { loading: false, quote: "", minOut: "", error: "No direct pool on this DEX, try another DEX" } }));
        }
      }
    }, 600);
    return () => { if (quoteTimer.current) clearTimeout(quoteTimer.current); };
  }, [actions, tokens, ethBalance]);

  useEffect(() => {
    const rpcProvider = makeProvider();
    if (lpDetectTimer.current) clearTimeout(lpDetectTimer.current);
    const lps = actions.filter((a) => a.kind === "ADD_LIQUIDITY" && a.token && a.tokenTo && a.token !== a.tokenTo && a.dex && a.dex !== "AUTO");
    if (lps.length === 0) return;
    lpDetectTimer.current = setTimeout(async () => {
      for (const a of lps) {
        const key = [a.token, a.tokenTo, a.dex, a.amount, actions.filter((x) => x.kind === "CREATE_POOL").map((x) => x.token + x.tokenTo + x.amount + x.fee).join(",")].join("|");
        if (lpDetectCache.current[a.id] === key) continue;
        lpDetectCache.current[a.id] = key;
        try {
          const tokenA = a.token === "ETH" ? WETH : a.token;
          const tokenB = a.tokenTo === "ETH" ? WETH : a.tokenTo;
          const adapter = new ethers.Contract(ADAPTERS[a.dex as DexKey], ADAPTER_PM_ABI, rpcProvider);
          const pmAddr: string = await adapter.positionManager();
          const pm = new ethers.Contract(pmAddr, ["function factory() view returns (address)"], rpcProvider);
          const factoryAddr: string = await pm.factory();
          const factory = new ethers.Contract(factoryAddr, ["function getPool(address,address,uint24) view returns (address)", "function poolByPair(address,address) view returns (address)"], rpcProvider);
          let best: { fee: number; pool: string; sqrtP: number; liquidity: bigint } | null = null;
          if (a.dex === "CamelotV3") {
            try {
              const pool: string = await factory.poolByPair(tokenA, tokenB);
              if (pool && pool !== ZERO_ADDRESS) {
                const poolC = new ethers.Contract(pool, ["function globalState() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)", "function liquidity() view returns (uint128)"], rpcProvider);
                const gs = await poolC.globalState();
                if (BigInt(gs[0].toString()) > BigInt(0)) best = { fee: Number(gs[2]), pool, sqrtP: Number(BigInt(gs[0].toString())) / Math.pow(2, 96), liquidity: await poolC.liquidity() };
              }
            } catch { }
          } else for (const fee of FEE_TIERS) {
            try {
              const pool: string = await factory.getPool(tokenA, tokenB, fee);
              if (!pool || pool === ZERO_ADDRESS) continue;
              const poolC = new ethers.Contract(pool, ["function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)", "function liquidity() view returns (uint128)"], rpcProvider);
              const slot0 = await poolC.slot0();
              if (BigInt(slot0[0].toString()) === BigInt(0)) continue;
              const liquidity: bigint = await poolC.liquidity();
              if (!best || liquidity > best.liquidity) best = { fee, pool, sqrtP: Number(BigInt(slot0[0].toString())) / Math.pow(2, 96), liquidity };
            } catch { continue; }
          }
          if (!best) {
            const cp = actions.find((x) => x.kind === "CREATE_POOL" && x.dex === a.dex && parseFloat(x.amount) > 0 && ((x.token === tokenA && x.tokenTo === tokenB) || (x.token === tokenB && x.tokenTo === tokenA)));
            if (cp && a.amount && parseFloat(a.amount) > 0) {
              const price = parseFloat(cp.amount);
              const amtB = cp.token === tokenA ? parseFloat(a.amount) * price : parseFloat(a.amount) / price;
              const amtBStr = amtB > 0 ? plainAmount(amtB, 8) : "";
              const patch2: Partial<Action> = {};
              if (amtBStr && amtBStr !== a.amountB) patch2.amountB = amtBStr;
              if (cp.fee && a.fee !== cp.fee) patch2.fee = cp.fee;
              setLpPoolInfo((st) => ({ ...st, [a.id]: "Pool will be created in this bundle. Amount B auto-filled from Create Pool initial price." }));
              if (Object.keys(patch2).length > 0) updateAction(a.id, patch2);
            } else {
              setLpPoolInfo((st) => ({ ...st, [a.id]: "No pool found for this pair on " + a.dex + ". Create Pool first, or pick another DEX." }));
            }
            continue;
          }
          const spacing = best.fee === 100 ? 1 : best.fee === 500 ? 10 : best.fee === 3000 ? 60 : 200;
          const maxTick = Math.floor(887272 / spacing) * spacing;
          const sqrtPa = Math.pow(1.0001, -maxTick / 2);
          const sqrtPb = Math.pow(1.0001, maxTick / 2);
          const aIsToken0 = tokenA.toLowerCase() < tokenB.toLowerCase();
          const decA = a.token === "ETH" ? 18 : getTokenDecimals(a.token);
          const decB = a.tokenTo === "ETH" ? 18 : getTokenDecimals(a.tokenTo);
          const patch: Partial<Action> = {};
          if (a.fee !== String(best.fee)) patch.fee = String(best.fee);
          if (a.amount && parseFloat(a.amount) > 0) {
            const amtA = parseFloat(a.amount);
            const rawA = amtA * Math.pow(10, decA);
            const rawB = aIsToken0
              ? rawA * (best.sqrtP - sqrtPa) / (1 / best.sqrtP - 1 / sqrtPb)
              : rawA * (1 / best.sqrtP - 1 / sqrtPb) / (best.sqrtP - sqrtPa);
            const amtB = rawB / Math.pow(10, decB);
            const amtBStr = amtB > 0 ? plainAmount(amtB, 8) : "";
            if (amtBStr && amtBStr !== a.amountB) patch.amountB = amtBStr;
          }
          setLpPoolInfo((st) => ({ ...st, [a.id]: "Pool detected: " + best!.pool.slice(0, 6) + "..." + best!.pool.slice(-4) + " fee " + best!.fee / 10000 + "% on " + a.dex + ". Amount B auto-filled from pool price." }));
          if (Object.keys(patch).length > 0) updateAction(a.id, patch);
        } catch {
          setLpPoolInfo((st) => ({ ...st, [a.id]: "Pool detection failed on " + a.dex + ". Amount B stays manual." }));
        }
      }
    }, 600);
  }, [actions]);

  useEffect(() => {
    const rpcProvider = makeProvider();
    if (poolCheckTimer.current) clearTimeout(poolCheckTimer.current);
    const cps = actions.filter((a) => a.kind === "CREATE_POOL" && a.token && a.tokenTo && a.token !== a.tokenTo && a.dex && a.dex !== "AUTO" && a.fee);
    if (cps.length === 0) return;
    poolCheckTimer.current = setTimeout(async () => {
      for (const a of cps) {
        const key = [a.token, a.tokenTo, a.dex, a.fee, a.poolAmountA || ""].join("|");
        if (poolCheckCache.current[a.id] === key) continue;
        poolCheckCache.current[a.id] = key;
        try {
          const tokenA = a.token === "ETH" ? WETH : a.token;
          const tokenB = a.tokenTo === "ETH" ? WETH : a.tokenTo;
          const adapter = new ethers.Contract(ADAPTERS[a.dex as DexKey], ADAPTER_PM_ABI, rpcProvider);
          const pmAddr: string = await adapter.positionManager();
          const pm = new ethers.Contract(pmAddr, ["function factory() view returns (address)"], rpcProvider);
          const factoryAddr: string = await pm.factory();
          const factory = new ethers.Contract(factoryAddr, ["function getPool(address,address,uint24) view returns (address)", "function poolByPair(address,address) view returns (address)"], rpcProvider);
          const pool: string = await factory.getPool(tokenA, tokenB, parseInt(a.fee, 10));
          if (!pool || pool === ZERO_ADDRESS) { setPoolCheck((st) => ({ ...st, [a.id]: null })); continue; }
          const poolC = new ethers.Contract(pool, ["function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)"], rpcProvider);
          const slot0 = await poolC.slot0();
          const sqrtP = Number(BigInt(slot0[0].toString())) / Math.pow(2, 96);
          if (!(sqrtP > 0)) { setPoolCheck((st) => ({ ...st, [a.id]: null })); continue; }
          const decA = a.token === "ETH" ? 18 : getTokenDecimals(a.token);
          const decB = a.tokenTo === "ETH" ? 18 : getTokenDecimals(a.tokenTo);
          const aIsToken0 = tokenA.toLowerCase() < tokenB.toLowerCase();
          const raw = sqrtP * sqrtP;
          const price = (aIsToken0 ? raw : 1 / raw) * Math.pow(10, decA - decB);
          setPoolCheck((st) => ({ ...st, [a.id]: { pool, price } }));
          if (a.poolAmountA && parseFloat(a.poolAmountA) > 0 && price > 0) {
            const wantB = parseFloat(a.poolAmountA) * price;
            const haveB = parseFloat(a.poolAmountB || "0");
            if (!haveB || Math.abs(haveB - wantB) / wantB > 0.001) {
              updateAction(a.id, { poolAmountB: plainAmount(wantB, 10) });
            }
          }
        } catch { setPoolCheck((st) => ({ ...st, [a.id]: null })); }
      }
    }, 600);
  }, [actions]);

  useEffect(() => {
    const rpcProvider = makeProvider();
    if (!wallet) return;
    const vaults = actions.filter((a) => (a.kind === "DEPOSIT_VAULT" || a.kind === "WITHDRAW_VAULT") && ethers.isAddress(a.vault));
    for (const a of vaults) {
      const key = a.vault.toLowerCase() + "|" + wallet.toLowerCase() + "|" + a.amount;
      if (vaultCache.current[a.id] === key) continue;
      vaultCache.current[a.id] = key;
      (async () => {
        try {
              const v = new ethers.Contract(a.vault, VAULT_ABI, rpcProvider);
          const [sym, dec, rawBal, assetAddr] = await Promise.all([v.symbol(), v.decimals(), v.balanceOf(wallet), v.asset()]);
          let assetSym = assetAddr.slice(0, 6);
          try { assetSym = await new ethers.Contract(assetAddr, ERC20_ABI, rpcProvider).symbol(); } catch { }
          const bal = ethers.formatUnits(rawBal, dec);
          let worth = "";
          try { worth = " ~ " + ethers.formatUnits(await v.convertToAssets(rawBal), dec) + " " + assetSym; } catch { }
          setVaultInfo((st) => ({ ...st, [a.id]: sym + " vault, asset " + assetSym + ". Your shares: " + bal + worth }));
          try {
            let assetDec = dec;
            try { assetDec = Number(await new ethers.Contract(assetAddr, ERC20_ABI, rpcProvider).decimals()); } catch { }
            let total = BigInt(0);
            try { total = await v.totalAssets(); } catch { try { total = await v.convertToAssets(await v.totalSupply()); } catch { } }
            let supply = BigInt(0);
            try { supply = await v.totalSupply(); } catch { }
            const tvlNum = Number(ethers.formatUnits(total, assetDec));
            const supplyNum = Number(ethers.formatUnits(supply, dec));
            const priceNum = supplyNum > 0 ? tvlNum / supplyNum : 0;
            let worthNum = "";
            try { worthNum = Number(ethers.formatUnits(await v.convertToAssets(rawBal), assetDec)).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + assetSym; } catch { } if (!worthNum || parseFloat(worthNum.replace(/,/g, "")) <= 0) worthNum = (parseFloat(bal) * priceNum).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + assetSym;
            let est = "";
            if (a.amount && parseFloat(a.amount) > 0) {
              try { est = ethers.formatUnits(await v.convertToShares(ethers.parseUnits(a.amount, assetDec)), dec); } catch { }
            }
            setVaultMeta((st) => ({ ...st, [a.id]: { tvl: String(tvlNum), sharePrice: String(priceNum), assetSym, yourShares: bal, yourWorth: worthNum, estShares: est } }));
          } catch { }
          if (a.amount) vaultAutoFilled.current[a.id] = true;
          if (a.kind === "WITHDRAW_VAULT" && !a.amount && !vaultAutoFilled.current[a.id] && rawBal > BigInt(0)) { vaultAutoFilled.current[a.id] = true; try { const ad = Number(await new ethers.Contract(assetAddr, ERC20_ABI, rpcProvider).decimals()); updateAction(a.id, { amount: ethers.formatUnits(await v.convertToAssets(rawBal), ad) }); } catch { updateAction(a.id, { amount: bal }); } }
          if (a.kind === "DEPOSIT_VAULT" && a.token.toLowerCase() !== assetAddr.toLowerCase()) updateAction(a.id, { token: assetAddr });
        } catch {
          setVaultInfo((st) => ({ ...st, [a.id]: "Vault detection failed. Check the address." }));
        }
      })();
    }
  }, [actions, wallet]);

  useEffect(() => {
    if (!wallet) return;
    (async () => {
    const rpcProvider = makeProvider();
      const seen = new Set<string>(); const all = [...tokens, ...spamTokens, { address: MOCK_VAULT, symbol: "mvUSDC", decimals: 18 }].filter((t) => { const k = t.address.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
      const probed: any[] = []; for (let i = 0; i < all.length; i += 5) { probed.push(...await Promise.all(all.slice(i, i + 5).map(async (t) => {
        try {
          const v = new ethers.Contract(t.address, VAULT_ABI, rpcProvider);
          const assetAddr: string = await v.asset();
          if (!ethers.isAddress(assetAddr) || assetAddr === ZERO_ADDRESS) return null;
          const rawBal: bigint = await v.balanceOf(wallet);
          if (rawBal <= BigInt(0)) return null;
          return { address: t.address, symbol: t.symbol, shares: ethers.formatUnits(rawBal, t.decimals) };
        } catch { return null; }
      }))); }
      setVaultPositions(probed.filter(Boolean) as { address: string; symbol: string; shares: string }[]);
    })();
  }, [tokens, spamTokens, wallet]);

  async function loadAllLpPositions(actionId: number) { setLpLoading((st) => ({ ...st, [actionId]: true })); setLpPositions((st) => ({ ...st, [actionId]: [] })); const all: LpPosition[] = []; for (const d of ["UniswapV3", "CamelotV3", "PancakeV3"] as DexKey[]) { all.push(...((await loadLpPositions(actionId, d, true)) || [])); } all.sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0)); setLpPositions((st) => ({ ...st, [actionId]: all })); setLpLoading((st) => ({ ...st, [actionId]: false })); }
  async function loadLpPositions(actionId: number, dex: DexKey, keep = false) {
    const rpcProvider = makeProvider();
    if (!wallet) return;
    setLpLoading((st) => ({ ...st, [actionId]: true })); if (!keep) setLpPositions((st) => ({ ...st, [actionId]: [] }));
    try {
      const adapter = new ethers.Contract(ADAPTERS[dex], ADAPTER_PM_ABI, rpcProvider);
      const pmAddr: string = await adapter.positionManager();
      const pm = new ethers.Contract(pmAddr, dex === "CamelotV3" ? CAMELOT_PM_ABI : PM_ABI, rpcProvider);
      const count = Number(await pm.balanceOf(wallet));
      const symCache = new Map<string, string>();
      const symOf = async (addr: string) => {
        const key = addr.toLowerCase();
        if (symCache.has(key)) return symCache.get(key)!;
        let sym = addr.slice(0, 6);
        try { sym = await new ethers.Contract(addr, ERC20_ABI, rpcProvider).symbol(); } catch { }
        symCache.set(key, sym);
        return sym;
      };
      const candidates: { tid: any; pos: any }[] = [];
      for (let base = count; base > 0 && candidates.length < 20; base -= 50) {
        const idx = Array.from({ length: Math.min(50, base) }, (_, i) => base - 1 - i);
        const tids = await Promise.all(idx.map((i) => pm.tokenOfOwnerByIndex(wallet, i).catch(() => null)));
        const poss = await Promise.all(tids.map((tid) => tid === null ? null : pm.positions(tid).catch(() => null)));
        for (let i = 0; i < tids.length; i++) {
          if (tids[i] === null || !poss[i]) continue;
          if (BigInt(poss[i][dex === "CamelotV3" ? 6 : 7].toString()) === BigInt(0)) continue;
          candidates.push({ tid: tids[i], pos: dex === "CamelotV3" ? [0, "", poss[i][2], poss[i][3], 0, poss[i][4], poss[i][5], poss[i][6], 0, 0, poss[i][9], poss[i][10]] : poss[i] });
          if (candidates.length >= 20) break;
        }
      }
      const decCache = new Map<string, number>();
      const decOf = async (addr: string) => {
        const key = addr.toLowerCase();
        if (decCache.has(key)) return decCache.get(key)!;
        let dec = 18;
        try { dec = Number(await new ethers.Contract(addr, ERC20_ABI, rpcProvider).decimals()); } catch { }
        decCache.set(key, dec);
        return dec;
      };
      const priceCache = new Map<string, number>();
      const priceOf = async (addr: string) => {
        const key = addr.toLowerCase();
        if (key === USDC.toLowerCase()) return 1;
        if (priceCache.has(key)) return priceCache.get(key)!;
        let price = 0;
        if (dex === "UniswapV3" || dex === "CamelotV3") {
          const dec = await decOf(addr);
          const usdcDec = await decOf(USDC);
          for (const feeTier of [3000, 500, 10000, 100]) {
            try {
              const q = await getSwapQuote(rpcProvider, dex, addr, USDC, ethers.parseUnits("0.001", dec), feeTier);
              if (q > BigInt(0)) { price = parseFloat(ethers.formatUnits(q, usdcDec)) * 1000; break; }
            } catch { }
          }
        }
        priceCache.set(key, price);
        return price;
      };
      const found: LpPosition[] = [];
      for (const { tid, pos } of candidates) {
        const [s0, s1] = await Promise.all([symOf(pos[2]), symOf(pos[3])]);
        let amount0 = ""; let amount1 = ""; let raw0 = ""; let raw1 = "";
        for (let attempt = 0; attempt < 2 && !amount0; attempt++) {
          try {
            if (attempt > 0) await new Promise((r) => setTimeout(r, 600));
            const [d0, d1, sim] = await Promise.all([
              decOf(pos[2]),
              decOf(pos[3]),
              pm.decreaseLiquidity.staticCall({ tokenId: tid, liquidity: pos[7], amount0Min: 0, amount1Min: 0, deadline: Math.floor(Date.now() / 1000) + 600 }, { from: wallet }),
            ]);
            const fmt = (raw: bigint, dec: number) => Number(ethers.formatUnits(raw, dec)).toLocaleString("en-US", { maximumFractionDigits: 6 });
            raw0 = sim[0].toString(); raw1 = sim[1].toString(); amount0 = fmt(BigInt(sim[0].toString()) + BigInt(pos[10].toString()), d0);
            amount1 = fmt(BigInt(sim[1].toString()) + BigInt(pos[11].toString()), d1);
          } catch (e) { if (attempt === 1) console.warn("LP value sim failed", tid.toString(), e); }
        }
        let valueUsd = 0;
        if (amount0) {
          const [p0, p1] = [await priceOf(pos[2]), await priceOf(pos[3])];
          valueUsd = parseFloat(amount0.replace(/,/g, "")) * p0 + parseFloat(amount1.replace(/,/g, "")) * p1;
        }
        const usdText = valueUsd > 0 ? " \u2248 $" + valueUsd.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "";
        const valueText = amount0 ? " \u00B7 " + amount0 + " " + s0 + " + " + amount1 + " " + s1 + usdText : "";
        found.push({ dex, tokenId: tid.toString(), token0: pos[2], token1: pos[3], fee: Number(pos[4]), liquidity: pos[7].toString(), symbol0: s0, symbol1: s1, amount0, amount1, raw0, raw1, valueUsd, label: dex + " #" + tid.toString() + " " + s0 + "/" + s1 + " fee " + (Number(pos[4]) / 10000) + "%" + valueText });
      }
      found.sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0));
      if (!keep) setLpPositions((st) => ({ ...st, [actionId]: found })); return found;
    } catch (e) {
      console.error("loadLpPositions failed", dex, e);
      setLpPositions((st) => ({ ...st, [actionId]: [] }));
    }
    setLpLoading((st) => ({ ...st, [actionId]: false }));
  }

  async function importToken(target?: { id: number; field: "token" | "tokenTo" }, addrOverride?: string) {
    const rpcProvider = makeProvider();
    const addr = (addrOverride || customToken).trim();
    if (!ethers.isAddress(addr)) { setStatus("Custom token address is invalid"); return; }
    try {
      const c = new ethers.Contract(addr, ERC20_ABI, rpcProvider);
      const [raw, dec, sym] = await Promise.all([c.balanceOf(wallet), c.decimals(), c.symbol()]);
      const info = { address: ethers.getAddress(addr), symbol: sym, decimals: Number(dec), balance: ethers.formatUnits(raw, dec), raw } as TokenInfo;
      const saved: string[] = JSON.parse(localStorage.getItem("merklefi_custom_tokens") || "[]");
      if (!saved.some((a) => a.toLowerCase() === addr.toLowerCase())) { saved.push(info.address); localStorage.setItem("merklefi_custom_tokens", JSON.stringify(saved)); }
      setTokens((st) => [info, ...st.filter((t) => t.address.toLowerCase() !== addr.toLowerCase())]);
      setCustomToken("");
      setStatus(`Imported ${sym} (${info.address.slice(0, 6)}...${info.address.slice(-4)})`); if (target) { updateAction(target.id, { [target.field]: info.address } as Partial<Action>); setCustomFor(null); }
    } catch { setStatus("Import failed: not an ERC20 on Arbitrum Sepolia"); }
  }


  async function enableUsdcFee() {
    try {
      if (!wallet) { setStatus("Connect wallet first"); return; }
      const wallets: any[] = [];
      const handler = (e: any) => wallets.push(e.detail);
      window.addEventListener("eip6963:announceProvider", handler);
      window.dispatchEvent(new Event("eip6963:requestProvider"));
      await new Promise((r) => setTimeout(r, 500));
      window.removeEventListener("eip6963:announceProvider", handler);
      const mm = wallets.find((w) => w.info.name === "MetaMask")?.provider;
      if (!mm) { setStatus("MetaMask not found for USDC fee permission"); return; } if (CHAIN_ID !== 421614) { setStatus("USDC fee permission is only available on Arbitrum Sepolia for now."); return; }
      const rpc = makeProvider();
      const usdcC = new ethers.Contract(USDC, ["function decimals() view returns (uint8)"], rpc);
      const dec: bigint = await usdcC.decimals();
      const periodAmount = "0x" + ethers.parseUnits("1", dec).toString(16);
      const now = Math.floor(Date.now() / 1000);
      const expiry = now + 86400;
      setStatus("Requesting USDC fee permission...");
      const granted = await mm.request({
        method: "wallet_requestExecutionPermissions",
        params: [{
          chainId: "0x66eee",
          to: "0x33F041C6eB1a182252b2CDF0dd7Fb41821327ee2",
          permission: {
            type: "erc20-token-periodic",
            isAdjustmentAllowed: true,
            data: {
              tokenAddress: USDC,
              periodAmount,
              periodDuration: 86400,
              startTime: now,
              justification: "MerkleFi bundle fees in USDC",
            },
          },
          rules: [{ type: "expiry", data: { timestamp: expiry } }],
        }],
      });
      const res = await fetch("/api/fee-permission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "store", from: granted[0].from, context: granted[0].context, expiry }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to store fee permission");
      setStatus("USDC fee permission enabled for " + granted[0].from);
    } catch (e: any) {
      setStatus("USDC fee permission failed: " + String(e?.message || e).slice(0, 300));
    }
  }

  async function redeemUsdcFee() {
    try {
      const res = await fetch("/api/fee-permission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "redeem", from: wallet }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.hash) {
        setStatus((prev: string) => prev + " | Fee " + data.feeUsdc + " USDC redeemed: " + data.hash);
      } else {
        console.log("Fee redeem skipped:", data.error);
      }
    } catch (e) {
      console.log("Fee redeem skipped:", e);
    }
  }

  function failAction(a: Action, idx: number, msg: string, field?: string) { setActionErrors({ [a.id]: msg }); setOpenActionId(a.id); setStatus("Step " + (idx + 1) + " (" + a.kind.replaceAll("_", " ") + "): " + msg); setTimeout(() => { document.getElementById("action-card-" + a.id)?.scrollIntoView({ behavior: "smooth", block: "center" }); if (field) setTimeout(() => { const el = document.getElementById("action-" + a.id + "-" + field); el?.focus(); el?.scrollIntoView({ behavior: "smooth", block: "center" }); }, 350); }, 50); }
  async function executeBundle(dryRun = false) { setActionErrors({}); setTxHash(""); setResult({}); (window as any).__merkleSimApprovals = []; (window as any).__merklePendingApprovals = []; (window as any).__merkleSimNftApprovals = [];
    const rpcProvider = makeProvider();
    if (!wallet || (accountMode !== "LOCAL" && !provider)) { setStatus("Connect wallet first"); return; }
    if (actions.length === 0) { setStatus("Add at least 1 action"); return; }
    for (let ai = 0; ai < actions.length; ai++) { const a = actions[ai];
      if (a.kind !== "REMOVE_LIQUIDITY" && (!a.amount || parseFloat(a.amount) <= 0)) { failAction(a, ai, a.kind === "CREATE_POOL" ? "Initial price is required for Create Pool" : "Amount is required for every action", "amount"); return; }
      if (a.kind === "ADD_LIQUIDITY" && (!a.amountB || parseFloat(a.amountB) <= 0)) { failAction(a, ai, "Amount B is required for Add Liquidity", "amountB"); return; }
      if (a.kind === "REMOVE_LIQUIDITY" && !a.positionId) { failAction(a, ai, "Select an LP position to remove"); return; }
      if (a.kind === "CREATE_POOL" && (!a.token || !a.tokenTo || a.token === a.tokenTo)) { failAction(a, ai, "Create Pool needs two different tokens"); return; }
      if (a.kind === "CREATE_POOL" && ((a.poolAmountA && !a.poolAmountB) || (!a.poolAmountA && a.poolAmountB))) { failAction(a, ai, "Initial liquidity needs both amounts. Set the initial price first."); return; }
      if ((a.kind === "DEPOSIT_VAULT" || a.kind === "WITHDRAW_VAULT") && !ethers.isAddress(a.vault)) { failAction(a, ai, "Vault address is invalid", "vault"); return; }
      if (a.kind === "DEPOSIT_VAULT" && !a.token) { failAction(a, ai, "Deposit Vault needs an asset token"); return; }
      if (a.kind === "CREATE_TOKEN" && (!a.tokenName.trim() || !a.tokenSymbol.trim())) { failAction(a, ai, "Create Token needs name and symbol", a.tokenName.trim() ? "tokenSymbol" : "tokenName"); return; }
      if (a.kind === "CREATE_TOKEN" && !(Number(a.amount) > 0)) { failAction(a, ai, "Create Token needs a total supply above 0"); return; }
      if (a.kind === "SEND" && !ethers.isAddress(a.to)) { failAction(a, ai, "Recipient address is invalid", "to"); return; }
      if (a.kind === "SEND" && !a.token) { failAction(a, ai, "Token is required"); return; }
      if (a.kind === "SWAP") {
        if (!a.token || !a.tokenTo) { failAction(a, ai, "SWAP needs Token From and Token To"); return; }
        if (a.token === a.tokenTo) { failAction(a, ai, "SWAP Token From and Token To must be different"); return; }
        if (!a.dex) { failAction(a, ai, "SWAP needs DEX"); return; }
        if (a.slippage !== "AUTO") {
          const slip = parseFloat(a.slippage);
          if (isNaN(slip) || slip <= 0 || slip >= 50) { failAction(a, ai, "Max Slippage must be 0 to 50"); return; }
        }
        if (a.dex === "AUTO") {
          const list = routeQuotes[a.id] || [];
          if (list.length === 0) { failAction(a, ai, "No route found. Try another pair."); return; }
        } else {
          const q = quotes[a.id];
          if (q?.error) { failAction(a, ai, "SWAP has no quote: " + q.error); return; }
        }
      }
    }
    try {
      if (paymasterOn && CHAIN_ID !== 421614) { setStatus("Paymaster is only available on Arbitrum Sepolia for now. Turn it off to pay gas in ETH on " + CHAIN.name + "."); return; } setStatus("Building bundle...");
      setTxHash("");
      const injectedWallet = (window as any).__merkleProvider || (window as any).ethereum; if (!dryRun && accountMode !== "LOCAL" && injectedWallet) { try { await injectedWallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x" + CHAIN_ID.toString(16) }] }); const accs: string[] = await injectedWallet.request({ method: "eth_requestAccounts" }); if (!accs[0] || accs[0].toLowerCase() !== wallet.toLowerCase()) { setStatus("Switch your wallet account to " + wallet.slice(0, 6) + "..." + wallet.slice(-4) + ", then execute again."); return; } } catch { setStatus("Switch your wallet to " + CHAIN.name + ", then execute again."); return; } }
      (window as any).__merklePendingApprovals = []; const signer: any = accountMode === "LOCAL" ? getLocalWallet()?.connect(makeProvider()) : await provider!.getSigner(); const actor = accountMode === "SMART" ? smartAddr : accountMode === "LOCAL" ? signer.address : wallet; if (!signer) { setStatus("Local wallet not found. Pick Merkle Local Wallet again."); return; } if (accountMode === "SMART" && !actor) { setStatus("Smart account not derived yet"); return; }
      const deadline = Math.floor(Date.now() / 1000) + 3600;
      const referrer = ethers.ZeroAddress;
      const estimatedGasFee = BigInt(0);
      const rawActions: any[] = [];
      const inBundle = new Map<string, bigint>();
      const creditBundle = (token: string, amount: bigint) => { const k = token.toLowerCase(); inBundle.set(k, (inBundle.get(k) || BigInt(0)) + amount); };
      const pullShortfall = (token: string, amount: bigint) => {
        const k = token.toLowerCase();
        const have = inBundle.get(k) || BigInt(0);
        const used = have < amount ? have : amount;
        inBundle.set(k, have - used);
        if (amount - used > BigInt(0)) rawActions.push({ actionType: 6, adapter: ZERO_ADDRESS, tokenA: token, tokenB: ZERO_ADDRESS, to: ZERO_ADDRESS, amountA: amount - used, amountB: BigInt(0), deadline, data: "0x" });
      };

      for (let ai = 0; ai < actions.length; ai++) { const a = actions[ai];
        if (a.kind === "SEND") {
          if (a.token === "ETH") {
            const amount = ethers.parseEther(a.amount);
            rawActions.push({ actionType: 0, adapter: ZERO_ADDRESS, tokenA: ZERO_ADDRESS, tokenB: ZERO_ADDRESS, to: a.to, amountA: amount, amountB: BigInt(0), deadline, data: "0x" });
          } else {
            const decimals = getTokenDecimals(a.token);
            const amount = ethers.parseUnits(a.amount, decimals);
            pullShortfall(a.token, amount);
            rawActions.push({ actionType: 0, adapter: ZERO_ADDRESS, tokenA: a.token, tokenB: ZERO_ADDRESS, to: a.to, amountA: amount, amountB: BigInt(0), deadline, data: "0x" });
          }
        } else if (a.kind === "WRAP") {
          const amount = ethers.parseEther(a.amount);
          rawActions.push({ actionType: 4, adapter: ZERO_ADDRESS, tokenA: WETH, tokenB: ZERO_ADDRESS, to: actor, amountA: amount, amountB: BigInt(0), deadline, data: "0x" });
          creditBundle(WETH, amount);
        } else if (a.kind === "UNWRAP") {
          const amount = ethers.parseUnits(a.amount, 18);
          pullShortfall(WETH, amount);
          rawActions.push({ actionType: 5, adapter: ZERO_ADDRESS, tokenA: WETH, tokenB: ZERO_ADDRESS, to: actor, amountA: amount, amountB: BigInt(0), deadline, data: "0x" });
        } else if (a.kind === "SWAP") {
          let dex: DexKey;
          let fee: number;
          let quote: bigint;
          let minOut: bigint;
          if (a.dex === "AUTO") {
            let list = routeQuotes[a.id] || [];
            if (list.length === 0) list = await getAllRouteQuotes(a);
            const chosen = list[0];
            dex = chosen.dex;
            fee = chosen.fee;
            quote = chosen.quoteRaw;
            minOut = chosen.minOutRaw;
          } else {
            dex = a.dex as DexKey;
            fee = parseInt(a.fee || "3000", 10);
            const fromIsEthTmp = a.token === "ETH";
            const toIsEthTmp = a.tokenTo === "ETH";
            const tokenInTmp = fromIsEthTmp ? WETH : a.token;
            const tokenOutTmp = toIsEthTmp ? WETH : a.tokenTo;
            const amountInTmp = ethers.parseUnits(a.amount, fromIsEthTmp ? 18 : getTokenDecimals(a.token));
            quote = await getSwapQuote(rpcProvider, dex, tokenInTmp, tokenOutTmp, amountInTmp, fee);
            if (quote <= BigInt(0)) { failAction(a, ai, "No quote for this pair on this DEX. Try another DEX or fee."); return; }
            const slipBps = a.slippage === "AUTO" ? autoSlippageForFee(fee).bps : slipBpsFor(a);
                minOut = (quote * BigInt(10000 - slipBps)) / BigInt(10000);
          }
          const fromIsEth = a.token === "ETH";
          const toIsEth = a.tokenTo === "ETH";
          const tokenIn = fromIsEth ? WETH : a.token;
          const tokenOut = toIsEth ? WETH : a.tokenTo;
          const amountIn = ethers.parseUnits(a.amount, fromIsEth ? 18 : getTokenDecimals(a.token));
          const swapData = "0x";
          if (fromIsEth) {
            const haveWeth = inBundle.get(WETH.toLowerCase()) || BigInt(0);
            if (haveWeth < amountIn) {
              rawActions.push({ actionType: 4, adapter: ZERO_ADDRESS, tokenA: WETH, tokenB: ZERO_ADDRESS, to: actor, amountA: amountIn - haveWeth, amountB: BigInt(0), deadline, data: "0x" });
              creditBundle(WETH, amountIn - haveWeth);
            }
          }
          pullShortfall(tokenIn, amountIn);
          rawActions.push({ actionType: 1, adapter: ADAPTERS[dex], tokenA: tokenIn, tokenB: tokenOut, to: actor, amountA: amountIn, amountB: minOut, deadline, data: swapData });
          creditBundle(tokenOut, minOut);
          if (toIsEth) {
            pullShortfall(WETH, minOut);
            rawActions.push({ actionType: 5, adapter: ZERO_ADDRESS, tokenA: WETH, tokenB: ZERO_ADDRESS, to: actor, amountA: minOut, amountB: BigInt(0), deadline, data: "0x" });
          }
        } else if (a.kind === "ADD_LIQUIDITY") {
          const dex = (a.dex && a.dex !== "AUTO" ? a.dex : "UniswapV3") as DexKey;
          if (dex === "CamelotV2") { failAction(a, ai, "Add Liquidity supports V3 DEXes only. Pick Uniswap V3, Camelot V3, PancakeSwap V3, or SushiSwap V3."); return; }
          const fee = parseInt(a.fee || "3000", 10);
          const spacing = fee === 100 ? 1 : fee === 500 ? 10 : fee === 3000 ? 60 : 200;
          const maxTick = Math.floor(887272 / spacing) * spacing;
          const aIsEth = a.token === "ETH";
          const bIsEth = a.tokenTo === "ETH";
          const tokenA = aIsEth ? WETH : a.token;
          const tokenB = bIsEth ? WETH : a.tokenTo;
          if (!tokenA || !tokenB || tokenA === tokenB) { failAction(a, ai, "Select two different tokens for Add Liquidity."); return; }
          const amountA = ethers.parseUnits(a.amount, aIsEth ? 18 : getTokenDecimals(a.token));
          const amountB = ethers.parseUnits(a.amountB, bIsEth ? 18 : getTokenDecimals(a.tokenTo));
          if (amountA <= BigInt(0) || amountB <= BigInt(0)) { failAction(a, ai, "Enter both amounts for Add Liquidity."); return; }
          if (aIsEth) { rawActions.push({ actionType: 4, adapter: ZERO_ADDRESS, tokenA: WETH, tokenB: ZERO_ADDRESS, to: actor, amountA, amountB: BigInt(0), deadline, data: "0x" }); creditBundle(WETH, amountA); }
          if (bIsEth) { rawActions.push({ actionType: 4, adapter: ZERO_ADDRESS, tokenA: WETH, tokenB: ZERO_ADDRESS, to: actor, amountA: amountB, amountB: BigInt(0), deadline, data: "0x" }); creditBundle(WETH, amountB); }
          pullShortfall(tokenA, amountA);
          pullShortfall(tokenB, amountB);
          const lpData = dex === "CamelotV3" ? ethers.AbiCoder.defaultAbiCoder().encode(["int24", "int24"], [-887220, 887220]) : ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [fee, -maxTick, maxTick]);
          rawActions.push({ actionType: 2, adapter: ADAPTERS[dex], tokenA, tokenB, to: actor, amountA, amountB, deadline, data: lpData });
        } else if (a.kind === "REMOVE_LIQUIDITY") {
          const dex = (a.dex && a.dex !== "AUTO" ? a.dex : "UniswapV3") as DexKey;
          const pos = (lpPositions[a.id] || []).find((x) => x.tokenId === a.positionId);
          if (!pos) { failAction(a, ai, "LP position not found. Rescan positions."); return; }
          const adapter = new ethers.Contract(ADAPTERS[dex], ADAPTER_PM_ABI, rpcProvider);
          const pmAddr: string = await adapter.positionManager();
          const pm = new ethers.Contract(pmAddr, PM_ABI, signer);
          const approved: string = await pm.getApproved(BigInt(pos.tokenId));
          const approvedAll: boolean = await pm.isApprovedForAll(actor, BUNDLER);
          if (approved.toLowerCase() !== BUNDLER.toLowerCase() && !approvedAll) {
            if (dryRun) {
              ((window as any).__merkleSimNftApprovals ||= []).push({ pm: pmAddr, tokenId: String(pos.tokenId) });
              if (accountMode !== "EOA") ((window as any).__merklePendingApprovals ||= []).push({ token: pmAddr, spender: BUNDLER, amount: String(pos.tokenId) });
            } else {
              setStatus(`Approving LP NFT #${pos.tokenId} to bundler...`);
              const approveTx = await pm.approve(BUNDLER, BigInt(pos.tokenId));
              await approveTx.wait();
            }
          }
          if (!pos.raw0 && !pos.raw1) { failAction(a, ai, "LP estimate unavailable. Rescan positions."); return; }
          const slipBps = slipBpsFor(a, { fee: pos.fee });
          const minA = (BigInt(pos.raw0 || "0") * BigInt(10000 - slipBps)) / BigInt(10000);
          const minB = (BigInt(pos.raw1 || "0") * BigInt(10000 - slipBps)) / BigInt(10000);
          const removeData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256", "uint256"], [minA, minB]);
          rawActions.push({ actionType: 3, adapter: ADAPTERS[dex], tokenA: pos.token0, tokenB: pos.token1, to: ZERO_ADDRESS, amountA: BigInt(pos.tokenId), amountB: BigInt(pos.liquidity), deadline, data: removeData });
        } else if (a.kind === "CREATE_POOL") {
          const dex = (a.dex && a.dex !== "AUTO" ? a.dex : "UniswapV3") as DexKey;
          if (dex !== "UniswapV3") { failAction(a, ai, "Create Pool currently supports Uniswap V3 only."); return; }
          const fee = parseInt(a.fee || "3000", 10);
          const decA = getTokenDecimals(a.token);
          const decB = getTokenDecimals(a.tokenTo);
          const priceBperA = parseFloat(a.amount);
          const aIsToken0 = a.token.toLowerCase() < a.tokenTo.toLowerCase();
          const rawPrice = aIsToken0 ? priceBperA * Math.pow(10, decB - decA) : (1 / priceBperA) * Math.pow(10, decA - decB);
          const sqrtPriceX96 = BigInt(Math.floor(Math.sqrt(rawPrice) * Math.pow(2, 96)));
          if (sqrtPriceX96 <= BigInt(0)) { failAction(a, ai, "Initial price is invalid"); return; }
          const poolData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [fee, sqrtPriceX96]);
          rawActions.push({ actionType: 7, adapter: ADAPTERS[dex], tokenA: a.token, tokenB: a.tokenTo, to: ZERO_ADDRESS, amountA: BigInt(0), amountB: BigInt(0), deadline, data: poolData });
          if (a.poolAmountA && a.poolAmountB && parseFloat(a.poolAmountA) > 0 && parseFloat(a.poolAmountB) > 0) {
            const spacing = fee === 100 ? 1 : fee === 500 ? 10 : fee === 3000 ? 60 : 200;
            const maxTick = Math.floor(887272 / spacing) * spacing;
            const liqA = ethers.parseUnits(a.poolAmountA, decA);
            const liqB = ethers.parseUnits(a.poolAmountB, decB);
            pullShortfall(a.token, liqA);
            pullShortfall(a.tokenTo, liqB);
            const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [fee, -maxTick, maxTick]);
            rawActions.push({ actionType: 2, adapter: ADAPTERS[dex], tokenA: a.token, tokenB: a.tokenTo, to: actor, amountA: liqA, amountB: liqB, deadline, data: lpData });
          }
        } else if (a.kind === "DEPOSIT_VAULT") {
          const amount = ethers.parseUnits(a.amount, getTokenDecimals(a.token));
          pullShortfall(a.token, amount);
          rawActions.push({ actionType: 8, adapter: ZERO_ADDRESS, tokenA: a.vault, tokenB: a.token, to: ZERO_ADDRESS, amountA: amount, amountB: BigInt(0), deadline, data: "0x" });
        } else if (a.kind === "WITHDRAW_VAULT") {
          const vaultC = new ethers.Contract(a.vault, VAULT_ABI, rpcProvider);
          const assetAddr: string = await vaultC.asset();
          let assetDec = Number(await vaultC.decimals());
          try { assetDec = Number(await new ethers.Contract(assetAddr, ERC20_ABI, rpcProvider).decimals()); } catch { }
          const wantAssets = ethers.parseUnits(a.amount, assetDec);
          let shares: bigint;
          try { shares = await vaultC.convertToShares(wantAssets); } catch {
            const [supplyRaw, totalRaw] = await Promise.all([vaultC.totalSupply(), vaultC.totalAssets()]);
            shares = totalRaw > BigInt(0) ? (wantAssets * supplyRaw) / totalRaw : wantAssets;
          }
          try {
            const myShares: bigint = await vaultC.balanceOf(actor);
            const myWorth: bigint = await vaultC.convertToAssets(myShares);
            if (wantAssets >= myWorth || shares > myShares) shares = myShares;
          } catch { }
          rawActions.push({ actionType: 6, adapter: ZERO_ADDRESS, tokenA: a.vault, tokenB: ZERO_ADDRESS, to: ZERO_ADDRESS, amountA: shares, amountB: BigInt(0), deadline, data: "0x" });
          rawActions.push({ actionType: 9, adapter: ZERO_ADDRESS, tokenA: a.vault, tokenB: ZERO_ADDRESS, to: ZERO_ADDRESS, amountA: shares, amountB: BigInt(0), deadline, data: "0x" });
        } else if (a.kind === "CREATE_TOKEN") {
          const supply = BigInt(a.amount);
          const tokenData = ethers.AbiCoder.defaultAbiCoder().encode(["string", "string", "uint256", "uint8", "bool", "string"], [a.tokenName.trim(), a.tokenSymbol.trim(), supply, Number(a.tokenDecimals || "18"), !!a.mintable, (a.logoURI || "").trim()]);
          rawActions.push({ actionType: 10, adapter: ZERO_ADDRESS, tokenA: ZERO_ADDRESS, tokenB: ZERO_ADDRESS, to: ZERO_ADDRESS, amountA: BigInt(0), amountB: BigInt(0), deadline, data: tokenData });
          if (a.launchPool) {
            const pct = parseFloat(a.launchPct || "80");
            if (!(pct > 0 && pct <= 100)) { failAction(a, ai, "Supply into pool must be between 0 and 100%."); return; }
            if (!(parseFloat(a.launchAmount || "0") > 0)) { failAction(a, ai, "Enter the initial liquidity amount for the launch pool."); return; }
            const dec = Number(a.tokenDecimals || "18");
            const tokenAmount = (supply * BigInt(10) ** BigInt(dec) * BigInt(Math.round(pct * 100))) / BigInt(10000);
            const pairIsEth = (a.launchPair || "ETH") === "ETH";
            const pairAddr = pairIsEth ? WETH : USDC;
            const pairAmount = ethers.parseUnits(a.launchAmount || "0", pairIsEth ? 18 : getTokenDecimals(USDC));
            const fee = parseInt(a.launchFee || "10000", 10);
            if (pairIsEth) { rawActions.push({ actionType: 4, adapter: ZERO_ADDRESS, tokenA: WETH, tokenB: ZERO_ADDRESS, to: actor, amountA: pairAmount, amountB: BigInt(0), deadline, data: "0x" }); creditBundle(WETH, pairAmount); }
            else pullShortfall(USDC, pairAmount);
            const poolData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [fee, BigInt(0)]);
            rawActions.push({ actionType: 7, adapter: ADAPTERS.UniswapV3, tokenA: NEW_TOKEN, tokenB: pairAddr, to: ZERO_ADDRESS, amountA: tokenAmount, amountB: pairAmount, deadline, data: poolData });
            const spacing = fee === 100 ? 1 : fee === 500 ? 10 : fee === 3000 ? 60 : 200;
            const maxTick = Math.floor(887272 / spacing) * spacing;
            const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [fee, -maxTick, maxTick]);
            rawActions.push({ actionType: 2, adapter: ADAPTERS.UniswapV3, tokenA: NEW_TOKEN, tokenB: pairAddr, to: actor, amountA: tokenAmount, amountB: pairAmount, deadline, data: lpData });
          }
        }
      }
      const ordered = rawActions;
      const mergedPulls = rawActions.filter((x) => x.actionType === 6);
      const createTokenCount = ordered.filter((x) => x.actionType === 10).length;
      const userActionCount = ordered.filter((x) => x.actionType !== 6).length;
      const bundler = new ethers.Contract(BUNDLER, BUNDLER_ABI, signer);
      const preview = await bundler.previewBundleCost(userActionCount, estimatedGasFee, createTokenCount);
      const tip = BigInt(preview[0].toString());
      const factoryFees = BigInt(preview[1].toString());
      const total = BigInt(preview[2].toString()); let userTip = tip; if (tipInput.trim()) { try { userTip = ethers.parseEther(tipInput.trim()); } catch { setStatus("Invalid tip amount."); return; } if (userTip < tip) { setStatus("Tip below minimum. Minimum is " + ethers.formatEther(tip) + " ETH."); return; } } const priorityProtocolFee = (priorityFeeWei * BigInt(estBundleGas)) / BigInt(10); userTip = userTip + priorityProtocolFee;
      let ethNeeded = BigInt(0);
      for (const x of ordered) {
        if (x.actionType === 0 && x.tokenA === ZERO_ADDRESS) ethNeeded += BigInt(x.amountA.toString());
        if (x.actionType === 4) ethNeeded += BigInt(x.amountA.toString());
      }
      const finalValue = userTip + factoryFees + ethNeeded;
      const tokensToApprove = new Set<string>();
      for (const p of mergedPulls) tokensToApprove.add(p.tokenA);
      for (const tokenAddr of tokensToApprove) {
        const token = new ethers.Contract(tokenAddr, ERC20_ABI, signer);
        const allowance: bigint = await new ethers.Contract(tokenAddr, ERC20_ABI, rpcProvider).allowance(actor, BUNDLER);
        if (allowance < ethers.MaxUint256 / BigInt(2)) {
          if (dryRun && accountMode === "EOA") { ((window as any).__merkleSimApprovals ||= []).push(tokenAddr); continue; }
          setStatus(`Approving ${tokenAddr.slice(0, 6)}...`);
          if (accountMode === "SMART" || accountMode === "LOCAL") {
            const data = token.interface.encodeFunctionData("approve", [BUNDLER, ethers.MaxUint256]);
            const ownCode = await rpcProvider.getCode(accountMode === "LOCAL" ? actor : wallet);
            const impl = ownCode.startsWith("0xef0100") ? "0x" + ownCode.slice(8) : "";
            if (!impl && accountMode !== "LOCAL") { setStatus("Upgrade your wallet to a smart account first, then execute in Smart mode."); return; } if (impl && impl.toLowerCase() !== "0x63c0c19a282a1b52b07dd5a65b58948a07dae32b" && impl.toLowerCase() !== "0xbb6be4ecf4deb3f37462a89088d67aa2073499f1" && impl.toLowerCase() !== "0x4a4731990e11e9422ca4fe1b4b1bcec721977b2d") { setStatus("Smart mode is not available for this wallet delegation yet. Switch to EOA mode, or revoke the existing delegation first."); return; }
            if (accountMode === "LOCAL" || dryRun) { ((window as any).__merklePendingApprovals ||= []).push({ token: tokenAddr, spender: BUNDLER }); } else { const fdA = await rpcProvider.getFeeData(); const mfA = (fdA.maxFeePerGas || fdA.gasPrice || BigInt(100000000)) * BigInt(2); const approveTx = await token.approve(BUNDLER, ethers.MaxUint256, { maxFeePerGas: mfA, maxPriorityFeePerGas: fdA.maxPriorityFeePerGas && fdA.maxPriorityFeePerGas < mfA ? fdA.maxPriorityFeePerGas : BigInt(0) }); await approveTx.wait(); }
          } else {
            const fdA = await rpcProvider.getFeeData(); const mfA = (fdA.maxFeePerGas || fdA.gasPrice || BigInt(100000000)) * BigInt(2); const approveTx = await token.approve(BUNDLER, ethers.MaxUint256, { maxFeePerGas: mfA, maxPriorityFeePerGas: fdA.maxPriorityFeePerGas && fdA.maxPriorityFeePerGas < mfA ? fdA.maxPriorityFeePerGas : BigInt(0) });
            await approveTx.wait();
          }
        }
      }
      const cleanActions = ordered.map((x) => ({
        actionType: x.actionType, adapter: x.adapter, tokenA: x.tokenA, tokenB: x.tokenB,
        to: x.to, amountA: x.amountA, amountB: x.amountB, deadline: x.deadline ?? deadline, data: x.data,
      }));
      const pullTotals = new Map<string, bigint>();
      for (const x of cleanActions) {
        if (x.actionType === 6 && x.tokenA && x.tokenA !== ZERO_ADDRESS) {
          const k = x.tokenA.toLowerCase();
          pullTotals.set(k, (pullTotals.get(k) || BigInt(0)) + BigInt(x.amountA));
        }
      }
      for (const [tokenAddr, needed] of pullTotals) {
        const bal: bigint = await new ethers.Contract(tokenAddr, ERC20_ABI, rpcProvider).balanceOf(actor);
        if (needed > bal) {
          const dec = getTokenDecimals(tokenAddr);
          const sym = tokens.find((t: any) => t.address.toLowerCase() === tokenAddr)?.symbol || tokenAddr.slice(0, 6) + "..." + tokenAddr.slice(-4);
          const fmtAmt = (v: bigint) => Number(ethers.formatUnits(v, dec)).toLocaleString("en-US", { maximumFractionDigits: 6 }); setStatus("Insufficient " + sym + " balance: need " + fmtAmt(needed) + ", have " + fmtAmt(bal) + ".");
          return;
        }
      }
      if (dryRun) {
        setStatus("Simulating...");
        if (accountMode === "SMART" || accountMode === "LOCAL") {
          const simCode = await rpcProvider.getCode(actor);
          const simImpl = simCode.startsWith("0xef0100") ? "0x" + simCode.slice(8) : "";
          const simMerkle = simImpl.toLowerCase() === "0xbb6be4ecf4deb3f37462a89088d67aa2073499f1";
          if (simMerkle && !paymasterOn) {
            const simFee = await rpcProvider.getFeeData();
            const simMaxFee = (simFee.maxFeePerGas || simFee.gasPrice || BigInt(100000000)) * BigInt(2);
            const simEthBal: bigint = await rpcProvider.getBalance(actor);
            if (simEthBal < finalValue + simMaxFee * BigInt(700000)) { setStatus("Simulation failed: insufficient ETH balance for gas. Paymaster is off, so gas and tip are paid in ETH from this wallet. Top up ETH, or turn Pay gas in USDC (paymaster) back on."); return; }
          } else if (simMerkle || accountMode === "LOCAL") {
            const simPm = new ethers.Contract(CONTRACTS.paymaster, ["function usdcCostForEth(uint256) view returns (uint256,uint256)"], rpcProvider);
            const simUsdc = new ethers.Contract(USDC_ADDRESS, ERC20_ABI, rpcProvider);
            const simNeed: bigint = (await simPm.usdcCostForEth(finalValue + ethers.parseEther("0.00002")))[0];
            const simBal: bigint = await simUsdc.balanceOf(actor);
            if (simBal < simNeed) { setStatus("Simulation failed: insufficient USDC for paymaster gas. Need about " + ethers.formatUnits(simNeed, USDC_DECIMALS) + " USDC, have " + ethers.formatUnits(simBal, USDC_DECIMALS) + " USDC."); return; }
          }
        }
        if (accountMode === "SMART" || accountMode === "LOCAL") {
          const simData = bundler.interface.encodeFunctionData("executeActionsWithTip", [cleanActions, true, referrer, userTip, estimatedGasFee]);
          const actorBalance = await rpcProvider.getBalance(actor);
          if (accountMode === "LOCAL" || ((window as any).__merklePendingApprovals || []).length > 0) {
            const pendingSim: any[] = (window as any).__merklePendingApprovals || [];
            const approveSimIface = new ethers.Interface(["function approve(address,uint256) returns (bool)"]);
            const simCalls = [...pendingSim.map((x) => [x.token, BigInt(0), approveSimIface.encodeFunctionData("approve", [x.spender, x.amount ? BigInt(x.amount) : ethers.MaxUint256])]), [BUNDLER, finalValue, simData]];
            const simExecutionData = ethers.AbiCoder.defaultAbiCoder().encode(["tuple(address,uint256,bytes)[]"], [simCalls]);
            const simBatchIface = new ethers.Interface(["function execute(bytes32,bytes) external"]);
            const simCallData = simBatchIface.encodeFunctionData("execute", ["0x01" + "00".repeat(31), simExecutionData]);
            await rpcSend("eth_call", [{ from: actor, to: actor, data: simCallData, value: "0x0" }, "latest", { [actor]: { balance: ethers.toQuantity(actorBalance + finalValue) } }]);
          } else {
            await rpcSend("eth_call", [{ from: actor, to: BUNDLER, data: simData, value: ethers.toQuantity(finalValue) }, "latest", { [actor]: { balance: ethers.toQuantity(actorBalance + finalValue) } }]);
          }
        } else {
          const simApprovals: string[] = (window as any).__merkleSimApprovals || [];
          const simNfts: any[] = (window as any).__merkleSimNftApprovals || [];
          if (!simApprovals.length && !simNfts.length) {
            await bundler.executeActionsWithTip.staticCall(cleanActions, true, referrer, userTip, estimatedGasFee, { value: finalValue, from: actor });
          } else {
            const simData2 = bundler.interface.encodeFunctionData("executeActionsWithTip", [cleanActions, true, referrer, userTip, estimatedGasFee]);
            const overrides: any = {};
            let slotCache: any = {};
            try { slotCache = JSON.parse(localStorage.getItem("merklefi_sim_slots") || "{}"); } catch { slotCache = {}; }
            const erc20Iface = new ethers.Interface(["function allowance(address,address) view returns (uint256)"]);
            for (const t of simApprovals) {
              const key = "erc20:" + t.toLowerCase();
              const bases = slotCache[key] !== undefined ? [slotCache[key]] : Array.from({ length: 31 }, (_, i) => i);
              for (const base of bases) {
                const inner = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256"], [actor, base]));
                const slot = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["address", "bytes32"], [BUNDLER, inner]));
                const ov = { [t]: { stateDiff: { [slot]: ethers.toBeHex(ethers.MaxUint256, 32) } } };
                try {
                  const res: string = await rpcSend("eth_call", [{ from: actor, to: t, data: erc20Iface.encodeFunctionData("allowance", [actor, BUNDLER]) }, "latest", ov]);
                  if (BigInt(res) === ethers.MaxUint256) { overrides[t] = ov[t]; slotCache[key] = base; break; }
                } catch { }
              }
            }
            const erc721Iface = new ethers.Interface(["function isApprovedForAll(address,address) view returns (bool)"]);
            for (const n of simNfts) {
              const key = "erc721all:" + n.pm.toLowerCase();
              const bases = slotCache[key] !== undefined ? [slotCache[key]] : Array.from({ length: 31 }, (_, i) => i);
              for (const base of bases) {
                const inner = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256"], [actor, base]));
                const slot = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["address", "bytes32"], [BUNDLER, inner]));
                const ov = { [n.pm]: { stateDiff: { [slot]: ethers.toBeHex(BigInt(1), 32) } } };
                try {
                  const res: string = await rpcSend("eth_call", [{ from: actor, to: n.pm, data: erc721Iface.encodeFunctionData("isApprovedForAll", [actor, BUNDLER]) }, "latest", ov]);
                  if (res && BigInt(res) === BigInt(1)) { overrides[n.pm] = ov[n.pm]; slotCache[key] = base; break; }
                } catch { }
              }
            }
            try { localStorage.setItem("merklefi_sim_slots", JSON.stringify(slotCache)); } catch { }
            console.warn("SIM overrides found:", Object.keys(overrides), "simNfts:", simNfts, "simApprovals:", simApprovals);             try {               await rpcSend("eth_call", [{ from: actor, to: BUNDLER, data: simData2, value: ethers.toQuantity(finalValue) }, "latest", overrides]);             } catch (simErr: any) {               const simData3 = bundler.interface.encodeFunctionData("executeActionsWithTip", [cleanActions, false, referrer, userTip, estimatedGasFee]);               try {                 await rpcSend("eth_call", [{ from: actor, to: BUNDLER, data: simData3, value: ethers.toQuantity(finalValue) }, "latest", overrides]);               } catch (innerErr: any) {                 console.warn("SIM inner revert:", innerErr?.info?.error?.data || innerErr?.error?.data || innerErr?.data || innerErr?.message || innerErr);                 throw innerErr;               }               throw simErr;             }
          }
        }
        const simApprovalsList = [...[...((window as any).__merkleSimApprovals || []), ...(((window as any).__merklePendingApprovals || []).filter((x: any) => !x.amount).map((x: any) => x.token))].map((addr: string) => tokens.find((t: any) => t.address.toLowerCase() === addr.toLowerCase())?.symbol || addr.slice(0, 6) + "..." + addr.slice(-4)), ...(((window as any).__merkleSimNftApprovals || []).map((x: any) => "LP NFT #" + x.tokenId))];         setStatus([           "Simulation OK",           "Actions: " + userActionCount,           "Approval needed: " + (simApprovalsList.length ? simApprovalsList.join(", ") : "None"),           "TIP: " + ethers.formatEther(userTip) + " ETH",           factoryFees > 0n ? "Factory fee: " + ethers.formatEther(factoryFees) + " ETH" : "",           ethNeeded > 0n ? "Action ETH: " + ethers.formatEther(ethNeeded) + " ETH" : "",           "Total: " + ethers.formatEther(userTip + factoryFees + ethNeeded) + " ETH" + (paymasterOn && accountMode !== "EOA" ? " (charged in USDC via paymaster)" : " (from wallet)"),           "Safe to execute" + (simApprovalsList.length && accountMode === "EOA" ? ". Approval will be step 1 of 2." : "."),         ].filter(Boolean).join("\n"));
        return;
      }
      setStatus(`Sending bundle... TIP ${ethers.formatEther(userTip)} ETH + factory ${ethers.formatEther(factoryFees)} ETH`);
      let tx: any;
      if (accountMode === "SMART" || accountMode === "LOCAL") {
        const PAYMASTER_USDC = USDC_ADDRESS;
        const PAYMASTER = CONTRACTS.paymaster;
        const ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
        const MM_DELEGATOR = "0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B";
        const ownCode = await rpcProvider.getCode(accountMode === "LOCAL" ? actor : wallet);
        const impl = ownCode.startsWith("0xef0100") ? "0x" + ownCode.slice(8) : "";
        const isMetaMaskDelegated = impl.toLowerCase() === MM_DELEGATOR.toLowerCase(); const MERKLE_IMPL_V2 = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1"; const isMerkleDelegated = impl.toLowerCase() === MERKLE_IMPL_V2.toLowerCase() || (accountMode === "LOCAL" && !impl);
        if (!impl && accountMode !== "LOCAL") { setStatus("Upgrade your wallet to a smart account first, then execute in Smart mode."); return; } if (impl && !isMetaMaskDelegated && !isMerkleDelegated && impl.toLowerCase() !== "0x4a4731990e11e9422ca4fe1b4b1bcec721977b2d") { setStatus("Smart mode is not available for this wallet delegation yet. Switch to EOA mode, or revoke the existing delegation first."); return; }
        const bundlerIface = new ethers.Interface(BUNDLER_ABI);
        const innerData = bundlerIface.encodeFunctionData("executeActionsWithTip", [cleanActions, atomic, referrer, userTip, paymasterOn ? estimatedGasFee : BigInt(0)]);
        const feeData = await rpcProvider.getFeeData();
        const latestBlock = await rpcProvider.getBlock("latest"); const baseFee = latestBlock?.baseFeePerGas || feeData.gasPrice || BigInt(100000000); const maxFee = (baseFee * BigInt(125)) / BigInt(100) + priorityFeeWei;
        const priorityFee = priorityFeeWei;
        const usdcC = new ethers.Contract(PAYMASTER_USDC, ERC20_ABI, rpcProvider);
        const BATCH_MODE = "0x01" + "00".repeat(31);
        const encodeBatch = (calls: any[]) => {
          const executionData = ethers.AbiCoder.defaultAbiCoder().encode(
            ["tuple(address,uint256,bytes)[]"],
            [calls]
          );
          const iface = new ethers.Interface(["function execute(bytes32,bytes) external"]);
          return iface.encodeFunctionData("execute", [BATCH_MODE, executionData]);
        };
        if (isMetaMaskDelegated) { setStatus("This wallet is delegated to MetaMask smart account. MetaMask blocks external apps from signing UserOps for it, so gas in USDC is not available here. Use EOA mode, or use a Merkle local wallet."); return; }
          if (isMerkleDelegated) {
          const usdcAllow: bigint = paymasterOn ? await usdcC.allowance(actor, PAYMASTER) : ethers.MaxUint256;
          if (usdcAllow < ethers.MaxUint256 / BigInt(2)) {
            setStatus("Approving USDC to paymaster...");
            const approveData = usdcC.interface.encodeFunctionData("approve", [PAYMASTER, ethers.MaxUint256]);
            if (accountMode === "LOCAL") {
              const epA = new ethers.Contract(ENTRYPOINT_V07, ["function getNonce(address,uint192) view returns (uint256)"], rpcProvider);
              const nonceA: bigint = await epA.getNonce(actor, 0);
              const callDataA = encodeBatch([[PAYMASTER_USDC, BigInt(0), approveData]]);
              const gasLimitsA = ethers.zeroPadValue(ethers.toBeHex((BigInt(100000) << BigInt(128)) | BigInt(100000)), 32);
              const gasFeesA = ethers.zeroPadValue(ethers.toBeHex((priorityFee << BigInt(128)) | maxFee), 32);
              const sigA = await signer.signTypedData(
                { name: "Merkle7702Account", version: "1", chainId: CHAIN_ID, verifyingContract: MERKLE_IMPL_V2 },
                { UserOperation: [
                  { name: "sender", type: "address" },
                  { name: "nonce", type: "uint256" },
                  { name: "initCodeHash", type: "bytes32" },
                  { name: "callDataHash", type: "bytes32" },
                  { name: "accountGasLimits", type: "bytes32" },
                  { name: "preVerificationGas", type: "uint256" },
                  { name: "gasFees", type: "bytes32" },
                  { name: "paymasterAndDataHash", type: "bytes32" },
                  { name: "entryPoint", type: "address" },
                ] },
                { sender: actor, nonce: nonceA, initCodeHash: ethers.keccak256("0x"), callDataHash: ethers.keccak256(callDataA), accountGasLimits: gasLimitsA, preVerificationGas: BigInt(35000), gasFees: gasFeesA, paymasterAndDataHash: ethers.keccak256("0x"), entryPoint: ENTRYPOINT_V07 }
              );
              const approveOp: any = [actor, nonceA, "0x", callDataA, gasLimitsA, BigInt(35000), gasFeesA, "0x", sigA];
              const sponsorRes = await fetch("/api/sponsor-approve", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userOp: approveOp.map((v: any) => typeof v === "bigint" ? v.toString() : v), authorization: !impl ? signAuthorization(getLocalWallet() as any, await rpcProvider.getTransactionCount(actor)) : undefined }),
              });
              const sponsorData = await sponsorRes.json().catch(() => ({}));
              if (!sponsorRes.ok || !sponsorData.hash) throw new Error(sponsorData.error || "Sponsored approve failed");
              await rpcProvider.waitForTransaction(sponsorData.hash);
              setStatus("USDC approved to paymaster. Sending bundle...");
            } else {
            const fdB = await rpcProvider.getFeeData(); const mfB = (fdB.maxFeePerGas || fdB.gasPrice || BigInt(100000000)) * BigInt(2); const atx = await signer.sendTransaction({ maxFeePerGas: mfB, maxPriorityFeePerGas: fdB.maxPriorityFeePerGas && fdB.maxPriorityFeePerGas < mfB ? fdB.maxPriorityFeePerGas : BigInt(0),
              to: PAYMASTER_USDC,
              data: approveData,
            });
            await atx.wait(); }
          }
          const ep = new ethers.Contract(ENTRYPOINT_V07, [
            "function getNonce(address,uint192) view returns (uint256)",
          ], rpcProvider);
          const nonce: bigint = await ep.getNonce(actor, 0);
          const pendingApprovals: any[] = (window as any).__merklePendingApprovals || []; const approveIface = new ethers.Interface(["function approve(address,uint256) returns (bool)"]); const callData = encodeBatch([...pendingApprovals.map((x) => [x.token, BigInt(0), approveIface.encodeFunctionData("approve", [x.spender, ethers.MaxUint256])]), [BUNDLER, finalValue, innerData]]);
          const heavyCount = ordered.filter((x) => [1, 2, 3, 7, 10].includes(x.actionType)).length; let callGas = BigInt(200000 + 150000 * userActionCount + 250000 * heavyCount); try { const est = await rpcProvider.estimateGas({ from: ENTRYPOINT_V07, to: actor, data: callData }); const estBuffered = (est * BigInt(120)) / BigInt(100); if (estBuffered > callGas) callGas = estBuffered; } catch {} if (callGas < BigInt(200000)) callGas = BigInt(200000); if (callGas > BigInt(2000000)) callGas = BigInt(2000000); const accountGasLimits = ethers.zeroPadValue(
            ethers.toBeHex((BigInt(100000) << BigInt(128)) | callGas), 32
          );
          const gasFees = ethers.zeroPadValue(
            ethers.toBeHex((priorityFee << BigInt(128)) | maxFee), 32
          );
          if (!paymasterOn) { const ethBal: bigint = await rpcProvider.getBalance(actor); const ethNeededTotal = finalValue + maxFee * BigInt(700000); if (ethBal < ethNeededTotal) { setStatus("Insufficient ETH balance for gas. Paymaster is off, so gas and tip are paid in ETH from this wallet. Top up ETH, or turn Pay gas in USDC (paymaster) back on."); return; } }
          const paymasterAndData = !paymasterOn ? "0x" : PAYMASTER
            + ethers.zeroPadValue(ethers.toBeHex(110000), 16).slice(2)
            + ethers.zeroPadValue(ethers.toBeHex(90000), 16).slice(2)
            + ethers.zeroPadValue(ethers.toBeHex(userActionCount), 32).slice(2)
            + ethers.zeroPadValue(ethers.toBeHex(estimatedGasFee), 32).slice(2)
            + ethers.zeroPadValue(ethers.toBeHex(finalValue), 32).slice(2);
          const userOp: any = [actor, nonce, "0x", callData, accountGasLimits, BigInt(35000), gasFees, paymasterAndData, "0x"];
          userOp[8] = isMetaMaskDelegated
            ? await signer.signTypedData(
                { name: "EIP7702StatelessDeleGator", version: "1", chainId: CHAIN_ID, verifyingContract: actor },
                { PackedUserOperation: [
                  { name: "sender", type: "address" },
                  { name: "nonce", type: "uint256" },
                  { name: "initCode", type: "bytes" },
                  { name: "callData", type: "bytes" },
                  { name: "accountGasLimits", type: "bytes32" },
                  { name: "preVerificationGas", type: "uint256" },
                  { name: "gasFees", type: "bytes32" },
                  { name: "paymasterAndData", type: "bytes" },
                  { name: "entryPoint", type: "address" },
                ] },
                { sender: actor, nonce, initCode: "0x", callData, accountGasLimits, preVerificationGas: BigInt(35000), gasFees, paymasterAndData, entryPoint: ENTRYPOINT_V07 }
              )
            : await signer.signTypedData(
                { name: "Merkle7702Account", version: "1", chainId: CHAIN_ID, verifyingContract: MERKLE_IMPL_V2 },
                { UserOperation: [
                  { name: "sender", type: "address" },
                  { name: "nonce", type: "uint256" },
                  { name: "initCodeHash", type: "bytes32" },
                  { name: "callDataHash", type: "bytes32" },
                  { name: "accountGasLimits", type: "bytes32" },
                  { name: "preVerificationGas", type: "uint256" },
                  { name: "gasFees", type: "bytes32" },
                  { name: "paymasterAndDataHash", type: "bytes32" },
                  { name: "entryPoint", type: "address" },
                ] },
                { sender: actor, nonce, initCodeHash: ethers.keccak256("0x"), callDataHash: ethers.keccak256(callData), accountGasLimits, preVerificationGas: BigInt(35000), gasFees, paymasterAndDataHash: ethers.keccak256(paymasterAndData), entryPoint: ENTRYPOINT_V07 }
              );
const pendingUpgrade = accountMode === "LOCAL" && (await rpcProvider.getCode(actor)) === "0x" ? signAuthorization(getLocalWallet() as any, await rpcProvider.getTransactionCount(actor)) : undefined;
          if (pendingUpgrade) setStatus("First bundle upgrades this wallet to EIP-7702, gas in USDC...");
          else setStatus("Submitting UserOp via relayer, gas in USDC...");
          const relayRes = await fetch("/api/relay", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              version: 7,
              authorization: pendingUpgrade,
              userOp: userOp.map((v: any) => typeof v === "bigint" ? v.toString() : v),
            }),
          });
          const relayData = await relayRes.json().catch(() => ({}));
          if (!relayRes.ok || !relayData.hash) throw new Error(relayData.error || "Relayer failed");
          tx = { hash: relayData.hash, wait: async () => rpcProvider.waitForTransaction(relayData.hash) };
        } else {
          const pmc = new ethers.Contract(PAYMASTER_LEGACY, ["function isSponsored(address) view returns (bool)"], rpcProvider);
          if (!(await pmc.isSponsored(actor))) { setStatus("Smart account is not sponsored by paymaster yet: " + actor); return; }
          const usdcAllow: bigint = await usdcC.allowance(actor, PAYMASTER_LEGACY);
          if (usdcAllow < ethers.MaxUint256 / BigInt(2)) {
            setStatus("Approving USDC to paymaster...");
            const fdC = await rpcProvider.getFeeData(); const mfC = (fdC.maxFeePerGas || fdC.gasPrice || BigInt(100000000)) * BigInt(2); const atx = await (usdcC.connect(signer) as any).approve(PAYMASTER_LEGACY, ethers.MaxUint256, { maxFeePerGas: mfC, maxPriorityFeePerGas: fdC.maxPriorityFeePerGas && fdC.maxPriorityFeePerGas < mfC ? fdC.maxPriorityFeePerGas : BigInt(0) });
            await atx.wait();
          }
          const ep = new ethers.Contract(ENTRYPOINT_V06, [
            "function getNonce(address,uint192) view returns (uint256)",
            "function getUserOpHash(tuple(address,uint256,bytes,bytes,uint256,uint256,uint256,uint256,uint256,bytes,bytes)) view returns (bytes32)",
            "function handleOps(tuple(address,uint256,bytes,bytes,uint256,uint256,uint256,uint256,uint256,bytes,bytes)[],address) external",
          ], signer);
          const nonce: bigint = await ep.getNonce(actor, 0);
          const deployed = (await rpcProvider.getCode(actor)) !== "0x";
          const factoryIface = new ethers.Interface(["function createAccount(address,uint256) returns (address)"]);
          const initCode = deployed ? "0x" : SMART_ACCOUNT_FACTORY + factoryIface.encodeFunctionData("createAccount", [wallet, SMART_ACCOUNT_SALT]).slice(2);
          const acctIface = new ethers.Interface(["function execute(address,uint256,bytes) external"]);
          const callData = acctIface.encodeFunctionData("execute", [BUNDLER, finalValue, innerData]);
          if (!paymasterOn) { const ethBal: bigint = await rpcProvider.getBalance(actor); const ethNeededTotal = finalValue + maxFee * BigInt(700000); if (ethBal < ethNeededTotal) { setStatus("Insufficient ETH balance for gas. Paymaster is off, so gas and tip are paid in ETH from this wallet. Top up ETH, or turn Pay gas in USDC (paymaster) back on."); return; } }
          const paymasterAndData = !paymasterOn ? "0x" : PAYMASTER_LEGACY + ethers.zeroPadValue(ethers.toBeHex(userActionCount), 32).slice(2) + ethers.zeroPadValue(ethers.toBeHex(estimatedGasFee), 32).slice(2);
          const userOp: any = [actor, nonce, initCode, callData, BigInt(500000), BigInt(150000), BigInt(35000), maxFee, priorityFee, paymasterAndData, "0x"];
          const opHash: string = await ep.getUserOpHash(userOp);
          userOp[10] = await signer.signMessage(ethers.getBytes(opHash));
const pendingUpgrade = accountMode === "LOCAL" && (await rpcProvider.getCode(actor)) === "0x" ? signAuthorization(getLocalWallet() as any, await rpcProvider.getTransactionCount(actor)) : undefined;
          if (pendingUpgrade) setStatus("First bundle upgrades this wallet to EIP-7702, gas in USDC...");
          else setStatus("Submitting UserOp via relayer, gas in USDC...");
          const relayRes = await fetch("/api/relay", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userOp: userOp.map((v: any) => typeof v === "bigint" ? v.toString() : v) }),
          });
          const relayData = await relayRes.json().catch(() => ({}));
          if (!relayRes.ok || !relayData.hash) throw new Error(relayData.error || "Relayer failed");
          tx = { hash: relayData.hash, wait: async () => rpcProvider.waitForTransaction(relayData.hash) };
        }
      } else {
        const fd = await rpcProvider.getFeeData(); const mf = (fd.maxFeePerGas || fd.gasPrice || BigInt(100000000)) * BigInt(2); tx = await bundler.executeActionsWithTip(cleanActions, atomic, referrer, userTip, estimatedGasFee, { value: finalValue, gasLimit: 9000000, maxFeePerGas: mf + priorityFeeWei, maxPriorityFeePerGas: priorityFeeWei });
      }
      setStatus("Bundle sent, waiting for confirmation...");
      setTxHash(tx.hash);
      const receipt = await tx.wait();
      const userOpTopic = ethers.id("UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)");
      const userOpLog = (receipt.logs || []).find((log: any) => log.topics[0] === userOpTopic);
      const userOpFailed = userOpLog ? !ethers.AbiCoder.defaultAbiCoder().decode(["uint256", "bool", "uint256", "uint256"], userOpLog.data)[1] : false;
      if (receipt.status === 1 && userOpFailed) {
        setStatus("Bundle failed inside the UserOp. Gas was charged, but no action executed. Tx: " + tx.hash);
      } else if (receipt.status === 1) {
        setStatus(`Bundle success. Tx: ${tx.hash}`); setLastBundle(actions); clearActions(); setTipInput(""); if (accountMode === "LOCAL") setDelegatedImpl("0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1");
        try {
          const tcTopic = ethers.id("TokenCreated(address,address,string,string,uint256)");
          const pcTopic = ethers.id("PoolCreated(address,address,uint24,int24,address)");
          const trTopic = ethers.id("Transfer(address,address,uint256)");
          const out: { token?: string; pool?: string; lpId?: string } = {};
          for (const log of receipt.logs || []) {
            if (log.topics[0] === tcTopic && log.topics[2]) out.token = ethers.getAddress("0x" + log.topics[2].slice(26));
            if (log.topics[0] === pcTopic) out.pool = ethers.getAddress("0x" + log.data.slice(-40));
            if (log.topics[0] === trTopic && log.topics.length === 4 && ("0x" + log.topics[1].slice(26)).toLowerCase() === BUNDLER.toLowerCase() && ("0x" + log.topics[2].slice(26)).toLowerCase() === actor.toLowerCase()) out.lpId = BigInt(log.topics[3]).toString();
          }
          setResult(out);
        } catch {}
        await redeemUsdcFee();
        await loadAllTokens(actor);
      } else {
        setStatus("Bundle failed on-chain. Tx: " + tx.hash);
      }
    } catch (e: any) {
      console.error(e); const msg = (e?.code ? e.code + " | " : "") + (e?.info?.error?.message || e?.error?.message || e?.reason || e?.shortMessage || e?.message || "Unknown error") + " || " + JSON.stringify(e?.info?.error || e?.error || {}).slice(0, 250);
      const rawErr = String(msg) + " " + JSON.stringify(e || {}, (k, v) => typeof v === "bigint" ? v.toString() : v).slice(0, 2000);
      let friendly = "";
      const atomicMatch = rawErr.match(/2423c735([0-9a-fA-F]{64})/);
      if (atomicMatch) friendly = "Action " + (parseInt(atomicMatch[1], 16) + 1) + " would fail. Check token balance and allowance for that action.";
      else if (rawErr.includes("e450d38c")) friendly = "Insufficient token balance for this bundle.";
      else if (rawErr.includes("fb8f41b2")) friendly = "Insufficient token allowance. Approve the bundler first.";
      else if (/insufficient funds/i.test(rawErr)) friendly = "Insufficient balance to cover gas and fees.";
      else if (/user rejected|denied/i.test(rawErr)) friendly = "Request rejected in wallet.";
      else if (/429|rate limit|too many requests|capacity/i.test(rawErr)) friendly = "Network is busy right now. Wait a few seconds and try again.";
      else if (/timeout|timed out|network|fetch failed|failed to fetch|econnreset|socket/i.test(rawErr)) friendly = "Connection problem. Check your internet and try again.";
      else if (/slippage|too little received|insufficient output|minimum amount/i.test(rawErr)) friendly = "Price moved too much. Increase slippage or reduce the amount.";
      else if (/expired|deadline/i.test(rawErr)) friendly = "Quote expired. Refresh and try again.";
      else if (/insufficient liquidity|no liquidity|pool does not exist/i.test(rawErr)) friendly = "Not enough liquidity for this pair.";
      else if (/nonce/i.test(rawErr)) friendly = "Wallet nonce conflict. Wait for the pending transaction, then retry.";
      else if (/execution reverted|call exception|revert/i.test(rawErr)) friendly = "This bundle would fail on-chain. Check balances, allowance, and amounts.";
      setStatus((dryRun ? "Simulation failed: " : "Bundle failed: ") + (friendly || "Something went wrong. Please try again."));
    }
  }

    function tokenIcon(symbol: string, size: number) {
    const src = TOKEN_LOGOS[symbol.toUpperCase()];
    if (src) return <img src={src} alt={symbol} width={size} height={size} style={{ borderRadius: 999, flexShrink: 0 }} />;
    return <span style={{ width: size, height: size, borderRadius: 999, background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: size * 0.42, flexShrink: 0 }}>{symbol.slice(0, 1)}</span>;
  }

  function renderTokenPicker(action: Action, field: "token" | "tokenTo", includeEth: boolean, placeholder: string, excludeAddress?: string) {
    const key = action.id + ":" + field;
    const open = openPicker === key;
    const value = action[field];
    const selected = value === "ETH" ? { symbol: "ETH", balance: ethBalance || "0" } : [...tokens, ...spamTokens].find((t) => t.address === value);
    const pick = (v: string) => { setOpenPicker(null); setPickerQuery(""); if (v === "__CUSTOM__") { setCustomFor({ id: action.id, field }); } else { setCustomFor(null); updateAction(action.id, { [field]: v } as Partial<Action>); } };
    const row = (v: string, symbol: string, balance: string) => (
      <button key={v} type="button" onClick={() => pick(v)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", padding: "10px 14px", border: "none", borderTop: "1px solid var(--border)", background: value === v ? "rgba(var(--accent-rgb),0.12)" : "transparent", cursor: "pointer", fontFamily: FONT }}>
        {tokenIcon(symbol, 26)}
        <span style={{ fontWeight: 700, color: "var(--text)", fontSize: 14 }}>{symbol}</span>
        <span style={{ marginLeft: "auto", color: "var(--muted)", fontSize: 13, fontWeight: 600 }}>{Number(balance || 0).toLocaleString("en-US", { maximumFractionDigits: 6 })}</span>
      </button>
    );
    return (
      <div style={{ position: "relative", marginTop: 10 }}>
        <button type="button" onClick={() => { setOpenPicker(open ? null : key); setPickerQuery(""); }} style={{ ...INPUT_STYLE, marginTop: 0, display: "flex", alignItems: "center", gap: 10, cursor: "pointer", textAlign: "left", fontFamily: FONT }}>
          {selected ? <>{tokenIcon(selected.symbol, 24)}<span style={{ fontWeight: 700 }}>{selected.symbol}</span></> : <span style={{ color: "var(--muted)" }}>{placeholder}</span>}
          <span style={{ marginLeft: "auto", color: "var(--muted)", fontSize: 12 }}>{"\u25BE"}</span>
        </button>
        {open && (
          <div style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, zIndex: 40, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, overflow: "hidden", boxShadow: "0 12px 32px rgba(15,35,64,0.14)", maxHeight: 320, overflowY: "auto" }}>
            <div style={{ position: "sticky", top: 0, zIndex: 2, background: "var(--surface)", padding: 10, borderBottom: "1px solid var(--border)" }}>
              <input autoFocus value={pickerQuery} onChange={(e) => setPickerQuery(e.target.value)} placeholder="Search symbol or paste address" style={{ width: "100%", padding: "10px 14px", borderRadius: 999, border: "1px solid var(--surface-2)", boxSizing: "border-box", outline: "none", fontSize: 14, fontFamily: FONT, color: "var(--text)", background: "var(--bg)" }} />
              
            </div>
            {includeEth && "eth".includes(pickerQuery.trim().toLowerCase()) && row("ETH", "ETH", ethBalance || "0")}
            {visibleTokens().filter((t) => t.address.toLowerCase() !== (excludeAddress || "").toLowerCase()).filter((t) => { const q = pickerQuery.trim().toLowerCase(); return !q || t.symbol.toLowerCase().includes(q) || t.address.toLowerCase().includes(q); }).map((t) => row(t.address, t.symbol, t.balance))}
            {pickerQuery.trim() && !visibleTokens().some((t) => t.symbol.toLowerCase().includes(pickerQuery.trim().toLowerCase()) || t.address.toLowerCase().includes(pickerQuery.trim().toLowerCase())) && !(includeEth && "eth".includes(pickerQuery.trim().toLowerCase())) && (
              <div style={{ padding: "16px 14px", textAlign: "center" }}>
                <div style={{ color: "var(--muted)", fontSize: 13, marginBottom: 10 }}>Coin not found in your wallet.</div>
                {ethers.isAddress(pickerQuery.trim()) ? (
                  <button type="button" onClick={() => { const q = pickerQuery.trim(); setOpenPicker(null); setPickerQuery(""); importToken({ id: action.id, field }, q); }} style={{ padding: "10px 18px", borderRadius: 999, border: "none", background: "var(--accent)", color: "#FFFFFF", cursor: "pointer", fontFamily: FONT, fontWeight: 800, fontSize: 14 }}>Import {pickerQuery.trim().slice(0, 6)}...{pickerQuery.trim().slice(-4)}</button>
                ) : (
                  <button type="button" onClick={() => pick("__CUSTOM__")} style={{ padding: "10px 18px", borderRadius: 999, border: "1px solid var(--accent)", background: "var(--surface)", color: "var(--accent)", cursor: "pointer", fontFamily: FONT, fontWeight: 800, fontSize: 14 }}>+ Import by address</button>
                )}
              </div>
            )}
            
          </div>
        )}
      </div>
    );
  }
  function renderTokenSelect(action: Action, field: "token" | "tokenTo", label: string, includeEth: boolean) {
    return (
      <>
        <label style={LABEL_STYLE}>{label}</label>
        {renderTokenPicker(action, field, includeEth, !wallet ? "Connect wallet first" : loadingTokens ? "Detecting..." : tokens.length === 0 ? "No token detected" : "Select token", field === "token" ? action.tokenTo : action.token)}
        {customFor?.id === action.id && customFor?.field === field && (
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input value={customToken} onChange={(e) => setCustomToken(e.target.value)} placeholder="Token address 0x..." style={{ ...INPUT_STYLE, marginTop: 0, flex: 1 }} />
            <button onClick={() => importToken({ id: action.id, field })} style={BUTTON_OUTLINE}>Import</button>
          </div>
        )}
        {action[field] && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Balance: {getBalanceText(action[field])}</div>}
      </>
    );
  }

  function formatAmountInput(v: string) {
    if (!v) return "";
    const [whole, ...rest] = v.split(".");
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return rest.length ? grouped + "." + rest.join("") : grouped;
  }

  function compactAmount(v: string) {
    const n = Number(v);
    if (!(n >= 100000)) return "";
    return "= " + n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
  }

  function renderAmount(action: Action, label: string, field: "amount" | "amountB" = "amount", showPercent = true) {
    return (
      <>
        <label style={LABEL_STYLE}>{label}</label>
        <div style={{ position: "relative" }}>
          <input id={"action-" + action.id + "-" + field} value={formatAmountInput(action[field])} inputMode="decimal" onChange={(e) => updateAction(action.id, { [field]: sanitizeAmount(e.target.value) } as Partial<Action>)} placeholder="0.0" style={{ ...INPUT_STYLE, paddingRight: 76 }} />
          {compactAmount(action[field]) && <span style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", fontSize: 13, fontWeight: 800, color: "var(--accent)", pointerEvents: "none" }}>{compactAmount(action[field]).slice(2)}</span>}
        </div>
        {showPercent && field === "amount" && (
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            {[25, 50, 75, 100].map((p) => (
              <button key={p} onClick={(e) => { e.stopPropagation(); setPercent(action, p); }} style={{ padding: "6px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: FONT }}>{p === 100 ? "MAX" : `${p}%`}</button>
            ))}
          </div>
        )}
        {field === "amount" && action.kind !== "CREATE_TOKEN" && action.kind !== "CREATE_POOL" && ledgerLine(action, action.kind === "WRAP" ? "ETH" : action.kind === "UNWRAP" ? WETH : action.token, parseFloat(action.amount) || 0)}
        {field === "amountB" && action.kind === "ADD_LIQUIDITY" && ledgerLine(action, action.tokenTo, parseFloat(action.amountB) || 0)}
      </>
    );
  }

  function renderMaxSlippage(action: Action) {
    const isCustom = action.slippage !== "" && action.slippage !== "AUTO" && !SLIPPAGE_OPTIONS.includes(action.slippage);
    return (
      <>
        <label style={LABEL_STYLE}>Max Slippage</label>
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          <button onClick={() => updateAction(action.id, { slippage: "AUTO" })} style={{ padding: "9px 14px", borderRadius: 999, border: action.slippage === "AUTO" ? "1px solid var(--accent)" : "1px solid var(--border)", background: action.slippage === "AUTO" ? "var(--accent)" : "var(--bg)", color: action.slippage === "AUTO" ? "#FFFFFF" : "var(--text)", cursor: "pointer", fontSize: 13, fontWeight: 800, fontFamily: FONT }}>Auto (from DEX)</button>
          {SLIPPAGE_OPTIONS.map((opt) => {
            const active = action.slippage === opt;
            return (
              <button key={opt} onClick={() => updateAction(action.id, { slippage: opt })} style={{ padding: "9px 14px", borderRadius: 999, border: active ? "1px solid var(--accent)" : "1px solid var(--border)", background: active ? "var(--accent)" : "var(--bg)", color: active ? "#FFFFFF" : "var(--text)", cursor: "pointer", fontSize: 13, fontWeight: 800, fontFamily: FONT }}>{opt}%</button>
            );
          })}
          <input value={isCustom ? action.slippage : ""} inputMode="decimal" onChange={(e) => updateAction(action.id, { slippage: sanitizeAmount(e.target.value) })} placeholder="Custom" style={{ width: 100, padding: "9px 12px", borderRadius: 999, border: isCustom ? "1px solid var(--accent)" : "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13, fontWeight: 800, outline: "none", textAlign: "center", fontFamily: FONT }} />
        </div>
        {action.slippage === "AUTO" && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Auto uses each pool fee as slippage. Example: Uniswap 0.1% pool = 0.1% slippage, Camelot 0.012% pool = 0.1% floor slippage.</div>}
        {action.slippage !== "AUTO" && action.slippage !== "" && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Manual: all routes use {action.slippage}% slippage.</div>}
      </>
    );
  }

  return (
    <div className="mf-wormhole-bg" style={{ minHeight: "100vh", width: "100%", backgroundColor: "var(--bg)", color: "var(--text)", colorScheme: "dark", fontFamily: FONT }}>
      

      <div style={CONTAINER}>
        <div style={{ padding: "36px 0 8px" }}>
          <h1 style={HERO_TITLE}>Build Your Bundle.<br />Execute in <span style={{ color: "var(--accent)" }}>One Transaction.</span></h1>
          <p style={HERO_DESC}>Compose up to seven on-chain actions into a single bundled transaction. Configure atomic execution and settle gas fees in native ETH or stablecoins via paymaster.</p>

        </div>

{wallet && showPortfolio && (
          <div style={{ ...CARD_STYLE, marginTop: 8, padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em", color: "var(--muted)" }}>PORTFOLIO</div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3, fontWeight: 600 }}>{wallet.slice(0, 6)}...{wallet.slice(-4)}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ padding: "6px 12px", borderRadius: 999, background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)", fontSize: 12, fontWeight: 800 }}>Arbitrum Sepolia</span>
                <button onClick={() => loadAllTokens(wallet)} title="Refresh" style={{ width: 32, height: 32, borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", color: "var(--text)", fontSize: 16, lineHeight: 1, fontFamily: FONT }}>{"\u21BB"}</button>
              </div>
            </div>
            <div style={{ marginTop: 14, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 2px", borderTop: "1px solid var(--border)" }}>
                <img src={TOKEN_LOGOS.ETH} alt="ETH" width={36} height={36} style={{ borderRadius: 999, flexShrink: 0 }} />
                <span style={{ fontWeight: 700, color: "var(--text)" }}>ETH</span>
                <span style={{ marginLeft: "auto", fontWeight: 800, color: "var(--text)" }}>{ethBalance ? Number(ethBalance).toLocaleString(undefined, { maximumFractionDigits: 6 }) : "-"}</span>
              </div>
              {visibleTokens().filter((t) => showSpam || parseFloat(t.balance) > 0).slice(0, 20).map((t) => (
                <div key={t.address} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 2px", borderTop: "1px solid var(--border)" }}>
                  {TOKEN_LOGOS[t.symbol.toUpperCase()] ? <img src={TOKEN_LOGOS[t.symbol.toUpperCase()]} alt={t.symbol} width={36} height={36} style={{ borderRadius: 999, flexShrink: 0 }} /> : <span style={{ width: 36, height: 36, borderRadius: 999, background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 14, flexShrink: 0 }}>{t.symbol.slice(0, 1)}</span>}
                  <span style={{ fontWeight: 700, color: "var(--text)" }}>{t.symbol}</span>
                  <span style={{ marginLeft: "auto", fontWeight: 800, color: "var(--text)" }}>{Number(t.balance).toLocaleString(undefined, { maximumFractionDigits: 6 })}</span>
                </div>
              ))}
              {loadingTokens && <div style={{ padding: "10px 2px", borderTop: "1px solid var(--border)", color: "var(--muted)", fontSize: 13 }}>Loading tokens...</div>}
            </div>
            {spamTokens.length > 0 && (
              <button onClick={() => setShowSpam(!showSpam)} style={{ marginTop: 10, border: "none", background: "transparent", cursor: "pointer", color: "var(--muted)", fontWeight: 700, fontSize: 13, padding: 0, fontFamily: FONT }}>{showSpam ? "Hide test tokens" : "Show test tokens (" + spamTokens.length + ")"}</button>
            )}
          </div>
        )}

        {!wallet && (
          <div style={{ marginTop: 28, padding: "36px 32px", borderRadius: 28, background: "var(--surface)", border: "1px solid var(--border)", textAlign: "center" }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: "var(--text)" }}>Connect your wallet first</div>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("merklefi:connect"))}
              style={{ marginTop: 24, padding: "14px 32px", borderRadius: 999, border: "none", background: "var(--accent)", color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: FONT }}
            >
              Connect Wallet
            </button>
          </div>
        )}
        {wallet && (
          <>
        <div className={(actions.length > 0 || txHash) ? "mf-bundler-layout" : "mf-bundler-layout mf-bundler-single"}><div><div style={{ marginTop: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>Add Action ({actions.length}/7)</span>
            {actions.length > 0 && <button onClick={clearActions} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#FF5C5C", fontWeight: 700, fontSize: 14, fontFamily: FONT }}>Clear All</button>}
          </div>
          <p style={{ color: "var(--muted)", fontSize: 14, margin: "0 0 12px" }}>Pick an action to add it to your bundle.</p>
          <div className="mf-action-grid" style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12 }}>
            {ACTION_LIST.map((a) => (
              <button key={a.kind} onClick={() => addAction(a.kind)} style={{ ...BUTTON_OUTLINE, padding: "14px 6px", borderRadius: 14, textAlign: "center", fontSize: 13, display: "flex", justifyContent: "center", alignItems: "center" }}><span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}><span style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(var(--accent-rgb),0.12)", color: "var(--accent)", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ActionIcon kind={a.kind} /></span><span>{a.label}</span></span><span style={{ display: "none" }}>+</span></button>
            ))}
          </div>
        </div>

        {actions.map((action, idx) => (
          <div key={action.id} id={"action-card-" + action.id} style={{ ...CARD_STYLE, ...(actionErrors[action.id] ? { border: "1px solid #FF5C5C" } : {}), margin: "16px 0 0", transition: "max-height 0.25s ease", ...((openActionId === action.id || (openActionId === null && idx === actions.length - 1)) ? {} : { maxHeight: 72, overflow: "hidden" }) }}>
            <div onClick={() => setOpenActionId((openActionId === action.id || (openActionId === null && idx === actions.length - 1)) ? -1 : action.id)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}><span style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(var(--accent-rgb),0.12)", display: "inline-flex", alignItems: "center", justifyContent: "center", color: "var(--accent)", flexShrink: 0 }}><ActionIcon kind={action.kind} /></span><span style={{ minWidth: 0 }}><b style={{ fontSize: 17, letterSpacing: "0.02em", display: "block", lineHeight: 1.15 }}>{action.kind.replaceAll("_", " ")}</b><span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700, display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 460 }}>Step {idx + 1} of {actions.length}{(openActionId === action.id || (openActionId === null && idx === actions.length - 1)) ? "" : " - " + previewLine(action, idx)}</span></span></span>
              <button onClick={(e) => { e.stopPropagation(); removeAction(action.id); }} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#FF5C5C", fontWeight: 700, fontFamily: FONT }}>Remove</button>
            </div>

            {actionErrors[action.id] && (<div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 12, background: "rgba(255,92,92,0.12)", border: "1px solid rgba(255,92,92,0.4)", color: "#FF8A8A", fontSize: 13, fontWeight: 700 }}>{actionErrors[action.id]}</div>)}
            {action.kind === "WRAP" && (
              <>
                <label style={LABEL_STYLE}>Token</label>
                <div style={{ ...INPUT_STYLE, background: "var(--bg)", fontWeight: 700 }}>ETH - {ethBalance ? parseFloat(ethBalance).toFixed(4) : "0"}</div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Balance: {getBalanceText("ETH")}</div>
                {renderAmount(action, "Amount")}
              </>
            )}

            {action.kind === "UNWRAP" && (
              <>
                <label style={LABEL_STYLE}>Token</label>
                <div style={{ ...INPUT_STYLE, background: "var(--bg)", fontWeight: 700 }}>WETH - {[...tokens, ...spamTokens].find((t) => t.address.toLowerCase() === WETH.toLowerCase()) ? parseFloat([...tokens, ...spamTokens].find((t) => t.address.toLowerCase() === WETH.toLowerCase())!.balance).toFixed(4) : "0"}</div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Balance: {getBalanceText(WETH)}</div>
                {renderAmount(action, "Amount")}
              </>
            )}

            {action.kind === "SEND" && (
              <>
                {renderTokenSelect(action, "token", "Token", true)}
                {renderAmount(action, "Amount")}
                <label style={LABEL_STYLE}>Recipient / To</label>
                <input id={"action-" + action.id + "-to"} value={action.to} onChange={(e) => updateAction(action.id, { to: e.target.value })} placeholder="0x..." style={INPUT_STYLE} />
              </>
            )}

            {action.kind === "SWAP" && (
              <>
                <div style={{ border: "1px solid var(--border)", borderRadius: 16, padding: 16, background: "var(--bg)", marginTop: 16 }}>
                  <div onClick={() => setOpenActionId((openActionId === action.id || (openActionId === null && idx === actions.length - 1)) ? -1 : action.id)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
                    <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", color: "var(--muted)" }}>FROM</span>
                    <div style={{ display: "flex", gap: 6 }}>
                      {[25, 50, 75, 100].map((p) => (
                        <button key={p} onClick={(e) => { e.stopPropagation(); setPercent(action, p); }} style={{ padding: "4px 10px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: FONT }}>{p === 100 ? "MAX" : `${p}%`}</button>
                      ))}
                    </div>
                  </div>
                  {renderTokenPicker(action, "token", true, !wallet ? "Connect wallet first" : "Select token")}
                  {customFor?.id === action.id && customFor?.field === "token" && (<div style={{ display: "flex", gap: 8, marginTop: 8 }}><input value={customToken} onChange={(e) => setCustomToken(e.target.value)} placeholder="Token address 0x..." style={{ ...INPUT_STYLE, marginTop: 0, flex: 1 }} /><button onClick={() => importToken({ id: action.id, field: "token" })} style={BUTTON_OUTLINE}>Import</button></div>)}<input value={action.amount} inputMode="decimal" onChange={(e) => updateAction(action.id, { amount: sanitizeAmount(e.target.value) })} placeholder="0.0" style={{ ...INPUT_STYLE, fontSize: 22, fontWeight: 800, padding: 14 }} />
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Balance: {action.token ? getBalanceText(action.token) : "-"}</div>{action.token && ledgerLine(action, action.token, parseFloat(action.amount) || 0)}
                  <div style={{ textAlign: "center", margin: "12px 0 4px" }}><button type="button" title="Swap direction" onClick={() => updateAction(action.id, { token: action.tokenTo, tokenTo: action.token })} style={{ width: 36, height: 36, borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", cursor: "pointer", fontSize: 18, fontWeight: 800, fontFamily: FONT }}>{String.fromCharCode(8645)}</button></div>
                  <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", color: "var(--muted)" }}>TO</div>
                  {renderTokenPicker(action, "tokenTo", true, "Select destination token", action.token)}
                  {customFor?.id === action.id && customFor?.field === "tokenTo" && (<div style={{ display: "flex", gap: 8, marginTop: 8 }}><input value={customToken} onChange={(e) => setCustomToken(e.target.value)} placeholder="Token address 0x..." style={{ ...INPUT_STYLE, marginTop: 0, flex: 1 }} /><button onClick={() => importToken({ id: action.id, field: "tokenTo" })} style={BUTTON_OUTLINE}>Import</button></div>)}
                </div>
                <label style={LABEL_STYLE}>Route</label>
                <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                  <button type="button" onClick={() => updateAction(action.id, { dex: "AUTO" })} style={{ flex: 1, padding: "11px 14px", borderRadius: 999, border: action.dex === "AUTO" ? "1px solid var(--accent)" : "1px solid var(--border)", background: action.dex === "AUTO" ? "var(--accent)" : "var(--bg)", color: action.dex === "AUTO" ? "#FFFFFF" : "var(--text)", cursor: "pointer", fontSize: 13, fontWeight: 800, fontFamily: FONT }}>Auto (Best Route)</button>
                  <button type="button" onClick={() => { updateAction(action.id, { dex: action.dex === "AUTO" ? "UniswapV3" : action.dex }); setManualOpen((o) => ({ ...o, [action.id]: true })); }} style={{ flex: 1, padding: "11px 14px", borderRadius: 999, border: action.dex !== "AUTO" ? "1px solid var(--accent)" : "1px solid var(--border)", background: action.dex !== "AUTO" ? "var(--accent)" : "var(--bg)", color: action.dex !== "AUTO" ? "#FFFFFF" : "var(--text)", cursor: "pointer", fontSize: 13, fontWeight: 800, fontFamily: FONT }}>Manual</button>
                </div>
                {action.dex !== "AUTO" && !manualOpen[action.id] && (
                  <button type="button" onClick={() => setManualOpen((o) => ({ ...o, [action.id]: true }))} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", textAlign: "left", marginTop: 10, padding: "12px 14px", border: "1px solid var(--accent)", borderRadius: 14, background: "rgba(var(--accent-rgb),0.12)", cursor: "pointer", fontFamily: FONT }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)" }}>{DEX_OPTIONS.find((d) => d.key === action.dex)?.label} fee {action.fee}</span>
                    <span style={{ fontSize: 13, textAlign: "right" }}>{quotes[action.id]?.quote ? (<><span style={{ fontWeight: 800 }}>{quotes[action.id].quote} {getTokenToLabel(action)}</span><span style={{ display: "block", fontSize: 11, color: "var(--muted)" }}>Min {quotes[action.id].minOut}</span></>) : "Select DEX"} <span style={{ color: "var(--muted)" }}>{String.fromCharCode(9662)}</span></span>
                  </button>
                )}
                {action.dex !== "AUTO" && manualOpen[action.id] && (
                  <div style={{ marginTop: 10, border: "1px solid var(--border)", borderRadius: 14, overflow: "hidden" }}>
                    {DEX_OPTIONS.filter((d) => d.key !== "AUTO" && CHAIN_DEXES.includes(d.key as DexKey)).map((d) => {
                      const r = (routeQuotes[action.id] || []).find((x) => x.dex === d.key);
                      const active = action.dex === d.key;
                      const unavailable = ADAPTERS[d.key as DexKey] === ZERO_ADDRESS;
                      return (
                        <button type="button" key={d.label} disabled={unavailable} onClick={() => { updateAction(action.id, { dex: d.key as DexKey, fee: r ? String(r.fee) : action.fee }); setManualOpen((o) => ({ ...o, [action.id]: false })); }} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", textAlign: "left", padding: "10px 12px", border: "none", borderBottom: "1px solid var(--border)", boxShadow: active ? "inset 4px 0 0 var(--accent)" : "none", background: active ? "rgba(var(--accent-rgb),0.12)" : "transparent", cursor: unavailable ? "not-allowed" : "pointer", opacity: unavailable ? 0.45 : 1, fontFamily: FONT }}>
                          <span style={{ fontSize: 13, fontWeight: active ? 800 : 600, color: unavailable ? "var(--muted)" : active ? "var(--accent)" : "var(--text)" }}>{active ? "Selected - " : ""}{d.label}{r && r.fee > 0 ? ` fee ${r.fee}` : ""}</span>
                          <span style={{ fontSize: 13, textAlign: "right" }}>
                            {r ? (<><span style={{ fontWeight: 800 }}>{r.quote} {getTokenToLabel(action)}</span><span style={{ display: "block", fontSize: 11, color: "var(--muted)" }}>Min {r.minOut} - {action.slippage === "AUTO" ? `Auto Slippage ${r.autoSlippage}%` : `Max Slippage ${action.slippage}%`}</span></>) : (<span style={{ color: "var(--muted)" }}>{unavailable ? "Mainnet only" : routeLoading[action.id] ? "Scanning..." : "No pool"}</span>)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {action.dex !== "AUTO" && quotes[action.id]?.loading && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>Fetching quote...</div>}
                {action.dex !== "AUTO" && !quotes[action.id]?.loading && quotes[action.id]?.error && <div style={{ fontSize: 12, color: "#B42318", marginTop: 8 }}>{quotes[action.id].error}</div>}
                {action.dex !== "AUTO" && !quotes[action.id]?.loading && quotes[action.id]?.quote && (
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>
                    Estimated: {quotes[action.id].quote} {getTokenToLabel(action)} - Min {quotes[action.id].minOut} {getTokenToLabel(action)} - {action.slippage === "AUTO" ? `Auto Slippage ${autoSlippageForFee(parseInt(action.fee || "3000", 10)).label}% (from DEX fee)` : `Max Slippage ${action.slippage}%`}
                  </div>
                )}
                {action.dex === "AUTO" && (routeQuotes[action.id] || []).length > 0 && (
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>
                    Best route: {(routeQuotes[action.id] || [])[0].dex} fee {(routeQuotes[action.id] || [])[0].fee} - Min {(routeQuotes[action.id] || [])[0].minOut} {getTokenToLabel(action)} - {action.slippage === "AUTO" ? `Auto Slippage ${(routeQuotes[action.id] || [])[0].autoSlippage}% (from DEX fee)` : `Max Slippage ${action.slippage}%`}
                  </div>
                )}
                {(() => { const list = routeQuotes[action.id] || []; const sel = action.dex === "AUTO" ? list[0] : list.find((r) => r.dex === action.dex && r.fee === parseInt(action.fee || "3000", 10)) || list.find((r) => r.dex === action.dex); if (!sel || sel.impact < 1) return null; const high = sel.impact >= 5; return (<div style={{ marginTop: 10, padding: "12px 14px", borderRadius: 14, background: high ? "#FEF3F2" : "#FFFAEB", border: high ? "1px solid #FECDCA" : "1px solid #FEDF89", color: high ? "#B42318" : "#B54708", fontSize: 13, fontWeight: 700, lineHeight: 1.6 }}>{high ? "High price impact: " : "Price impact: "}{sel.impact.toFixed(2)}%. Liquidity is low for this size, you receive much less than the pool price. Consider a smaller amount.</div>); })()} {action.dex === "AUTO" && routeLoading[action.id] && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>Scanning all pools...</div>}
                {renderMaxSlippage(action)}
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>Swap output returns to your wallet. No recipient needed.</div>
              </>
            )}

            {action.kind === "REMOVE_LIQUIDITY" && (
              <>
                <label style={LABEL_STYLE}>DEX</label>
                <select value={action.dex || "ALL"} onChange={(e) => { updateAction(action.id, { dex: e.target.value as DexKey, positionId: "" }); if (e.target.value === "ALL") loadAllLpPositions(action.id); else loadLpPositions(action.id, e.target.value as DexKey); }} style={INPUT_STYLE}>
                  <option value="ALL">All Positions</option>
                  <option value="UniswapV3">Uniswap V3</option>
                  <option value="CamelotV3" disabled={CHAIN_ID !== 421614}>Camelot V3{CHAIN_ID !== 421614 ? " (Arbitrum only)" : ""}</option>
                  <option value="PancakeV3" disabled={CHAIN_ID !== 421614}>PancakeSwap V3{CHAIN_ID !== 421614 ? " (Arbitrum only)" : ""}</option>
                </select>
                <label style={LABEL_STYLE}>LP Position</label>
                <select value={action.positionId} onFocus={() => { if (!lpPositions[action.id]) loadAllLpPositions(action.id); }} onChange={(e) => { const pos = (lpPositions[action.id] || []).find((x) => x.tokenId === e.target.value && ((action.dex || "ALL") === "ALL" || x.dex === action.dex)); updateAction(action.id, { positionId: e.target.value, dex: (pos?.dex || action.dex) as DexKey }); }} style={INPUT_STYLE}>
                  <option value="">{!wallet ? "Connect wallet first" : lpLoading[action.id] ? "Scanning positions..." : (lpPositions[action.id] || []).length === 0 ? "No LP position found, click to rescan" : "Select position"}</option>
                  {(lpPositions[action.id] || []).map((pos) => (<option key={(pos.dex || "") + pos.tokenId} value={pos.tokenId}>{pos.label}</option>))}
                </select>
                {(() => { const sel = (lpPositions[action.id] || []).find((x) => x.tokenId === action.positionId); return sel && sel.amount0 ? <div style={{ marginTop: 10, padding: "12px 14px", borderRadius: 14, background: "var(--bg)", border: "1px solid var(--border)", fontSize: 14, color: "var(--text)" }}>You receive approx. <b>{sel.amount0} {sel.symbol0}</b> + <b>{sel.amount1} {sel.symbol1}</b></div> : null; })()}
                <button onClick={() => { if ((action.dex || "ALL") === "ALL") loadAllLpPositions(action.id); else loadLpPositions(action.id, action.dex as DexKey); }} style={{ ...BUTTON_OUTLINE, marginTop: 10 }}>Rescan Positions</button>
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>Full liquidity removal. Tokens return to your wallet, the LP NFT is returned after removal.</div>
              </>
            )}

            {action.kind === "ADD_LIQUIDITY" && (
              <>
                {renderTokenSelect(action, "token", "Token A", true)}
                {renderAmount(action, "Amount")}
                {renderTokenSelect(action, "tokenTo", "Token B", true)}
                {renderAmount(action, "Amount", "amountB", false)}
                {action.kind === "ADD_LIQUIDITY" && (
                  <>
                    <label style={LABEL_STYLE}>DEX</label>
                    <select value={action.dex} onChange={(e) => updateAction(action.id, { dex: e.target.value as DexKey })} style={INPUT_STYLE}>
                      <option value="UniswapV3">Uniswap V3</option>
                      <option value="CamelotV3" disabled={CHAIN_ID !== 421614}>Camelot V3{CHAIN_ID !== 421614 ? " (Arbitrum only)" : ""}</option>
                      <option value="PancakeV3" disabled={CHAIN_ID !== 421614}>PancakeSwap V3{CHAIN_ID !== 421614 ? " (Arbitrum only)" : ""}</option>
                    </select>
                    <label style={LABEL_STYLE}>Fee Tier</label>
                    <select value={action.fee} onChange={(e) => updateAction(action.id, { fee: e.target.value })} style={INPUT_STYLE}>
                      {FEE_TIERS.map((f) => (<option key={f} value={f}>{f / 10000}%</option>))}
                    </select>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>{lpPoolInfo[action.id] || "Pick Token A, Token B, and DEX. The pool, fee tier, and Amount B are detected automatically."} Full-range position, LP NFT minted to your wallet.</div>
                  </>
                )}

              </>
            )}

            {action.kind === "CREATE_POOL" && (
              <>
                {renderTokenSelect(action, "token", "Token A", false)}
                <div style={{ display: "flex", justifyContent: "center", margin: "10px 0 2px" }}>
                  <button type="button" title="Swap Token A and Token B" onClick={() => { const p = parseFloat(action.amount); updateAction(action.id, { token: action.tokenTo, tokenTo: action.token, amount: p > 0 ? (1 / p).toPrecision(10).replace(/\.?0+$/, "") : action.amount, poolAmountA: action.poolAmountB || "", poolAmountB: action.poolAmountA || "" }); }} style={{ width: 38, height: 38, borderRadius: 999, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4v13" /><path d="m4 14 3 3 3-3" /><path d="M17 20V7" /><path d="m14 10 3-3 3 3" /></svg>
                  </button>
                </div>
                {renderTokenSelect(action, "tokenTo", "Token B", false)}
                <label style={LABEL_STYLE}>DEX</label>
                <select value={action.dex} onChange={(e) => updateAction(action.id, { dex: e.target.value as DexKey })} style={INPUT_STYLE}>
                  <option value="UniswapV3">Uniswap V3</option>
                  <option value="CamelotV3" disabled={CHAIN_ID !== 421614}>Camelot V3{CHAIN_ID !== 421614 ? " (Arbitrum only)" : ""}</option>
                  <option value="PancakeV3" disabled={CHAIN_ID !== 421614}>PancakeSwap V3{CHAIN_ID !== 421614 ? " (Arbitrum only)" : ""}</option>
                </select>
                <label style={LABEL_STYLE}>Fee Tier</label>
                <select value={action.fee} onChange={(e) => updateAction(action.id, { fee: e.target.value })} style={INPUT_STYLE}>
                  {FEE_TIERS.map((f) => (<option key={f} value={f}>{f / 10000}%</option>))}
                </select>
                {poolCheck[action.id] ? (<div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 14, background: "#FFFBEB", border: "1px solid #FDE68A", fontSize: 13, color: "#92400E", lineHeight: 1.5 }}>This pool already exists at <b>{poolCheck[action.id]!.pool.slice(0, 6)}...{poolCheck[action.id]!.pool.slice(-4)}</b> with a current price of <b>1 {getActionTokenLabel(action)} = {poolCheck[action.id]!.price.toLocaleString("en-US", { maximumFractionDigits: 6 })} {getTokenToLabel(action)}</b>. The initial price below will be ignored, and initial liquidity follows the pool price. Pick another fee tier to create a separate pool.</div>) : null}
                <label style={LABEL_STYLE}>Initial Liquidity (optional)</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>{getActionTokenLabel(action)} amount</div>
                    <input value={formatAmountInput(action.poolAmountA || "")} inputMode="decimal" placeholder="0.0" style={{ ...INPUT_STYLE, marginTop: 0 }} onChange={(e) => { const v = sanitizeAmount(e.target.value); const a2 = parseFloat(v); const b = parseFloat(action.poolAmountB || ""); updateAction(action.id, { poolAmountA: v, ...(a2 > 0 && b > 0 ? { amount: (b / a2).toPrecision(10).replace(/\.?0+$/, "") } : {}) }); }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>{getTokenToLabel(action)} amount</div>
                    <input value={formatAmountInput(action.poolAmountB || "")} inputMode="decimal" placeholder="0.0" style={{ ...INPUT_STYLE, marginTop: 0 }} onChange={(e) => { const v = sanitizeAmount(e.target.value); const b = parseFloat(v); const a2 = parseFloat(action.poolAmountA || ""); updateAction(action.id, { poolAmountB: v, ...(a2 > 0 && b > 0 ? { amount: (b / a2).toPrecision(10).replace(/\.?0+$/, "") } : {}) }); }} />
                  </div>
                </div>
                {action.poolAmountA && action.poolAmountB ? (<div style={{ marginTop: 10, padding: "12px 14px", borderRadius: 14, background: "var(--bg)", border: "1px solid var(--border)", fontSize: 14, color: "var(--text)" }}>You deposit <b>{action.poolAmountA} {getActionTokenLabel(action)} + {action.poolAmountB} {getTokenToLabel(action)}</b> into the new pool and receive an LP NFT. Leave both empty to create the pool without funding it.</div>) : (<div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>Fill both amounts and the initial price is calculated automatically.</div>)}
                <label style={LABEL_STYLE}>Initial Price ({getTokenToLabel(action)} per 1 {getActionTokenLabel(action)})</label>
                {customFor?.id === action.id && customFor?.field === "token" && (<div style={{ display: "flex", gap: 8, marginTop: 8 }}><input value={customToken} onChange={(e) => setCustomToken(e.target.value)} placeholder="Token address 0x..." style={{ ...INPUT_STYLE, marginTop: 0, flex: 1 }} /><button onClick={() => importToken({ id: action.id, field: "token" })} style={BUTTON_OUTLINE}>Import</button></div>)}<input value={action.amount} inputMode="decimal" onChange={(e) => { const v = sanitizeAmount(e.target.value); const p = parseFloat(v); const a2 = parseFloat(action.poolAmountA || ""); updateAction(action.id, { amount: v, ...(p > 0 && a2 > 0 ? { poolAmountB: (a2 * p).toPrecision(10).replace(/\.?0+$/, "") } : {}) }); }} placeholder="0.0" style={INPUT_STYLE} />
                {action.amount && parseFloat(action.amount) > 0 ? (<div style={{ marginTop: 10, padding: "12px 14px", borderRadius: 14, background: "var(--bg)", border: "1px solid var(--border)", fontSize: 14, color: "var(--text)" }}>Pool starts at <b>1 {getActionTokenLabel(action)} = {action.amount} {getTokenToLabel(action)}</b>. Add Liquidity follows this ratio, for example 10 {getActionTokenLabel(action)} pairs with {(parseFloat(action.amount) * 10).toLocaleString("en-US", { maximumFractionDigits: 6 })} {getTokenToLabel(action)}.</div>) : (<div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>Creates and initializes the pool at this price. Add Liquidity separately to fund it.</div>)}
              </>
            )}

            {(action.kind === "DEPOSIT_VAULT" || action.kind === "WITHDRAW_VAULT") && (
              <>
                <label style={LABEL_STYLE}>{action.kind === "DEPOSIT_VAULT" ? "Vault" : "Vault Position"}</label>
                <select id={"action-" + action.id + "-vault"} value={action.vault} onChange={(e) => { if (e.target.value) { delete vaultCache.current[action.id]; delete vaultAutoFilled.current[action.id]; updateAction(action.id, { vault: e.target.value, amount: "", token: "" }); } }} style={INPUT_STYLE}>
                  <option value="">{action.kind === "DEPOSIT_VAULT" ? "Select vault" : vaultPositions.length === 0 ? "No vault position detected" : "Select vault position"}</option>
                  {action.kind === "DEPOSIT_VAULT" && VAULT_CATALOG.map((v) => <option key={v.address} value={v.address}>{v.name} - {v.protocol} - deposit {v.asset} - APR {v.apr || "0.00% (testnet)"}</option>)}
                  {vaultPositions.filter((v) => action.kind === "WITHDRAW_VAULT" || !VAULT_CATALOG.some((c) => c.address.toLowerCase() === v.address.toLowerCase())).map((v) => <option key={v.address} value={v.address}>{v.symbol} - {v.shares} shares ({v.address.slice(0, 6)}...{v.address.slice(-4)})</option>)}
                </select>
                {action.vault && (() => { const cat = VAULT_CATALOG.find((c) => c.address.toLowerCase() === action.vault.toLowerCase()); const meta = vaultMeta[action.id]; return (
                  <div style={{ marginTop: 12, padding: "14px 16px", borderRadius: 16, background: "var(--bg)", border: "1px solid var(--border)" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                      <div><div style={{ fontSize: 11, letterSpacing: 1, color: "var(--muted)", fontWeight: 700 }}>APR</div><div style={{ fontSize: 18, fontWeight: 800, color: "var(--text)" }}>{cat ? (cat.apr || "0.00%") : "-"}</div></div>
                      <div><div style={{ fontSize: 11, letterSpacing: 1, color: "var(--muted)", fontWeight: 700 }}>TVL</div><div style={{ fontSize: 18, fontWeight: 800, color: "var(--text)" }}>{meta ? Number(meta.tvl).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + meta.assetSym : "..."}</div></div>
                      <div><div style={{ fontSize: 11, letterSpacing: 1, color: "var(--muted)", fontWeight: 700 }}>YOUR POSITION</div><div style={{ fontSize: 14, fontWeight: 700, color: "var(--text)" }}>{meta ? meta.yourShares + " shares" + (meta.yourWorth ? " (" + meta.yourWorth + ")" : "") : "..."}</div></div>
                      <div><div style={{ fontSize: 11, letterSpacing: 1, color: "var(--muted)", fontWeight: 700 }}>SHARE PRICE</div><div style={{ fontSize: 14, fontWeight: 700, color: "var(--text)" }}>{meta ? "1 share = " + Number(meta.sharePrice).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + meta.assetSym : "..."}</div></div>
                    </div>
                    {cat && !cat.apr && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 10 }}>Testnet vault. No real yield, APR appears on mainnet vaults.</div>}
                  </div>
                ); })()}
                {renderAmount(action, action.kind === "DEPOSIT_VAULT" ? "Deposit Amount" + (vaultMeta[action.id] ? " (" + vaultMeta[action.id].assetSym + ")" : "") : "Withdraw Amount" + (vaultMeta[action.id] ? " (" + vaultMeta[action.id].assetSym + ")" : ""), "amount", true)}
                {vaultMeta[action.id]?.estShares ? (<div style={{ marginTop: 10, padding: "12px 14px", borderRadius: 14, background: "#EFF6FF", border: "1px solid #BFDBFE", fontSize: 14, color: "var(--text)" }}>{action.kind === "DEPOSIT_VAULT" ? <>You deposit <b>{action.amount} {vaultMeta[action.id].assetSym}</b> and receive about <b>{Number(vaultMeta[action.id].estShares).toLocaleString("en-US", { maximumFractionDigits: 6 })} shares</b>.</> : <>You withdraw <b>{action.amount} {vaultMeta[action.id].assetSym}</b> to your wallet, burning about <b>{Number(vaultMeta[action.id].estShares).toLocaleString("en-US", { maximumFractionDigits: 6 })} shares</b>.</>}</div>) : (<div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>{action.kind === "DEPOSIT_VAULT" ? "Shares are minted to your wallet." : "Assets return to your wallet."}</div>)}
              </>
            )}

            {action.kind === "CREATE_TOKEN" && (
              <>
                <label style={LABEL_STYLE}>Token Name</label>
                <input id={"action-" + action.id + "-tokenName"} value={action.tokenName} onChange={(e) => updateAction(action.id, { tokenName: e.target.value })} placeholder="My Token" style={INPUT_STYLE} />
                <label style={LABEL_STYLE}>Token Symbol</label>
                <input id={"action-" + action.id + "-tokenSymbol"} value={action.tokenSymbol} onChange={(e) => updateAction(action.id, { tokenSymbol: e.target.value.toUpperCase().replace(/\s/g, "").slice(0, 11) })} placeholder="MTK" style={{ ...INPUT_STYLE, textTransform: "uppercase" }} />
                <label style={LABEL_STYLE}>Total Supply</label>
                <div style={{ position: "relative" }}>
                  <input value={formatAmountInput(action.amount)} inputMode="numeric" onChange={(e) => updateAction(action.id, { amount: e.target.value.replace(/[^0-9]/g, "") })} placeholder="1000000" style={{ ...INPUT_STYLE, paddingRight: 76 }} />
                  {compactAmount(action.amount) && <span style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", fontSize: 13, fontWeight: 800, color: "var(--accent)", pointerEvents: "none" }}>{compactAmount(action.amount).slice(2)}</span>}
                </div>
                <label style={LABEL_STYLE}>Decimals</label>
                <input value={action.tokenDecimals ?? "18"} inputMode="numeric" onChange={(e) => updateAction(action.id, { tokenDecimals: e.target.value.replace(/[^0-9]/g, "").slice(0, 2) })} placeholder="18" style={INPUT_STYLE} />
                <label style={LABEL_STYLE}>Logo (optional)</label>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <button onClick={() => document.getElementById("logo-file-" + action.id)?.click()} style={{ padding: "12px 18px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", cursor: "pointer", fontSize: 13, fontWeight: 800, fontFamily: FONT, whiteSpace: "nowrap" }}>Choose Image</button>
                  <input id={"logo-file-" + action.id} type="file" accept="image/*" style={{ display: "none" }} onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; setStatus("Uploading logo..."); const form = new FormData(); form.append("file", file); try { const res = await fetch("/api/upload-logo", { method: "POST", body: form }); const data = await res.json(); if (!res.ok) { setStatus(data.error || "Logo upload failed"); return; } updateAction(action.id, { logoURI: data.url }); setStatus("Logo uploaded."); } catch { setStatus("Logo upload failed"); } }} />
                  <input value={action.logoURI && action.logoURI.includes("gateway.pinata.cloud") ? "Logo uploaded to IPFS" : (action.logoURI || "")} onChange={(e) => updateAction(action.id, { logoURI: e.target.value })} placeholder="or paste image URL" style={{ ...INPUT_STYLE, flex: 1 }} />
                  {action.logoURI ? <img src={action.logoURI} alt="" width={96} height={96} style={{ borderRadius: 999, objectFit: "cover", border: "1px solid var(--border)", flexShrink: 0 }} onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} /> : null}
                </div>
                <label style={{ display: "flex", gap: 8, marginTop: 14, alignItems: "center", fontSize: 14, fontWeight: 700, color: "var(--text)" }}>
                  <input type="checkbox" checked={!!action.mintable} onChange={(e) => updateAction(action.id, { mintable: e.target.checked })} style={{ width: 16, height: 16, accentColor: "var(--accent)" }} /> Mintable (owner can create more supply later)
                </label>
                {action.mintable && <div style={{ fontSize: 12, color: "#B45309", marginTop: 6, lineHeight: 1.55 }}>Buyers can see this on-chain. Mintable tokens are usually trusted less than fixed supply.</div>}
                <button onClick={() => updateAction(action.id, { advOpen: !action.advOpen })} style={{ marginTop: 16, width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface-2)", color: "var(--text)", cursor: "pointer", fontSize: 14, fontWeight: 800, fontFamily: FONT }}><span>Advanced Settings</span><span>{action.advOpen ? "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â´" : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¾"}</span></button>
                {action.advOpen && (
                  <div style={{ marginTop: 12, padding: 18, borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface-2)" }}>
                    <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, fontWeight: 800, color: "var(--text)" }}>
                      <input type="checkbox" checked={!!action.launchPool} onChange={(e) => updateAction(action.id, { launchPool: e.target.checked })} style={{ width: 16, height: 16, accentColor: "var(--accent)" }} /> Launch Pool (create pool + add liquidity in the same bundle)
                    </label>
                    {action.launchPool && (<>
                      <label style={LABEL_STYLE}>Pair With</label>
                      <select value={action.launchPair || "ETH"} onChange={(e) => updateAction(action.id, { launchPair: e.target.value })} style={INPUT_STYLE}><option value="ETH">ETH</option><option value="USDC">USDC</option></select>
                      <label style={LABEL_STYLE}>Supply Into Pool (%)</label>
                      <input value={action.launchPct ?? "80"} inputMode="numeric" onChange={(e) => updateAction(action.id, { launchPct: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="80" style={INPUT_STYLE} />
                      <label style={LABEL_STYLE}>Initial Liquidity ({action.launchPair || "ETH"})</label>
                      <input value={action.launchAmount || ""} inputMode="decimal" onChange={(e) => updateAction(action.id, { launchAmount: e.target.value.replace(/[^0-9.]/g, "") })} placeholder={action.launchPair === "USDC" ? "1000" : "0.1"} style={INPUT_STYLE} />
                      <label style={LABEL_STYLE}>Pool Fee</label>
                      <select value={action.launchFee || "10000"} onChange={(e) => updateAction(action.id, { launchFee: e.target.value })} style={INPUT_STYLE}><option value="500">0.05%</option><option value="3000">0.3%</option><option value="10000">1%</option></select>
                      {Number(action.launchAmount) > 0 && Number(action.launchPct || "80") > 0 && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 10, lineHeight: 1.6 }}>Initial market cap ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°Ãƒâ€¹Ã¢â‚¬Â  <span style={{ fontWeight: 800, color: "var(--text)" }}>{(Number(action.launchAmount) / (Number(action.launchPct || "80") / 100)).toLocaleString("en-US", { maximumFractionDigits: 4 })} {action.launchPair || "ETH"}</span>. The LP position goes to your wallet.</div>}
                    </>)}
                  </div>
                )}
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8, lineHeight: 1.6 }}>{action.tokenDecimals || "18"} decimals, {action.mintable ? "mintable" : "fixed"} supply, minted to your wallet.{action.amount && Number(action.amount) > 0 ? ` Supply: ${Number(action.amount).toLocaleString("en-US")}${compactAmount(action.amount) ? " (" + compactAmount(action.amount).slice(2) + ")" : ""} ${action.tokenSymbol || "tokens"}.` : ""}<br /><span style={{ fontWeight: 800, color: "var(--text)" }}>Factory fee: 0.01 ETH</span> per token created, paid with the bundle.</div>
              </>
            )}
          </div>
        ))}

        </div><div>{actions.length === 0 && !txHash && status && (<div style={{ marginTop: 24, padding: "14px 18px", borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 13.5, fontWeight: 600, wordBreak: "break-all" }}>{status}</div>)}{"\n        "}{(actions.length > 0 || txHash) && (<div style={{ position: "sticky", top: 24, marginTop: 24, padding: 20, borderRadius: 16, background: "var(--surface)", color: "var(--text)", border: "1px solid var(--surface-2)", boxShadow: "none" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}><div style={{ fontWeight: 800, fontSize: 20 }}>Bundle Preview</div><span style={{ padding: "6px 12px", borderRadius: 999, background: "rgba(var(--ink-rgb),0.1)", fontSize: 12, fontWeight: 800, letterSpacing: "0.08em" }}>{actions.length}/7 ACTIONS</span></div>
          {actions.length === 0 && <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 10 }}>No actions yet. Add an action above to start building your bundle.</div>}
          {actions.map((a, i) => (
            <div key={a.id} onClick={() => { setOpenActionId(a.id); document.getElementById("action-card-" + a.id)?.scrollIntoView({ behavior: "smooth", block: "center" }); }} style={{ fontSize: 14, padding: "10px 2px", borderTop: "1px solid var(--border)", cursor: "pointer", color: actionErrors[a.id] ? "#FF8A8A" : undefined }}>{previewLine(a, i)}{actionErrors[a.id] && <div style={{ fontSize: 12, fontWeight: 700, marginTop: 4 }}>{actionErrors[a.id]} - tap to fix</div>}</div>
          ))}
          <label style={{ display: "flex", gap: 8, marginTop: 16, alignItems: "center", fontSize: 14, fontWeight: 600 }}>
            <input type="checkbox" checked={atomic} onChange={(e) => setAtomic(e.target.checked)} style={{ width: 16, height: 16, accentColor: "var(--accent)" }} /> Atomic (all or nothing)
          </label>
          {wallet && accountMode !== "EOA" && delegatedImpl && delegatedImpl.toLowerCase() === "0xbb6be4ecf4deb3f37462a89088d67aa2073499f1" && (<label style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center", fontSize: 14, fontWeight: 600 }}><input type="checkbox" checked={paymasterOn} onChange={(e) => setPaymasterOn(e.target.checked)} style={{ width: 16, height: 16, accentColor: "var(--accent)" }} /> Pay gas in USDC (paymaster){CHAIN_ID !== 421614 ? " - Arbitrum only" : ""}</label>)}
          {actions.length > 0 && (<div style={{ marginTop: 18 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, fontWeight: 800, color: "var(--text)", cursor: "pointer" }}><input type="checkbox" checked={priorityEnabled} onChange={(e) => { setPriorityEnabled(e.target.checked); setPriorityTier(e.target.checked ? "fast" : "standard"); }} style={{ width: 16, height: 16, accentColor: "var(--accent)" }} /> High priority</label>
            {priorityEnabled && (<><div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              {([["fast", "Fast", "0.01 gwei - " + priorityEstLabel(BigInt(10000000))], ["priority", "Priority", "0.05 gwei - " + priorityEstLabel(BigInt(50000000))], ["sniper", "Sniper", "0.5 gwei - " + priorityEstLabel(BigInt(500000000))], ["custom", "Custom", "Set your own"]] as const).map(([tier, label, sub]) => (
                <button key={tier} type="button" onClick={() => setPriorityTier(tier)} style={{ flex: 1, padding: "12px 8px", borderRadius: 14, border: priorityTier === tier ? "1px solid var(--accent)" : "1px solid rgba(var(--ink-rgb),0.18)", background: priorityTier === tier ? "rgba(var(--accent-rgb),0.25)" : "rgba(var(--ink-rgb),0.04)", color: "var(--text)", cursor: "pointer", fontFamily: FONT }}>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{label}</div>
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 3 }}>{sub}</div>
                </button>
              ))}
            </div>
            {priorityTier === "custom" && (<div style={{ marginTop: 10 }}><input value={customPriorityInput} onChange={(e) => setCustomPriorityInput(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder="Priority fee in gwei, max 0.5" style={{ width: "100%", padding: "12px 14px", borderRadius: 14, border: "1px solid rgba(var(--ink-rgb),0.18)", background: "rgba(var(--ink-rgb),0.04)", color: "var(--text)", fontSize: 14, outline: "none", fontFamily: FONT, boxSizing: "border-box" }} /></div>)}<div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8, lineHeight: 1.6 }}>Higher priority bids for earlier ordering in the sequencer round. {"The estimate uses about " + estBundleGas.toLocaleString() + " gas for this bundle; you only pay for gas actually used."} A 10% protocol fee on the estimated priority cost is added to your tip.</div></>)}
            <div style={{ marginTop: 14 }}><div style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.06em", color: "var(--muted)" }}>CUSTOM TIP (ETH, OPTIONAL)</div><input value={tipInput} onChange={(e) => setTipInput(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder="Leave empty for the minimum tip" style={{ width: "100%", marginTop: 10, padding: "12px 14px", borderRadius: 14, border: "1px solid rgba(var(--ink-rgb),0.18)", background: "rgba(var(--ink-rgb),0.04)", color: "var(--text)", fontSize: 14, outline: "none", fontFamily: FONT, boxSizing: "border-box" }} /><div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8, lineHeight: 1.6 }}>Tips go to the MerkleFi treasury and support the protocol. Priority above is separate and pays for earlier ordering.</div></div>
          </div>)}
          <label style={{ display: "none" }}>
          </label>
{accountMode === "LOCAL" && wallet && !delegatedImpl && CHAIN_ID === 421614 && <div style={{ marginTop: 16, fontSize: 13, padding: "12px 14px", borderRadius: 14, background: "rgba(var(--accent-rgb),0.12)", border: "1px solid rgba(var(--accent-rgb),0.35)", color: "var(--text)", lineHeight: 1.6 }}><div style={{ fontWeight: 800, marginBottom: 6 }}>Upgrade to Smart Wallet</div><div>This wallet is not upgraded yet. Your first bundle upgrades it to EIP-7702 in the same transaction, so add at least one action above, then execute. Gas is paid in USDC, no ETH needed.</div><button onClick={() => executeBundle(false)} style={{ marginTop: 10, background: "var(--accent)", color: "#fff", border: "none", padding: "10px 18px", borderRadius: 999, fontWeight: 800, cursor: "pointer", fontFamily: FONT, fontSize: 13 }}>Enable USDC gas payment</button></div>}
          {accountMode === "LOCAL" && wallet && delegatedImpl && CHAIN_ID === 421614 && <div style={{ marginTop: 16, fontSize: 13, padding: "12px 14px", borderRadius: 14, background: "rgba(var(--ink-rgb),0.06)", color: "var(--muted)", lineHeight: 1.6 }}><span style={{ fontWeight: 800, color: "var(--text)" }}>Upgraded - Smart Wallet</span> Gas is paid in USDC through the paymaster.</div>}
          <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
            <button onClick={() => executeBundle(true)} style={{ flex: 1, background: "transparent", color: "var(--text)", border: "1px solid rgba(var(--ink-rgb),0.35)", padding: 17, borderRadius: 999, fontWeight: 800, cursor: "pointer", fontFamily: FONT, fontSize: 15 }}>Simulate</button>
            <button onClick={() => executeBundle(false)} style={{ flex: 2, background: "var(--accent)", color: "#FFFFFF", border: "none", padding: 17, borderRadius: 999, fontWeight: 800, cursor: "pointer", fontFamily: FONT, fontSize: 16, boxShadow: "0 12px 28px rgba(var(--accent-rgb),0.45)" }}>Execute Bundle</button>
          </div>
          {accountMode === "SMART" && wallet && !delegatedImpl && <div style={{ marginTop: 16, fontSize: 13, padding: "12px 14px", borderRadius: 14, background: "rgba(var(--accent-rgb),0.12)", border: "1px solid rgba(var(--accent-rgb),0.35)", color: "var(--text)", lineHeight: 1.6 }}><div style={{ fontWeight: 800, marginBottom: 6 }}>Pay gas in USDC with a Merkle local wallet</div><div>External wallets cannot delegate to MerkleFi yet, so USDC gas is available through the Merkle local wallet. With this wallet, use EOA mode and pay gas in ETH.</div><button onClick={async () => { const rpcProvider = makeProvider(); const code = await rpcProvider.getCode(wallet); const impl = code.startsWith("0xef0100") ? "0x" + code.slice(8) : ""; setDelegatedImpl(impl); setStatus(impl ? "This wallet is delegated, but not to MerkleFi. USDC gas needs a Merkle local wallet." : "This wallet is not delegated. Use EOA mode here, or switch to a Merkle local wallet for USDC gas."); }} style={{ marginTop: 10, background: "var(--accent)", color: "#fff", border: "none", padding: "10px 18px", borderRadius: 999, fontWeight: 800, cursor: "pointer", fontFamily: FONT, fontSize: 13 }}>Check again</button></div>}
          {status && <div style={{ marginTop: 16, fontSize: 13, wordBreak: "break-all", padding: "12px 14px", borderRadius: 14, background: "rgba(var(--ink-rgb),0.06)", color: "var(--text)", lineHeight: 1.55 }}>{status}</div>}
                    {txHash && <div style={{ marginTop: 6, fontSize: 13, wordBreak: "break-all" }}>Tx: <a href={`${EXPLORER}/tx/${txHash}`} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", fontWeight: 700 }}>{txHash}</a></div>}
                    {lastBundle.length > 0 && actions.length === 0 && (<div style={{ display: "flex", gap: 10, marginTop: 14 }}><button onClick={() => { setActions(lastBundle.map((a, i) => ({ ...a, id: Date.now() + i }))); setLastBundle([]); setTxHash(""); setStatus(""); }} style={{ flex: 1, background: "transparent", color: "var(--text)", border: "1px solid rgba(var(--ink-rgb),0.35)", padding: 13, borderRadius: 999, fontWeight: 800, cursor: "pointer", fontFamily: FONT, fontSize: 14 }}>Repeat Bundle</button><button onClick={() => { setLastBundle([]); setTxHash(""); setStatus(""); setResult({}); }} style={{ flex: 1, background: "var(--accent)", color: "#fff", border: "none", padding: 13, borderRadius: 999, fontWeight: 800, cursor: "pointer", fontFamily: FONT, fontSize: 14 }}>New Bundle</button></div>)}
          {(result.token || result.pool || result.lpId) && (
            <div style={{ marginTop: 14, padding: "14px 16px", borderRadius: 14, background: "rgba(var(--accent-rgb),0.14)", border: "1px solid rgba(var(--accent-rgb),0.4)", fontSize: 13, lineHeight: 1.9 }}>
              <div style={{ fontWeight: 800, marginBottom: 4 }}>Bundle Result</div>
              {result.token && <div>Token: <a href={EXPLORER + "/token/" + result.token} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", fontWeight: 700, wordBreak: "break-all" }}>{result.token}</a> <button onClick={() => navigator.clipboard.writeText(result.token || "")} style={{ marginLeft: 6, padding: "2px 10px", borderRadius: 999, border: "1px solid rgba(var(--ink-rgb),0.35)", background: "transparent", color: "var(--text)", cursor: "pointer", fontSize: 11, fontWeight: 800, fontFamily: FONT }}>Copy</button></div>}
              {result.pool && <div>Pool: <a href={EXPLORER + "/address/" + result.pool} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", fontWeight: 700, wordBreak: "break-all" }}>{result.pool}</a> <button onClick={() => navigator.clipboard.writeText(result.pool || "")} style={{ marginLeft: 6, padding: "2px 10px", borderRadius: 999, border: "1px solid rgba(var(--ink-rgb),0.35)", background: "transparent", color: "var(--text)", cursor: "pointer", fontSize: 11, fontWeight: 800, fontFamily: FONT }}>Copy</button></div>}
              {result.lpId && <div>LP Position ID: <span style={{ fontWeight: 800 }}>#{result.lpId}</span></div>}
            </div>
          )}
        </div>)}
          </div></div>
          </>
        )}
      </div>
    </div>
  );
}

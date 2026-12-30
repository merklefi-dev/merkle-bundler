"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CONTRACTS } from "../../lib/contracts";
import { USDC_ADDRESS } from "../../lib/chain";
import { CHAIN_ID, EXPLORER } from "../../lib/chain";
import { ethers } from "ethers";
import { keccak_256 } from "@noble/hashes/sha3";
import { getLocalWallet, getLocalWallets, importLocalWallet, setActiveLocalWallet, removeLocalWallet, signAuthorization, getLocalWalletPrivateKey, isLocalWalletUnlocked, unlockLocalWallet, getActiveLocalWalletAddress, hasLocalVault, setupLocalVault, MERKLE_IMPL_V2, type LocalWalletEntry } from "../../lib/merkleWallet";
import { makeProvider } from "../../lib/rpc";
import { grindGpu } from "./gpu-grind";
import { FONT, CONTAINER, HERO_TITLE, HERO_DESC, CARD, INPUT, LABEL, HINT, BTN_PRIMARY_BLOCK, BTN_OUTLINE_BLOCK } from "../../lib/ui";


const MAX_PATTERN = 8;
const TREASURY = CONTRACTS.treasury;
const VANITY_REGISTRY = CONTRACTS.vanityRegistry;
const REGISTRY_ABI = [
  "function buyCreditUsdc(uint8 tier)",
  "function buyCreditEth(uint8 tier) payable",
  "function ethRequired(uint8 tier) view returns (uint256)",
  "function reserveCredit(uint8 tier)",
  "function releaseCredit(uint8 tier)",
  "function creditBalance(address user, uint8 tier) view returns (uint256 available, uint256 reservedCount)",
];
async function fetchRegistryCredits(address: string): Promise<Record<number, number>> {
  const provider = makeProvider();
  const registry = new ethers.Contract(VANITY_REGISTRY, REGISTRY_ABI, provider);
  const credits: Record<number, number> = { 5: 0, 6: 0, 7: 0, 8: 0 };
  for (const tier of [5, 6, 7, 8]) {
    const [available, reservedCount] = await registry.creditBalance(address, tier);
    credits[tier] = Number(available);
  }
  return credits;
}
const USDC = USDC_ADDRESS;

const PRICE_USD: Record<number, number> = { 3: 0, 4: 0, 5: 29, 6: 79, 7: 129, 8: 299 };

function tierForBalance(balance: number): number {
  for (const tier of [8, 7, 6, 5, 4, 3]) if (balance >= PRICE_USD[tier]) return tier;
  return 4;
}
function readBalance(): number {
  try {
    const raw = localStorage.getItem("merklefi_vanity_balance");
    if (raw !== null) return Math.max(0, Number(raw) || 0);
    const credits = JSON.parse(localStorage.getItem("merklefi_vanity_credits") || "[]");
    const balance = Array.isArray(credits) ? credits.reduce((sum: number, c: any) => sum + (PRICE_USD[c?.tier] || 0), 0) : 0;
    localStorage.setItem("merklefi_vanity_balance", String(balance));
    return balance;
  } catch { return 0; }
}
function writeBalance(balance: number) {
  try {
    localStorage.setItem("merklefi_vanity_balance", String(Math.max(0, balance)));
    const tier = tierForBalance(balance);
    if (tier > 2) localStorage.setItem("merklefi_vanity_unlocked", String(tier));
    else localStorage.removeItem("merklefi_vanity_unlocked");
  } catch {}
}
function readUsedPayments(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem("merklefi_vanity_used") || "[]");
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}
function addBalance(amountUsd: number, txHash: string): number {
  const used = readUsedPayments();
  if (txHash && used.includes(txHash)) return readBalance();
  if (txHash) {
    used.push(txHash);
    try { localStorage.setItem("merklefi_vanity_used", JSON.stringify(used)); } catch {}
  }
  const balance = readBalance() + amountUsd;
  writeBalance(balance);
  return balance;
}
type CreditsByTier = Record<number, number>;
function readCreditsByTier(): CreditsByTier {
  try {
    const raw = localStorage.getItem("merklefi_vanity_credits_by_tier");
    if (raw) {
      const parsed = JSON.parse(raw);
      return { 5: parsed[5] || 0, 6: parsed[6] || 0, 7: parsed[7] || 0, 8: parsed[8] || 0 };
    }
    let balance = readBalance();
    const credits: CreditsByTier = { 5: 0, 6: 0, 7: 0, 8: 0 };
    for (const tier of [8, 7, 6, 5]) {
      while (balance >= PRICE_USD[tier]) { credits[tier] += 1; balance -= PRICE_USD[tier]; }
    }
    localStorage.setItem("merklefi_vanity_credits_by_tier", JSON.stringify(credits));
    return credits;
  } catch { return { 5: 0, 6: 0, 7: 0, 8: 0 }; }
}
function writeCreditsByTier(credits: CreditsByTier) {
  try { localStorage.setItem("merklefi_vanity_credits_by_tier", JSON.stringify(credits)); } catch {}
}
function addTierCredit(tier: number, txHash: string): CreditsByTier {
  const used = readUsedPayments();
  const credits = readCreditsByTier();
  if (txHash && used.includes(txHash)) return credits;
  if (txHash) {
    used.push(txHash);
    try { localStorage.setItem("merklefi_vanity_used", JSON.stringify(used)); } catch {}
  }
  credits[tier] = (credits[tier] || 0) + 1;
  writeCreditsByTier(credits);
  return credits;
}
function consumeTierCredit(tier: number): CreditsByTier {
  const credits = readCreditsByTier();
  if (credits[tier] > 0) credits[tier] -= 1;
  writeCreditsByTier(credits);
  return credits;
}
function consumeCredit(patternLength: number): number {
  const price = PRICE_USD[patternLength] || 0;
  const balance = Math.max(0, readBalance() - price);
  writeBalance(balance);
  return tierForBalance(balance);
}
const card = CARD;
const label: React.CSSProperties = { ...LABEL, marginTop: 0, marginBottom: 8 };
const input = INPUT;
const hint = HINT;
const btnPrimary = BTN_PRIMARY_BLOCK;
const btnGhost = BTN_OUTLINE_BLOCK;

function cleanHex(v: string, limit: number) {
  return v.toLowerCase().replace(/[^0-9a-f]/g, "").slice(0, Math.max(0, limit));
}

function formatEta(seconds: number) {
  if (!isFinite(seconds) || seconds <= 0) return "-";
  if (seconds < 60) return Math.max(1, Math.round(seconds)) + " sec";
  if (seconds < 3600) return Math.round(seconds / 60) + " min";
  if (seconds < 86400) return (seconds / 3600).toFixed(1) + " hours";
  return (seconds / 86400).toFixed(1) + " days";
}
function formatDuration(seconds: number) {
  const t = Math.max(0, Math.floor(seconds));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  if (h > 0) return h + "h " + String(m).padStart(2, "0") + "m " + String(sec).padStart(2, "0") + "s";
  if (m > 0) return m + "m " + String(sec).padStart(2, "0") + "s";
  return sec + "s";
}
function formatCompact(v: number) {
  if (v >= 1e9) return (v / 1e9).toFixed(2) + "B";
  if (v >= 1e6) return (v / 1e6).toFixed(2) + "M";
  if (v >= 1e3) return (v / 1e3).toFixed(1) + "K";
  return Math.round(v).toLocaleString();
}

export default function VanityGeneratorPage() {
  const [prefix, setPrefix] = useState("");
  const [suffix, setSuffix] = useState("");
  const [running, setRunning] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [lastRate, setLastRate] = useState(0);
  useEffect(() => { try { setLastRate(Number(localStorage.getItem("merklefi_vanity_last_rate") || "0") || 0); } catch {} }, []);
  const [result, setResult] = useState<{ address: string; privateKey: string } | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState("");
  const [walletStatus, setWalletStatus] = useState("");
  const [existing, setExisting] = useState("");
  const [upgradeTx, setUpgradeTx] = useState("");
  const [unlocked, setUnlocked] = useState(4);
  const [creditBalance, setCreditBalance] = useState(0);
  const [creditsByTier, setCreditsByTier] = useState<CreditsByTier>({ 5: 0, 6: 0, 7: 0, 8: 0 });
  const [paying, setPaying] = useState(false);
  const [ethPrice, setEthPrice] = useState(0);
  const [jobPattern, setJobPattern] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [confirmState, setConfirmState] = useState<{ title: string; body: string; action: () => void; single?: boolean } | null>(null);
  const [wallets, setWallets] = useState<LocalWalletEntry[]>([]); const [delegatedMap, setDelegatedMap] = useState<Record<string, boolean>>({}); const [revealedPk, setRevealedPk] = useState("");
  const [connectedAccount, setConnectedAccount] = useState("");
  const [ownerAccount, setOwnerAccount] = useState("");
  const [appDisconnected, setAppDisconnected] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [focusMode, setFocusMode] = useState<"choice" | "left" | "right">("choice"); const [hovered, setHovered] = useState<"none" | "left" | "right">("none"); const [walletMenuOpen, setWalletMenuOpen] = useState(false); useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFocusMode("choice"); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, []);
  const [needPw, setNeedPw] = useState(false); const [upgradePw, setUpgradePw] = useState("");
  const [importOpen, setImportOpen] = useState(false); const [importValue, setImportValue] = useState(""); const [importPw, setImportPw] = useState(""); const [importing, setImporting] = useState(false);
  const restoredRef = useRef(false);

  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    if (window.location.hostname === "127.0.0.1") {
      window.location.replace("http://localhost:" + window.location.port + window.location.pathname + window.location.search);
      return;
    }
    let localUnlocked = 2;
    try {
      const raw = localStorage.getItem("merklefi_vanity_job");
      const job = raw ? JSON.parse(raw) : null;
      const jobPatternLength = job ? (job.prefix || "").length + (job.suffix || "").length : 0;
      let tierCredits = readCreditsByTier();
      if (job && job.status === "found" && jobPatternLength > 4 && tierCredits[jobPatternLength] > 0 && localStorage.getItem("merklefi_vanity_job_consumed") !== job.result?.address) {
        tierCredits = consumeTierCredit(jobPatternLength);
        try { localStorage.setItem("merklefi_vanity_job_consumed", job.result?.address || ""); localStorage.removeItem("merklefi_vanity_reserved_tier"); localStorage.removeItem("merklefi_vanity_reserved_tier"); } catch {}
      }
      localUnlocked = [8, 7, 6, 5].find((t) => tierCredits[t] > 0) || 4;
      setCreditsByTier(tierCredits);
      if (localUnlocked > 2) setUnlocked(localUnlocked);
      if (job && (job.prefix || job.suffix)) {
        setPrefix(job.prefix || "");
        setSuffix(job.suffix || "");
        setJobPattern((job.prefix || "") + "|" + (job.suffix || ""));
        if (job.status === "found" && job.result) {
          setResult(job.result);
          setStatus("Congratulations, your vanity wallet is ready. Back up the private key before using it.");
        }
      }
    } catch {}
    setHydrated(true);
    setWallets(getLocalWallets());
    const activeWallet = getLocalWallet();
    if (activeWallet) setExisting(activeWallet.address);

    (async () => {
      try {
        const eth = (window as any).ethereum;
        if (!eth) return;
        const accounts: string[] = await eth.request({ method: "eth_accounts" });
        if (!accounts || !accounts[0]) return;
        const payer = accounts[0];
        try {
          const regCredits = await fetchRegistryCredits(payer);
          const localCredits = readCreditsByTier();
          const merged: Record<number, number> = { 5: 0, 6: 0, 7: 0, 8: 0 };
          for (const t of [5, 6, 7, 8]) merged[t] = Math.max(regCredits[t] || 0, localCredits[t] || 0);
          try { localStorage.setItem("merklefi_vanity_credits_by_tier", JSON.stringify(merged)); } catch {}
          setCreditsByTier(merged);
        } catch {}
        const provider = makeProvider();
        const latest = await provider.getBlockNumber();
        const topic = ethers.id("Transfer(address,address,uint256)");
        const fromTopic = ethers.zeroPadValue(payer, 32);
        const toTopic = ethers.zeroPadValue(TREASURY, 32);
        let best = localUnlocked;
        const usedPayments = readUsedPayments();
        const foundPayments: { usd: number; txHash: string }[] = [];
        for (let end = latest; end > Math.max(0, latest - 400000); end -= 50000) {
          const logs = await provider.getLogs({
            address: USDC, topics: [topic, fromTopic, toTopic],
            fromBlock: Math.max(0, end - 49999), toBlock: end,
          });
          for (const log of logs) {
            if (usedPayments.includes(log.transactionHash)) continue;
            if (foundPayments.some((c) => c.txHash === log.transactionHash)) continue;
            const rawAmt = BigInt(log.data);
            const usd = rawAmt >= 1000000000000n ? Number(rawAmt / 1000000000000000000n) : Number(rawAmt / 1000000n);
            if (usd >= 10) foundPayments.push({ usd, txHash: log.transactionHash });
          }
        }
        if (foundPayments.length) {
          let tierCredits = readCreditsByTier();
          let added = 0;
          for (const payment of foundPayments) {
            const tier = [8, 7, 6, 5].find((t) => PRICE_USD[t] === payment.usd);
            if (tier) { tierCredits = addTierCredit(tier, payment.txHash); added += 1; }
          }
          if (added) {
            setCreditsByTier(tierCredits);
            setStatus("Payment found on-chain. Vanity credit added for its tier.");
          }
        }
      } catch {}
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (unlocked > 2) localStorage.setItem("merklefi_vanity_unlocked", String(unlocked));
      else localStorage.removeItem("merklefi_vanity_unlocked");
      if (!prefix && !suffix) return;
      const raw = localStorage.getItem("merklefi_vanity_job");
      const old = raw ? JSON.parse(raw) : null;
      if (old && old.status === "found" && old.result && !result) return;
      localStorage.setItem("merklefi_vanity_job", JSON.stringify({
        prefix, suffix, attempts: result ? attempts : 0, elapsed: result ? elapsed : 0,
        status: result ? "found" : running ? "running" : "idle",
        result: result || null, unlocked, owner: localStorage.getItem("merklefi_vanity_owner"), updatedAt: Date.now(),
      }));
    } catch {}
  }, [hydrated, prefix, suffix, attempts, elapsed, running, result, unlocked]);
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);
  const stopRef = useRef(false);
  const runningRef = useRef(false);
  const grindLenRef = useRef(0);
  const stopReasonRef = useRef("");
  useEffect(() => {
    const eth = (window as any).ethereum;
    if (!eth || !eth.on) return;
    const handler = (accounts: string[]) => {
      if (!runningRef.current || grindLenRef.current <= 4) return;
      const owner = localStorage.getItem("merklefi_vanity_owner");
      const acct = accounts && accounts[0] ? accounts[0] : "";
      if (!acct || (owner && acct.toLowerCase() !== owner.toLowerCase())) {
        stopReasonRef.current = "wallet";
        stopRef.current = true;
      }
    };
    eth.on("accountsChanged", handler);
    return () => { if (eth.removeListener) eth.removeListener("accountsChanged", handler); };
  }, []);

  useEffect(() => {
    const w = getLocalWallet();
    if (w) setExisting(w.address);
    fetch("https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd")
      .then((r) => r.json())
      .then((j) => { if (j?.ethereum?.usd) setEthPrice(j.ethereum.usd); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    async function syncVanityAccount() {
      try {
        setOwnerAccount(localStorage.getItem("merklefi_vanity_owner") || ""); setExisting(getActiveLocalWalletAddress() || ""); setWallets(getLocalWallets());
        const disconnected = localStorage.getItem("merklefi_disconnected") === "1";
        setAppDisconnected(disconnected);
        if (disconnected) { setConnectedAccount(""); return; }
        const mode = localStorage.getItem("merklefi_account_mode") || "EOA";
        if (mode === "LOCAL") { setConnectedAccount(isLocalWalletUnlocked() ? (getActiveLocalWalletAddress() || "") : ""); return; }
        const eth = (window as any).ethereum;
        if (!eth) { setConnectedAccount(""); return; }
        const accounts: string[] = await eth.request({ method: "eth_accounts" });
        setConnectedAccount(accounts && accounts[0] ? accounts[0] : "");
      } catch { setConnectedAccount(""); }
    }
    syncVanityAccount();
    const onMode = () => { syncVanityAccount(); };
    window.addEventListener("merklefi:account-mode", onMode);
    const eth = (window as any).ethereum;
    if (eth && eth.on) eth.on("accountsChanged", onMode);
    return () => {
      window.removeEventListener("merklefi:account-mode", onMode);
      if (eth && eth.removeListener) eth.removeListener("accountsChanged", onMode);
    };
  }, []);
  useEffect(() => {
    if (!wallets.length) return;
    let cancelled = false;
    const seeded: Record<string, boolean> = {};
    for (const w of wallets) { try { if (localStorage.getItem("merklefi_upgrade_tx_" + w.address.toLowerCase())) seeded[w.address.toLowerCase()] = true; } catch {} }
    if (Object.keys(seeded).length) setDelegatedMap((prev) => ({ ...seeded, ...prev }));
    (async () => {
      const provider = makeProvider();
      for (let i = 0; i < wallets.length && !cancelled; i += 5) {
        const chunk = wallets.slice(i, i + 5);
        const entries = await Promise.all(chunk.map(async (w) => {
          for (let attempt = 0; attempt < 3; attempt++) {
            try { return [w.address.toLowerCase(), (await provider.getCode(w.address)).toLowerCase().startsWith("0xef0100")] as const; }
            catch { await new Promise((r) => setTimeout(r, 600 * (attempt + 1))); }
          }
          return null;
        }));
        if (!cancelled) setDelegatedMap((prev) => { const next = { ...prev }; for (const e of entries) { if (e) next[e[0]] = e[1]; } return next; });
      }
    })();
    return () => { cancelled = true; };
  }, [wallets]);
  useEffect(() => { try { setUpgradeTx(existing ? localStorage.getItem("merklefi_upgrade_tx_" + existing.toLowerCase()) || "" : ""); } catch { setUpgradeTx(""); } }, [existing]);
  async function doImportWallet() {
    if (importing) return;
    setImporting(true);
    try {
      const raw = importValue.trim();
      if (!raw) throw new Error("Paste a private key or recovery phrase first.");
      let pk = "";
      const words = raw.split(/\s+/);
      if (words.length >= 12) {
        pk = ethers.Wallet.fromPhrase(words.join(" ").toLowerCase()).privateKey;
      } else {
        const hex = raw.replace(/\s+/g, "").replace(/^0x/i, "");
        if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error("That does not look like a private key or recovery phrase.");
        pk = "0x" + hex;
      }
      const addr = new ethers.Wallet(pk).address;
      if (wallets.some((w) => w.address.toLowerCase() === addr.toLowerCase())) throw new Error("This wallet is already saved on this device: " + addr);
      if (!isLocalWalletUnlocked()) {
        if (!importPw) throw new Error(hasLocalVault() ? "Enter your local wallet password to unlock the vault." : "Set a password to protect imported wallets on this device.");
        if (hasLocalVault()) {
          const ok = await unlockLocalWallet(importPw);
          if (!ok) throw new Error("Wrong local wallet password.");
        } else {
          await setupLocalVault(importPw);
        }
      }
      const wallet = await importLocalWallet(pk, "Imported Wallet");
      setWallets(getLocalWallets());
      setActiveLocalWallet(wallet.address);
      setExisting(wallet.address);
      setRevealedPk("");
      setImportValue("");
      setImportPw("");
      setImportOpen(false);
      setWalletStatus("Imported wallet saved on this device: " + wallet.address);
      setStatus("Imported wallet saved on this device: " + wallet.address);
    } catch (e: any) {
      const msg = e?.message || "Import failed. Check the private key or phrase and try again.";
      setWalletStatus(msg);
      setStatus(msg);
    } finally {
      setImporting(false);
    }
  }
  const patternLength = prefix.length + suffix.length;
  const expected = patternLength ? Math.pow(16, patternLength) : 0;
  const rate = elapsed > 0.5 ? attempts / elapsed : 0;
  const displayRate = rate || lastRate;
  useEffect(() => {
    if (!running || !rate || elapsed < 2) return;
    try { localStorage.setItem("merklefi_vanity_last_rate", String(Math.round(rate))); } catch {}
    if (!lastRate || Math.abs(rate - lastRate) / rate > 0.02) setLastRate(rate);
  }, [running, rate, elapsed, lastRate]);
  const locked = !!ownerAccount && (appDisconnected || !connectedAccount || connectedAccount.toLowerCase() !== ownerAccount.toLowerCase());
  const preview = useMemo(() => {
    const mid = "x".repeat(Math.max(0, 40 - patternLength));
    return "0x" + prefix + mid + suffix;
  }, [prefix, suffix, patternLength]);

  const priceUsd = PRICE_USD[patternLength] || 0;
  const tooLong = patternLength > MAX_PATTERN;
  const needsPayment = !tooLong && patternLength > 4 && (locked || !(creditsByTier[patternLength] > 0));
  const shortfallUsd = priceUsd;
  const otherTierCredits = locked ? [] : [5, 6, 7, 8].filter((t) => t !== patternLength && creditsByTier[t] > 0);
  const ethAmount = ethPrice > 0 && shortfallUsd ? shortfallUsd / ethPrice : 0;

  async function connectWallet() {
    const eth = (window as any).__merkleProvider || (window as any).ethereum;
    if (!eth) { setStatus("No wallet found. Install MetaMask or Rabby."); return; }
    try {
      const a: string[] = await eth.request({ method: "eth_requestAccounts" });
      try { localStorage.removeItem("merklefi_disconnected"); } catch {}
      setConnectedAccount(a && a[0] ? a[0] : "");
    } catch {}
  }

  async function pay(method: "USDC" | "ETH") {
    const eth = (window as any).ethereum;
    if (!eth) { setStatus("No wallet found. Install MetaMask or Rabby to pay."); return; }
    setPaying(true);
    try {
      const provider = new ethers.BrowserProvider(eth);
      await provider.send("eth_requestAccounts", []);
      const network = await provider.getNetwork();
      if (Number(network.chainId) !== CHAIN_ID) {
        await provider.send("wallet_switchEthereumChain", [{ chainId: "0x" + CHAIN_ID.toString(16) }]);
      }
      const signer = await provider.getSigner();
      try { localStorage.setItem("merklefi_vanity_owner", await signer.getAddress()); } catch {}
      setStatus("Confirm the payment in your wallet.");
      let tx;
      const registry = new ethers.Contract(VANITY_REGISTRY, REGISTRY_ABI, signer);
      if (method === "USDC") {
        const usdc = new ethers.Contract(USDC, ["function approve(address,uint256) returns (bool)", "function allowance(address,address) view returns (uint256)", "function decimals() view returns (uint8)"], signer);
        const decimals = Number(await usdc.decimals());
        const amount = ethers.parseUnits(String(shortfallUsd), decimals);
        const allowance = await usdc.allowance(await signer.getAddress(), VANITY_REGISTRY);
        if (allowance < amount) {
          setStatus("Approve USDC for the vanity registry.");
          const approveTx = await usdc.approve(VANITY_REGISTRY, amount);
          await approveTx.wait();
        }
        setStatus("Confirm the credit purchase in your wallet.");
        tx = await registry.buyCreditUsdc(patternLength);
      } else {
        const required = await registry.ethRequired(patternLength);
        tx = await registry.buyCreditEth(patternLength, { value: required });
      }
      setStatus("Payment sent, waiting for confirmation.");
      await tx.wait();
      const regCredits = await fetchRegistryCredits(await signer.getAddress());
      const localCredits = readCreditsByTier();
      const tierCredits: Record<number, number> = { 5: 0, 6: 0, 7: 0, 8: 0 };
      for (const t of [5, 6, 7, 8]) tierCredits[t] = Math.max(regCredits[t] || 0, localCredits[t] || 0);
      try { localStorage.setItem("merklefi_vanity_credits_by_tier", JSON.stringify(tierCredits)); } catch {}
      setCreditsByTier(tierCredits);
      setStatus("Paid. One " + patternLength + "-digit vanity credit ready. Credits are tier-specific and used when a wallet is found.");
    } catch (e: any) {
      setStatus("Payment failed: " + (e?.shortMessage || e?.message || "unknown error"));
    }
    setPaying(false);
  }

  async function grind(opts?: { resume?: boolean; confirmed?: boolean; attempts?: number; elapsed?: number; prefix?: string; suffix?: string }) {
    const p = opts?.prefix !== undefined ? opts.prefix : prefix;
    const sfx = opts?.suffix !== undefined ? opts.suffix : suffix;
    const len = p.length + sfx.length;
    if (!len) { setStatus("Enter a prefix, a suffix, or both. Hex characters only: 0-9 and a-f."); return; }
    if (len > MAX_PATTERN) { setStatus("Total pattern max " + MAX_PATTERN + " characters. Prefix plus suffix combined."); return; }
    if (len > 4) {
      const eth = (window as any).ethereum;
      const accounts: string[] = eth ? await eth.request({ method: "eth_accounts" }).catch(() => []) : [];
      if (!accounts[0]) { setStatus("Connect the wallet that paid for this tier to start the grind."); return; }
      const owner = localStorage.getItem("merklefi_vanity_owner");
      if (owner && owner.toLowerCase() !== accounts[0].toLowerCase()) { setStatus("This tier credit belongs to a different wallet. Connect that wallet to grind."); return; }
      if (!owner) { try { localStorage.setItem("merklefi_vanity_owner", accounts[0]); } catch {} }
      try {
        const readProvider = makeProvider();
        const readRegistry = new ethers.Contract(VANITY_REGISTRY, REGISTRY_ABI, readProvider);
        const [avail, reservedCount] = await readRegistry.creditBalance(accounts[0], len);
        const reservedTier = Number(localStorage.getItem("merklefi_vanity_reserved_tier") || "0");
        if (Number(reservedCount) > 0 && reservedTier === len) {
        } else if (Number(avail) > 0) {
          setStatus("Confirm reserving your " + len + "-digit credit in your wallet.");
          const provider = new ethers.BrowserProvider(eth);
          const network = await provider.getNetwork();
          if (Number(network.chainId) !== CHAIN_ID) {
            await provider.send("wallet_switchEthereumChain", [{ chainId: "0x" + CHAIN_ID.toString(16) }]);
          }
          const signer = await provider.getSigner();
          const registry = new ethers.Contract(VANITY_REGISTRY, REGISTRY_ABI, signer);
          const reserveTx = await registry.reserveCredit(len);
          await reserveTx.wait();
          try { localStorage.setItem("merklefi_vanity_reserved_tier", String(len)); } catch {}
          setCreditsByTier(await fetchRegistryCredits(accounts[0]));
        } else if (!(readCreditsByTier()[len] > 0)) {
          setStatus("This pattern needs a " + len + "-digit credit. Credits are tier-specific.");
          return;
        }
      } catch (e: any) {
        if (e?.code === 4001 || e?.code === "ACTION_REJECTED") { setStatus("Credit reservation cancelled."); return; }
        if (!(readCreditsByTier()[len] > 0)) { setStatus("Could not verify your credit on-chain. Try again."); return; }
      }
    }
    if (!opts?.resume && result) {
      try {
        const hist = JSON.parse(localStorage.getItem("merklefi_vanity_history") || "[]");
        hist.push({ ...result, savedAt: Date.now() });
        localStorage.setItem("merklefi_vanity_history", JSON.stringify(hist));
      } catch {}
    }
    stopRef.current = false;
    stopReasonRef.current = "";
    runningRef.current = true;
    grindLenRef.current = len;
    setRunning(true);
    setResult(null);
    setShowKey(false);
    setJobPattern(p + "|" + sfx);
    const baseAttempts = opts?.resume ? opts.attempts || 0 : 0;
    const baseElapsed = opts?.resume ? opts.elapsed || 0 : 0;
    setAttempts(baseAttempts);
    setElapsed(baseElapsed);
    const started = Date.now() - baseElapsed * 1000;
    let count = baseAttempts;
    const saveJob = (status: string, found?: { address: string; privateKey: string }) => {
      try {
        localStorage.setItem("merklefi_vanity_job", JSON.stringify({
          prefix: p, suffix: sfx, attempts: count,
          elapsed: (Date.now() - started) / 1000,
          status, result: found || null, owner: localStorage.getItem("merklefi_vanity_owner"), updatedAt: Date.now(),
        }));
      } catch {}
    };
    saveJob("running");
    const found = await new Promise<{ privateKey: string } | null>((resolve) => {
      const workerCount = Math.max(1, Math.min(16, (navigator.hardwareConcurrency || 4) - 1));
      const workers: Worker[] = [];
      let done = false;
      let lastUi = 0;
      let lastSave = 0;
      const finish = (value: { privateKey: string } | null) => {
        if (done) return;
        done = true;
        clearInterval(stopTimer);
        workers.forEach((w) => w.terminate());
        resolve(value);
      };
      const stopTimer = setInterval(() => { if (stopRef.current) finish(null); }, 200);
const report = (delta: number) => {
        count += delta;
        const nowMs = Date.now();
        if (nowMs - lastUi > 100) {
          lastUi = nowMs;
          setAttempts(count);
          setElapsed((nowMs - started) / 1000);
        }
        if (nowMs - lastSave > 1000) {
          lastSave = nowMs;
          saveJob("running");
        }
      };
      for (let i = 0; i < workerCount; i++) {
        const worker = new Worker(new URL("./grind.worker.ts", import.meta.url), { type: "module" });
        worker.onmessage = (e: MessageEvent) => {
          if (e.data.type === "found") { finish({ privateKey: e.data.privateKey }); return; }
          report(e.data.delta || 0);
        };
        worker.onerror = () => finish(null);
        workers.push(worker);
        worker.postMessage({ prefix: p, suffix: sfx });
      }
      grindGpu(p, sfx, report, () => done || stopRef.current)
        .then((privateKey) => { if (privateKey) finish({ privateKey }); })
        .catch((e) => { console.error("GPU grind failed", e); setStatus("GPU boost unavailable, CPU grinding only. " + (e && e.message ? e.message : e)); });
    });
    if (found) {
      const privateKey = found.privateKey;
      const address = ethers.computeAddress(privateKey);
      const lower = address.toLowerCase();
      if ((p && !lower.startsWith("0x" + p)) || (sfx && !lower.endsWith(sfx))) {
        setStatus("False positive discarded, continuing grind. Your credit is untouched.");
        grind({ resume: true, attempts: count, elapsed: (Date.now() - started) / 1000, prefix: p, suffix: sfx });
        return;
      }
      setAttempts(count);
      setElapsed((Date.now() - started) / 1000);
      setResult({ address, privateKey });
      if (isLocalWalletUnlocked()) { importLocalWallet(privateKey, "Vanity Wallet").then(() => setWallets(getLocalWallets())); }
      setExisting(address);
      setWallets(getLocalWallets());
      saveJob("found", { address, privateKey });
      if (len > 4) { setCreditsByTier(consumeTierCredit(len)); try { localStorage.setItem("merklefi_vanity_job_consumed", address); localStorage.removeItem("merklefi_vanity_reserved_tier"); localStorage.removeItem("merklefi_vanity_reserved_tier"); } catch {} }
      setRunning(false);
      setStatus("Congratulations, found after " + count.toLocaleString() + " attempts." + (len > 4 ? " Your " + len + "-digit credit has been used." : "") + " Back up the private key before using this wallet.");
      return;
    }
    saveJob("idle");
    setRunning(false);
    setAttempts(0);
    setElapsed(0);
    setStatus(stopReasonRef.current === "wallet" ? "Stopped. The connected wallet changed or disconnected. Progress is not saved, starting again begins from 0. Your credit stays until a wallet is found." : "Stopped after " + count.toLocaleString() + " attempts. Progress is not saved, starting again begins from 0.");
  }

  function copy(text: string, what: string) {
    navigator.clipboard.writeText(text);
    setStatus(what + " copied.");
  }

  function saveAsLocalWallet() {
    if (!result) return false;
    const doSave = () => {
      if (!isLocalWalletUnlocked()) { setStatus("Unlock or set up the local wallet password from the wallet menu first, then save again."); return; } importLocalWallet(result.privateKey).then(() => setWallets(getLocalWallets()));
      setExisting(result.address);
      setWallets(getLocalWallets());
      setStatus("Saved as your Merkle local wallet. It is ready for EIP-7702 delegation and USDC gas in the bundler.");
    };
    if (existing && existing.toLowerCase() !== result.address.toLowerCase()) {
      setConfirmState({
        title: "Replace local wallet?",
        body: "Replace your current Merkle local wallet " + existing + " with " + result.address + "? Make sure the old private key is backed up.",
        action: doSave,
      });
      return false;
    }
    doSave();
    return true;
  }

  function generateInstantWallet() {
    const doCreate = () => {
      const w = ethers.Wallet.createRandom();
      if (isLocalWalletUnlocked()) { importLocalWallet(w.privateKey, "Instant Wallet").then(() => setWallets(getLocalWallets())); }
      setExisting(w.address);
      setWallets(getLocalWallets());
      setResult({ address: w.address, privateKey: w.privateKey });
      setShowKey(false);
      setStatus("Instant wallet created for free. Back up the private key, then upgrade it to the MerkleFi implementation.");
    };
    if (running || attempts > 0) {
      setConfirmState({
        title: "Create instant wallet?",
        body: "Creating an instant wallet will replace the current result panel. Your pattern and credit stay.",
        action: doCreate,
      });
      return;
    }
    doCreate();
  }

  async function sendUpgradeTx(auth: any): Promise<string> {
    const eth = (window as any).ethereum;
    if (!eth) throw new Error("Connect your EOA wallet to pay the upgrade gas.");
    const accounts = await eth.request({ method: "eth_accounts" }).catch(() => []);
    if (!accounts || !accounts[0]) throw new Error("Connect your EOA wallet to pay the upgrade gas.");
    const quoteRes = await fetch("/api/upgrade");
    const quote = await quoteRes.json().catch(() => ({}));
    if (!quoteRes.ok || !quote.payTo || !quote.feeWei) throw new Error(quote.error || "Could not quote upgrade fee");
    const signer = await new ethers.BrowserProvider(eth).getSigner();
    const payTx = await signer.sendTransaction({ to: quote.payTo, value: BigInt(quote.feeWei), data: auth.account });
    await payTx.wait();
    const res = await fetch("/api/upgrade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ account: auth.account, paymentHash: payTx.hash, authorization: { nonce: auth.nonce, r: auth.r, s: auth.s, yParity: auth.yParity } }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.hash) throw new Error(data.error || "Upgrade relay failed");
    const codeAfter = await makeProvider().getCode(auth.account);
    if (!codeAfter.toLowerCase().startsWith("0xef0100")) throw new Error("Upgrade transaction was sent but the delegation did not apply. Tx: " + data.hash);
    return data.hash;
  }
  async function upgradeExistingLocalWallet() {
    if (upgrading) return;
    const address = getActiveLocalWalletAddress();
    if (!address) { setWalletStatus("No Merkle Local Wallet found in this browser. Create one free, or grind a vanity wallet first."); return; }
    try {
      const existingCode = await makeProvider().getCode(address);
      if (existingCode.toLowerCase() === "0xef0100" + MERKLE_IMPL_V2.slice(2).toLowerCase()) {
        setConfirmState({ title: "Already upgraded", body: "This wallet is already upgraded to the MerkleFi implementation. It is ready for USDC gas in the bundler, no need to upgrade again.", action: () => {}, single: true });
        return;
      }
    } catch {}
    let privateKey = getLocalWalletPrivateKey(address); if (!privateKey && upgradePw) { const ok = await unlockLocalWallet(upgradePw); if (!ok) { setWalletStatus("Wrong password. Try again."); return; } setUpgradePw(""); setNeedPw(false); privateKey = getLocalWalletPrivateKey(address); }
    if (!privateKey) { setNeedPw(true); setWalletStatus("Enter your local wallet password below to unlock it for this upgrade. Your EOA stays connected to pay the gas."); return; }
    setUpgrading(true);
    try {
      const wallet = new ethers.Wallet(privateKey);
      const provider = makeProvider();
      const code = await provider.getCode(wallet.address);
      if (code.toLowerCase() === "0xef0100" + MERKLE_IMPL_V2.slice(2).toLowerCase()) {
        setWalletStatus("This wallet is already upgraded to the MerkleFi implementation. It is ready for USDC gas in the bundler.");
        return;
      }
      setWalletStatus("Signing delegation authorization for " + wallet.address.slice(0, 8) + "..." + wallet.address.slice(-6) + "...");
      const nonce = await provider.getTransactionCount(wallet.address);
      const auth = signAuthorization(wallet, nonce);
      const hash = await sendUpgradeTx(auth);
      
      try { localStorage.setItem("merklefi_upgrade_tx_" + wallet.address.toLowerCase(), hash); } catch {} setUpgradeTx(hash); setDelegatedMap((prev) => ({ ...prev, [wallet.address.toLowerCase()]: true }));
      setWalletStatus("Upgraded to the MerkleFi implementation. Tx: " + hash + ". Open the bundler and pick Merkle Local Wallet to pay gas in USDC.");
    } catch (e: any) {
      setWalletStatus("Upgrade failed: " + (e?.message || e));
    } finally {
      setUpgrading(false);
    }
  }
  async function upgradeToMerkle() {
    if (!result || upgrading) return;
    if (!saveAsLocalWallet()) return;
    setUpgrading(true);
    try {
      const wallet = new ethers.Wallet(result.privateKey);
      const provider = makeProvider();
      const code = await provider.getCode(wallet.address);
      if (code.toLowerCase() === "0xef0100" + MERKLE_IMPL_V2.slice(2).toLowerCase()) {
        setStatus("This wallet is already upgraded to the MerkleFi implementation. It is ready for USDC gas in the bundler.");
        return;
      }
      const nonce = await provider.getTransactionCount(wallet.address);
      const auth = signAuthorization(wallet, nonce);
      const hash = await sendUpgradeTx(auth);
      try { localStorage.setItem("merklefi_upgrade_tx_" + wallet.address.toLowerCase(), hash); } catch {} setUpgradeTx(hash); setDelegatedMap((prev) => ({ ...prev, [wallet.address.toLowerCase()]: true }));
      setStatus("Upgraded to the MerkleFi implementation. Tx: " + hash + ". Open the bundler and pick Merkle Local Wallet to pay gas in USDC.");
    } catch (e: any) {
      setStatus("Upgrade failed: " + (e?.message || e));
    } finally {
      setUpgrading(false);
    }
  }

  function downloadBackup() {
    if (!result) return;
    const text = "MerkleFi vanity wallet backup\n\nAddress: " + result.address + "\nPrivate key: " + result.privateKey + "\n\nGenerated locally in your browser. Anyone with this private key controls the wallet. Store it offline.";
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "merklefi-vanity-" + result.address.slice(2, 8) + ".txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="mf-wormhole-bg" style={{ minHeight: "100vh", width: "100%", backgroundColor: "var(--bg)", color: "var(--text)", colorScheme: "dark", fontFamily: FONT }}>
      <div style={CONTAINER}>
        <div style={{ padding: "36px 0 8px" }}><h1 style={HERO_TITLE}>Smart Wallet<br /><span style={{ color: "var(--accent)" }}>Generator.</span></h1>
        {confirmState && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(15,35,64,.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 80 }} onClick={() => setConfirmState(null)}>
            <div style={{ ...card, maxWidth: 440, width: "100%", padding: 26 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ fontSize: 18, fontWeight: 900, color: "var(--text)" }}>{confirmState.title}</div>
              <p style={{ margin: "10px 0 20px", lineHeight: 1.65, color: "var(--muted)", fontSize: 14.5 }}>{confirmState.body}</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <button style={btnGhost} onClick={() => setConfirmState(null)}>Cancel</button>
                <button style={btnPrimary} onClick={() => { const a = confirmState.action; setConfirmState(null); a(); }}>{confirmState.single ? "Got it" : "Continue"}</button>
              </div>
            </div>
          </div>
        )}
        <p style={HERO_DESC}>
          A Smart Wallet is your own wallet address upgraded with smart contract powers: batch actions in one transaction and pay gas in USDC instead of ETH, without moving your funds to a new address.
        </p></div>

        
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, margin: "22px auto 0", maxWidth: 1180 }}>
          {[
            ["01", "Extensions block the upgrade", "Wallet extensions do not allow upgrading your address to a third-party implementation, so the upgrade needs a key created in your browser."],
            ["02", "Merkle Local Wallet", "Created and stored on this device, protected by your password. MerkleFi never sees the private key and cannot recover it."],
            ["03", "Export anytime", "Export the private key whenever you want and import it into MetaMask, Rabby, or another compatible wallet extension. Same address, same funds."],
          ].map(([n, t, d]) => (
            <div key={n} style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--accent)" }}>{n}</div>
              <div style={{ marginTop: 8, fontSize: 15, fontWeight: 800, color: "var(--text)" }}>{t}</div>
              <p style={{ ...hint, fontSize: 13.5, marginTop: 8, lineHeight: 1.65 }}>{d}</p>
            </div>
          ))}
        </div>
        {connectedAccount ? (<>
        {focusMode !== "choice" && <button style={{ marginTop: 18, padding: "6px 2px", fontSize: 13, fontWeight: 700, color: "var(--muted)", background: "transparent", border: "none", cursor: "pointer" }} onClick={() => setFocusMode("choice")}>&#8592; Back</button>}
        <div style={{ display: "grid", gridTemplateColumns: focusMode === "left" ? "1fr 0fr" : focusMode === "right" ? "0fr 1fr" : "1fr 1fr", gap: focusMode === "choice" ? 16 : 0, marginTop: 18, alignItems: "start", maxWidth: focusMode === "choice" ? 1180 : 760, marginLeft: "auto", marginRight: "auto", transition: "grid-template-columns 420ms ease, max-width 420ms ease, gap 420ms ease" }}>
        <div onMouseEnter={() => setHovered("left")} onMouseLeave={() => setHovered("none")} onFocus={() => setFocusMode("left")} onClick={(e) => { if (!(e.target as HTMLElement).closest("button,input,select,a")) setFocusMode("left"); }} style={{ minWidth: 0, overflow: "hidden", opacity: focusMode === "right" ? 0 : hovered === "right" && focusMode === "choice" ? 0.55 : 1, filter: hovered === "left" && focusMode === "choice" ? "drop-shadow(0 0 0.75rem rgba(var(--accent-rgb),0.25))" : "none", transform: hovered === "right" && focusMode === "choice" ? "scale(0.98)" : hovered === "left" && focusMode === "choice" ? "translateY(-4px)" : "scale(1)", transition: "opacity 350ms ease, filter 350ms ease, transform 350ms ease", visibility: focusMode === "right" ? "hidden" : "visible" }}>
          {focusMode === "choice" ? (
          <div style={{ ...card, minHeight: 380, display: "flex", flexDirection: "column", cursor: "pointer", padding: 28 }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: "var(--text)", lineHeight: 1.2 }}>Manage Merkle Local Wallet</div>
            <p style={{ ...hint, fontSize: 14.5, marginTop: 12, lineHeight: 1.65 }}>You already created a Merkle Local Wallet in this browser. Pick it, unlock it, and upgrade it to the MerkleFi implementation. Your address never changes, and gas is paid in USDC.</p>
            <div style={{ borderTop: "1px solid var(--border)", marginTop: 22, paddingTop: 18, display: "grid", gap: 12 }}>
              {["Pick your local wallet", "Unlock it with your password", "Sign the upgrade, your address never changes"].map((s, i) => (
                <div key={s} style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 13.5, color: "var(--text)" }}><span style={{ width: 22, height: 22, borderRadius: 999, border: "1px solid var(--border)", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 800, color: "var(--accent)", flexShrink: 0 }}>{i + 1}</span>{s}</div>
              ))}
            </div>
            <div style={{ marginTop: "auto", paddingTop: 24, fontSize: 14, fontWeight: 800, color: "var(--accent)" }}>Manage this wallet &#8594;</div>
          </div>
          ) : (<>
        {wallets.length === 0 && (
        <div style={{ ...card, textAlign: "center", padding: 32 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text)" }}>No local wallet on this device yet</div>
          <p style={{ ...hint, fontSize: 14, marginTop: 10 }}>Generate a vanity wallet or create a free instant wallet first, then upgrade it here or in the Bundler.</p>
          <button style={{ ...btnPrimary, marginTop: 16 }} onClick={() => setFocusMode("right")}>Generate a wallet</button>
          <button style={{ ...btnGhost, marginTop: 16, marginLeft: 10, padding: "12px 20px", fontSize: 13.5 }} onClick={() => setImportOpen(!importOpen)}>{importOpen ? "Close Import" : "Import Wallet"}</button>
          <div style={{ textAlign: "left", marginTop: 4 }}>
            {importOpen && (
              <div style={{ marginTop: 12, border: "1px solid var(--border)", borderRadius: 14, background: "var(--bg)", padding: "16px 18px" }}>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--accent)", marginBottom: 8 }}>IMPORT WALLET</div>
                <textarea value={importValue} onChange={(e) => setImportValue(e.target.value)} rows={3} placeholder="Paste a private key or 12/24-word recovery phrase" autoComplete="off" spellCheck={false} style={{ ...input, width: "100%", resize: "vertical", fontFamily: "monospace", fontSize: 13 }} />
                <p style={{ ...hint, fontSize: 12.5, marginTop: 8 }}>The key is encrypted with your local wallet password and stored only in this browser. MerkleFi never sees it. Only import wallets you own, and never paste a phrase from a compromised wallet here.</p>
                {!isLocalWalletUnlocked() && <input type="password" value={importPw} onChange={(e) => setImportPw(e.target.value)} placeholder={hasLocalVault() ? "Local wallet password" : "Set a local wallet password"} autoComplete="off" style={{ ...input, marginTop: 10 }} />}
                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  <button style={{ padding: "9px 18px", borderRadius: 999, border: "none", background: "var(--accent)", color: "#fff", fontSize: 13, fontWeight: 800, cursor: importing ? "not-allowed" : "pointer", opacity: importing ? 0.6 : 1 }} disabled={importing} onClick={doImportWallet}>{importing ? "Importing..." : "Import and save"}</button>
                  <button style={{ padding: "9px 18px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13, fontWeight: 700, cursor: "pointer" }} onClick={() => { setImportOpen(false); setImportValue(""); setImportPw(""); }}>Cancel</button>
                </div>
              </div>
            )}
          </div>
        </div>
        )}
        {wallets.length > 0 && (
          <div id="local-wallet-card" style={{ ...card, scrollMarginTop: 96 }}>
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--accent)" }}>SMART WALLET UPGRADE</div>
              <div style={{ marginTop: 6, fontSize: 22, fontWeight: 800, color: "var(--text)" }}>Upgrade your local wallet</div>
              <div style={{ marginTop: 6, fontSize: 13.5, color: "var(--muted)", lineHeight: 1.6, maxWidth: 640 }}>Delegate your local wallet to the MerkleFi implementation. Same address, batch actions in one transaction, gas paid in USDC.</div>
            </div>
            <label style={label}>Merkle Local Wallet</label>
            <div style={{ position: "relative" }}>
              <button onClick={() => setWalletMenuOpen(!walletMenuOpen)} style={{ width: "100%", height: 52, display: "flex", alignItems: "center", gap: 10, padding: "0 14px", borderRadius: 12, background: "var(--surface)", border: "1px solid var(--border)", cursor: "pointer", textAlign: "left" }}>
                <span style={{ width: 8, height: 8, borderRadius: 999, background: "var(--accent)", flexShrink: 0 }} />
                <span style={{ fontSize: 14, fontWeight: 700, color: "var(--text)", fontFamily: "monospace" }}>{existing.slice(0, 6)}...{existing.slice(-4)}</span>
                <span style={{ marginLeft: "auto" }}>{delegatedMap[existing.toLowerCase()] ? <span style={{ fontSize: 11, fontWeight: 800, color: "var(--accent)", background: "rgba(var(--accent-rgb),0.12)", border: "1px solid rgba(var(--accent-rgb),0.35)", padding: "3px 9px", borderRadius: 999 }}>Smart Wallet</span> : <span style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", border: "1px solid var(--border)", padding: "3px 9px", borderRadius: 999 }}>Not upgraded</span>}</span>
                <span style={{ color: "var(--muted)", fontSize: 12 }}>&#9662;</span>
              </button>
              {walletMenuOpen && (<>
                <div onClick={() => setWalletMenuOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
                <div style={{ position: "absolute", top: 58, left: 0, right: 0, zIndex: 41, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 6, maxHeight: 264, overflowY: "auto", boxShadow: "0 18px 40px rgba(0,0,0,0.5)" }}>
                  {wallets.map((w) => (
                    <button key={w.address} onClick={() => { setActiveLocalWallet(w.address); setExisting(w.address); setRevealedPk(""); setWalletStatus("Active Merkle local wallet: " + w.address); setWalletMenuOpen(false); }} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 10px", borderRadius: 9, background: w.address.toLowerCase() === existing.toLowerCase() ? "rgba(var(--accent-rgb),0.10)" : "transparent", border: "none", cursor: "pointer", textAlign: "left" }}>
                      <span style={{ width: 8, height: 8, borderRadius: 999, background: "var(--accent)", flexShrink: 0 }} />
                      <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text)", fontFamily: "monospace" }}>{w.address.slice(0, 6)}...{w.address.slice(-4)}</span>
                      <span style={{ marginLeft: "auto" }}>{delegatedMap[w.address.toLowerCase()] ? <span style={{ fontSize: 11, fontWeight: 800, color: "var(--accent)", background: "rgba(var(--accent-rgb),0.12)", border: "1px solid rgba(var(--accent-rgb),0.35)", padding: "3px 9px", borderRadius: 999 }}>Smart Wallet</span> : <span style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", border: "1px solid var(--border)", padding: "3px 9px", borderRadius: 999 }}>Not upgraded</span>}</span>
                      {w.address.toLowerCase() === existing.toLowerCase() && <span style={{ color: "var(--accent)", fontSize: 13, fontWeight: 800 }}>&#10003;</span>}
                    </button>
                  ))}
                </div>
              </>)}
            </div>
            {!delegatedMap[existing.toLowerCase()] && <p style={{ ...hint, fontSize: 14, marginTop: 12 }}>This wallet upgrades to a Smart Wallet automatically on its first bundle in the bundler. One transaction in the bundle is enough, and gas is paid in USDC.</p>}
          {needPw && <input type="password" value={upgradePw} onChange={(e) => setUpgradePw(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") upgradeExistingLocalWallet(); }} placeholder="Local wallet password" autoFocus style={{ ...input, marginTop: 14 }} />}
          <button style={{ ...btnPrimary, marginTop: 14, opacity: upgrading || delegatedMap[existing.toLowerCase()] ? 0.55 : 1, cursor: upgrading || delegatedMap[existing.toLowerCase()] ? "not-allowed" : "pointer" }} disabled={upgrading || !!delegatedMap[existing.toLowerCase()]} onClick={upgradeExistingLocalWallet}>{delegatedMap[existing.toLowerCase()] ? "Smart Wallet active" : upgrading ? "Upgrading..." : needPw ? "Unlock and upgrade" : "Upgrade this wallet now"}</button>
          {walletStatus && <p style={{ margin: "12px 0 0", padding: "11px 14px", background: "rgba(var(--accent-rgb),0.12)", border: "1px solid rgba(var(--accent-rgb),0.35)", borderRadius: 12, fontSize: 13, fontWeight: 700, color: "var(--accent)", lineHeight: 1.55 }}>{walletStatus}</p>}
            <div style={{ marginTop: 12, border: "1px solid var(--border)", borderRadius: 14, background: "var(--bg)", padding: "16px 18px", fontFamily: "'MF Digits', ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 15, fontWeight: 700, color: "var(--text)", wordBreak: "break-all" }}>
              <div>{existing}</div>
              {upgradeTx && <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700 }}><span style={{ color: "var(--muted)" }}>Upgrade tx: </span><a href={EXPLORER + "/tx/" + upgradeTx} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", textDecoration: "none" }}>{upgradeTx.slice(0, 10)}...{upgradeTx.slice(-8)}</a></div>}
              {revealedPk && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
                  <div style={{ fontFamily: "inherit", fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "#FF8A8A", marginBottom: 4 }}>PRIVATE KEY - NEVER SHARE THIS</div>
                  <div style={{ color: "#FF8A8A" }}>{revealedPk}</div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    <button style={{ padding: "7px 14px", borderRadius: 999, border: "none", background: "var(--accent)", color: "#fff", fontSize: 12, fontWeight: 800, cursor: "pointer" }} onClick={async () => { try { await navigator.clipboard.writeText(revealedPk); setStatus("Private key copied. Paste it somewhere safe, then clear your clipboard."); } catch { setStatus("Copy failed. Select the private key and copy it manually."); } }}>Copy private key</button>
                    <button style={{ padding: "7px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 12, fontWeight: 800, cursor: "pointer" }} onClick={() => { const blob = new Blob(["Merkle Local Wallet backup\nAddress: " + existing + "\nPrivate key: " + revealedPk + "\n"], { type: "text/plain" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "merkle-wallet-" + existing.slice(2, 10) + ".txt"; a.click(); URL.revokeObjectURL(url); setStatus("Backup downloaded for " + existing + ". Store it offline."); }}>Download backup</button>
                    <button style={{ padding: "7px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 12, fontWeight: 700, cursor: "pointer" }} onClick={() => setRevealedPk("")}>Hide</button>
                  </div>
                </div>
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
              <button style={{ ...btnGhost, padding: "11px 10px", fontSize: 13 }} onClick={async () => { try { await navigator.clipboard.writeText(existing); setStatus("Address copied: " + existing); } catch { setStatus("Copy failed. Select the address and copy it manually."); } }}>Copy Address</button>
              <button style={{ ...btnGhost, padding: "11px 10px", fontSize: 13 }} onClick={() => {
                const entry = wallets.find((w) => w.address.toLowerCase() === existing.toLowerCase());
                if (!entry) return;
                const pk = getLocalWalletPrivateKey(entry.address);
                if (!pk) {
                  setConfirmState({ title: "Wallet is locked", body: "Unlock the local wallet from the wallet menu in the header first, then export again.", action: () => {}, single: true });
                  return;
                }
                setConfirmState({
                  title: "Export private key?",
                  body: "The private key for " + entry.address + " will be shown on screen. Anyone with this key controls the wallet and its funds. Make sure nobody is watching, and never share it.",
                  action: () => {
                    setRevealedPk(pk);
                    setStatus("Private key shown above for " + entry.address + ". Copy it or download the backup, then hide it.");
                  },
                });
              }}>Export Key</button>
              <button style={{ ...btnGhost, padding: "11px 10px", fontSize: 13 }} onClick={() => setImportOpen(!importOpen)}>{importOpen ? "Close Import" : "Import Wallet"}</button>
              <button style={{ ...btnGhost, padding: "11px 10px", fontSize: 13, color: "#FF8A8A", borderColor: "rgba(255,92,92,0.35)" }} onClick={() => {
                setConfirmState({
                  title: "Delete this wallet?",
                  body: "The wallet " + existing + " will be removed from this browser. If you have not exported its private key, access to its funds is lost permanently.",
                  action: async () => {
                    await removeLocalWallet(existing);
                    const list = getLocalWallets();
                    setWallets(list);
                    setExisting(list[0]?.address || "");
                    setStatus(list.length ? "Wallet deleted. Active wallet is now " + list[0].address : "Wallet deleted. No local wallets left on this device.");
                  },
                });
              }}>Delete Wallet</button>
            </div>
            {importOpen && (
              <div style={{ marginTop: 12, border: "1px solid var(--border)", borderRadius: 14, background: "var(--bg)", padding: "16px 18px" }}>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--accent)", marginBottom: 8 }}>IMPORT WALLET</div>
                <textarea value={importValue} onChange={(e) => setImportValue(e.target.value)} rows={3} placeholder="Paste a private key or 12/24-word recovery phrase" autoComplete="off" spellCheck={false} style={{ ...input, width: "100%", resize: "vertical", fontFamily: "monospace", fontSize: 13 }} />
                <p style={{ ...hint, fontSize: 12.5, marginTop: 8 }}>The key is encrypted with your local wallet password and stored only in this browser. MerkleFi never sees it. Only import wallets you own, and never paste a phrase from a compromised wallet here.</p>
                {!isLocalWalletUnlocked() && <input type="password" value={importPw} onChange={(e) => setImportPw(e.target.value)} placeholder={hasLocalVault() ? "Local wallet password" : "Set a local wallet password"} autoComplete="off" style={{ ...input, marginTop: 10 }} />}
                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  <button style={{ padding: "9px 18px", borderRadius: 999, border: "none", background: "var(--accent)", color: "#fff", fontSize: 13, fontWeight: 800, cursor: importing ? "not-allowed" : "pointer", opacity: importing ? 0.6 : 1 }} disabled={importing} onClick={doImportWallet}>{importing ? "Importing..." : "Import and save"}</button>
                  <button style={{ padding: "9px 18px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13, fontWeight: 700, cursor: "pointer" }} onClick={() => { setImportOpen(false); setImportValue(""); setImportPw(""); }}>Cancel</button>
                </div>
              </div>
            )}
            
          </div>
        )}
          </>)}
        </div>
        <div onMouseEnter={() => setHovered("right")} onMouseLeave={() => setHovered("none")} onFocus={() => setFocusMode("right")} onClick={(e) => { if (!(e.target as HTMLElement).closest("button,input,select,a")) setFocusMode("right"); }} style={{ minWidth: 0, overflow: "hidden", opacity: focusMode === "left" ? 0 : hovered === "left" && focusMode === "choice" ? 0.55 : 1, filter: hovered === "right" && focusMode === "choice" ? "drop-shadow(0 0 0.75rem rgba(var(--accent-rgb),0.25))" : "none", transform: hovered === "left" && focusMode === "choice" ? "scale(0.98)" : hovered === "right" && focusMode === "choice" ? "translateY(-4px)" : "scale(1)", transition: "opacity 350ms ease, filter 350ms ease, transform 350ms ease", visibility: focusMode === "left" ? "hidden" : "visible" }}>
          {focusMode === "choice" ? (
          <div style={{ ...card, minHeight: 380, display: "flex", flexDirection: "column", cursor: "pointer", padding: 28 }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: "var(--text)", lineHeight: 1.2 }}>Create Merkle Local Wallet</div>
            <p style={{ ...hint, fontSize: 14.5, marginTop: 12, lineHeight: 1.65 }}>Generate a brand new wallet with an address that starts or ends exactly how you want. Your unique address, ground on your own device, keys never leave your browser, and you can export the key into MetaMask or Rabby anytime. Vanity up to 4 characters is free.</p>
            <div style={{ borderTop: "1px solid var(--border)", marginTop: 22, paddingTop: 18, display: "grid", gap: 12 }}>
              {["Choose your pattern, prefix or suffix", "Grind until your address appears", "Set a password and save it locally"].map((s, i) => (
                <div key={s} style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 13.5, color: "var(--text)" }}><span style={{ width: 22, height: 22, borderRadius: 999, border: "1px solid var(--border)", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 800, color: "var(--accent)", flexShrink: 0 }}>{i + 1}</span>{s}</div>
              ))}
            </div>
            <div style={{ marginTop: "auto", paddingTop: 24, fontSize: 14, fontWeight: 800, color: "var(--accent)" }}>Create my wallet &#8594;</div>
          </div>
          ) : (<>
        <div id="grind-card" style={{ ...card, scrollMarginTop: 96 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--accent)" }}>VANITY GENERATOR</div>
            <div style={{ marginTop: 6, fontSize: 22, fontWeight: 800, color: "var(--text)" }}>Generate a vanity wallet</div>
            <div style={{ marginTop: 6, fontSize: 13.5, color: "var(--muted)", lineHeight: 1.6, maxWidth: 640 }}>Grind a local wallet address with your own prefix or suffix. Up to 4 characters are free, longer patterns use a paid tier credit.</div>
          </div>
          {status && (connectedAccount || !status.startsWith("Saved progress")) && <p style={{ margin: "0 0 20px", padding: "11px 14px", background: "rgba(var(--accent-rgb),0.12)", border: "1px solid rgba(var(--accent-rgb),0.35)", borderRadius: 12, fontSize: 13, fontWeight: 700, color: "var(--accent)", lineHeight: 1.55 }}>{status}</p>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, border: "1px solid rgba(var(--accent-rgb),0.35)", borderRadius: 999, background: "rgba(var(--accent-rgb),0.12)", padding: "10px 16px", fontSize: 14, fontWeight: 800, color: "var(--text)" }}>
            <span style={{ width: 7, height: 7, borderRadius: 999, background: "var(--accent)", display: "inline-block" }} />
            Up to 4 free
          </span>
          {[5, 6, 7, 8].map((tier) => (
            <span key={tier} style={{ display: "inline-flex", alignItems: "center", gap: 6, border: "1px solid " + ((!locked && creditsByTier[tier] > 0) ? "rgba(var(--accent-rgb),0.35)" : "var(--border)"), borderRadius: 999, background: (!locked && creditsByTier[tier] > 0) ? "rgba(var(--accent-rgb),0.12)" : "var(--surface)", padding: "10px 16px", fontSize: 14, fontWeight: 800, color: (!locked && creditsByTier[tier] > 0) ? "var(--text)" : "var(--muted)" }}>
              {tier}-digit
              <span style={{ borderRadius: 999, background: (!locked && creditsByTier[tier] > 0) ? "var(--accent)" : "var(--surface-2)", color: (!locked && creditsByTier[tier] > 0) ? "#FFFFFF" : "var(--muted)", padding: "2px 9px", fontSize: 12.5, fontWeight: 800 }}>
                x{locked ? 0 : creditsByTier[tier]}
              </span>
            </span>
          ))}
        </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
            <div>
              <label style={label}>Prefix after 0x</label>
              <input disabled={!connectedAccount || running} style={{ ...input, opacity: connectedAccount ? 1 : 0.55, cursor: connectedAccount ? "text" : "not-allowed" }} value={connectedAccount ? prefix : ""} onChange={(e) => { const v = cleanHex(e.target.value, MAX_PATTERN); setPrefix(v); setSuffix((prev) => prev.slice(0, Math.max(0, MAX_PATTERN - v.length))); }} placeholder={"0".repeat(Math.max(0, MAX_PATTERN - suffix.length))} />
              <p style={hint}>Hex only: 0-9, a-f. Letters like g-z cannot appear in an address.</p>
            </div>
            <div>
              <label style={label}>Suffix</label>
              <input disabled={!connectedAccount || running} style={{ ...input, opacity: connectedAccount ? 1 : 0.55, cursor: connectedAccount ? "text" : "not-allowed" }} value={connectedAccount ? suffix : ""} onChange={(e) => setSuffix(cleanHex(e.target.value, MAX_PATTERN - prefix.length))} placeholder={"0".repeat(Math.max(0, MAX_PATTERN - prefix.length))} />
              <p style={hint}>Prefix and suffix combine. Suffix room left: {Math.max(0, MAX_PATTERN - prefix.length)} characters.</p>
            </div>
          </div>

          <div style={{ marginTop: 20, border: "1px solid var(--border)", borderRadius: 18, background: "var(--bg)", padding: "22px 24px" }}>
            <div style={{ fontFamily: "'MF Digits', ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 17, fontWeight: 700, wordBreak: "break-all", color: "var(--text)" }}>{preview}</div>
          </div>

          {needsPayment && otherTierCredits.length > 0 && !running && (
            <p style={{ ...hint, marginTop: 16, textAlign: "center", color: "#F5C66B" }}>
              You have {otherTierCredits.map((t) => creditsByTier[t] + "x " + t + "-digit").join(", ")} credit{otherTierCredits.length > 1 ? "s" : ""}. Credits are tier-specific, this {patternLength}-digit pattern needs its own credit.
            </p>
          )}

          {locked && !running ? (
            <button style={{ ...btnPrimary, marginTop: 20 }} onClick={async () => { const eth = (window as any).ethereum; if (!eth) { setStatus("No wallet found. Install MetaMask or Rabby."); return; } try { const a: string[] = await eth.request({ method: "eth_requestAccounts" }); setConnectedAccount(a && a[0] ? a[0] : ""); } catch {} }}>Connect Payer Wallet</button>
          ) : tooLong && !running ? (
            <p style={{ ...hint, marginTop: 20, textAlign: "center", color: "#FF8A8A" }}>Total pattern is {patternLength} characters, max is {MAX_PATTERN}. Shorten the prefix or suffix.</p>
          ) : needsPayment && !running ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 20 }}>
              <button style={btnPrimary} disabled={paying} onClick={() => pay("USDC")}>{paying ? "Processing..." : "Pay $" + shortfallUsd + " USDC"}</button>
              <button style={btnGhost} disabled={paying || !ethAmount} onClick={() => pay("ETH")}>{ethAmount ? "Pay " + ethAmount.toFixed(5) + " ETH" : "Loading ETH price..."}</button>
            </div>
          ) : !running ? (
            <button style={{ ...btnPrimary, marginTop: 20 }} onClick={() => grind()}>Start Grinding</button>
          ) : (
            <button style={{ ...btnGhost, marginTop: 20, color: "#FF8A8A", borderColor: "rgba(255,138,138,0.4)" }} onClick={() => setConfirmState({ title: "Stop grinding?", body: "Your " + attempts.toLocaleString() + " attempts will be lost. Starting again begins a new search from 0. Your credit stays until a wallet is found.", action: () => { stopRef.current = true; } })}>Stop</button>
          )}

          {!locked && running && (
            <div style={{ marginTop: 16, border: "1px solid var(--border)", borderRadius: 14, background: "var(--bg)", padding: "16px 18px", display: "grid", gap: 8 }}>
              {[
                ["Attempts", attempts.toLocaleString()],
                ["Elapsed", formatDuration(elapsed)],
                ["Rate", rate ? Math.round(rate).toLocaleString() + " /sec" : "measuring..."],
                ["Expected", expected ? expected.toLocaleString() + " attempts" : "-"],
                ["Progress", expected ? ((attempts / expected) * 100).toFixed(1) + "% of expected" : "-"],
                ["Chance found by now", expected ? ((1 - Math.exp(-attempts / expected)) * 100).toFixed(1) + "%" : "-"],
                ["ETA (average)", rate && expected ? formatEta(expected / rate) + " total" : "-"],
              ].filter((r) => r[1]).map((r, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 16, fontSize: 13.5 }}>
                  <span style={{ color: "var(--muted)" }}>{r[0]}</span>
                  <span style={{ color: "var(--text)", fontWeight: 700, fontFamily: "'MF Digits', ui-monospace, monospace" }}>{r[1]}</span>
                </div>
              ))}
            </div>
          )}
          
        </div>

        {!locked && result && (
          <div style={{ marginTop: 24, border: "1px solid rgba(var(--accent-rgb),0.35)", borderRadius: 18, background: "rgba(var(--accent-rgb),0.12)", padding: "20px 22px" }}>
            <div style={{ width: 48, height: 48, borderRadius: 999, border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--accent)" }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18" /></svg></div><div style={{ fontSize: 20, fontWeight: 900 }}>Congratulations, your vanity wallet is ready</div>
            <p style={{ margin: "8px 0 14px", lineHeight: 1.6 }}>Back up the private key first, then upgrade this wallet to the MerkleFi implementation for EIP-7702 delegation and USDC gas.</p>
            <button style={{ ...btnPrimary, opacity: upgrading ? 0.6 : 1 }} disabled={upgrading} onClick={upgradeToMerkle}>{upgrading ? "Upgrading..." : "Upgrade to MerkleFi Wallet"}</button>
          </div>
        )}
        {!locked && result && (
          <div style={{ ...card, marginTop: 20 }}>
            <label style={label}>Your vanity address</label>
            <div style={{ fontFamily: "'MF Digits', ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 15, fontWeight: 800, wordBreak: "break-all", border: "1px solid rgba(var(--accent-rgb),0.35)", borderRadius: 14, background: "rgba(var(--accent-rgb),0.12)", padding: "15px 18px" }}>{result.address}</div>

            <label style={{ ...label, marginTop: 20 }}>Private key</label>
            <div style={{ fontFamily: "'MF Digits', ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13.5, fontWeight: 700, wordBreak: "break-all", border: "1px solid rgba(245,158,11,0.35)", borderRadius: 14, background: "rgba(245,158,11,0.12)", padding: "15px 18px" }}>
              {showKey ? result.privateKey : "Hidden. Reveal only when nobody can see your screen."}
            </div>
            <p style={hint}>Anyone with this key controls the wallet. MerkleFi never sees it and cannot recover it.</p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 28 }}>
              <button style={btnGhost} onClick={() => copy(result.address, "Address")}>Copy Address</button>
              <button style={btnGhost} onClick={() => setShowKey(!showKey)}>{showKey ? "Hide Private Key" : "Reveal Private Key"}</button>
              <button style={btnGhost} onClick={() => copy(result.privateKey, "Private key")}>Copy Private Key</button>
              <button style={btnGhost} onClick={downloadBackup}>Download Backup</button>
            </div>
            <button style={{ ...btnPrimary, marginTop: 12 }} onClick={saveAsLocalWallet}>
              {existing && existing.toLowerCase() === result.address.toLowerCase() ? "Saved as Merkle Local Wallet" : "Save as Merkle Local Wallet"}
            </button>
            {existing && existing.toLowerCase() !== result.address.toLowerCase() && (
              <p style={{ ...hint, textAlign: "center" }}>Current local wallet: {existing}. Saving replaces it.</p>
            )}
          </div>
        )}

        

        
        <p style={{ ...hint, marginTop: 14 }}>Vanity is optional. The search runs in your browser, closing or refreshing this tab loses progress. Upgrading an existing wallet keeps your address and balance.</p>
          </>)}
        </div>
        </div>
        </>) : (
          <div style={{ ...card, marginTop: 28, textAlign: "center", padding: 40 }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text)" }}>Connect your wallet to continue</div>
            <p style={{ fontSize: 16, lineHeight: 1.65, color: "var(--muted)", marginTop: 12 }}>The generator and your local wallets open after you connect.</p><button style={{ ...btnPrimary, width: "auto", minWidth: 260, marginTop: 20 }} onClick={connectWallet}>Connect Wallet</button>
          </div>
        )}
        <p style={{ ...hint, marginTop: 20, textAlign: "center" }}>
          A vanity address is cosmetic. It does not make the wallet safer, and longer patterns only cost more of your own CPU time.
        </p>
      </div>
    </main>
  );
}





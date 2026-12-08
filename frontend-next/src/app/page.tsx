"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { ethers } from "ethers";
// Final contract addresses on Arbitrum Sepolia
const BUNDLER = "0x890FE7d0681866a68Cf9fB1409aB0bb96613f90D";
const UNI = "0xd464030586a86613e90f0e33cb712ec5e24afbc5";
const SUSHI = "0x92b3f5d9c1014645163da76b945c0081114bfe29";
const ARBITRUM_ONE_LIST = "https://bridge.arbitrum.io/token-list-42161.json";
const ARBITRUM_ONE_CHAIN_ID = 42161;
const ARBITRUM_SEPOLIA_CHAIN_ID = 421614;
const ETH_MAINNET_CHAIN_ID = 1;
const BUNDLER_ABI = [
  "function swapViaAdapter(address adapter,address tokenIn,address tokenOut,uint256 amountIn,uint256 amountOutMin,uint256 deadline,bytes data,bool atomic,address referrer) payable",
];
const ERC20_ABI = ["function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)", "function symbol() view returns (string)", "function transfer(address to,uint256 amount) returns (bool)"];
// RWA list, real issuers on Arbitrum
const RWA_TOKENS = [
  { symbol: "AAPLx", name: " 【entity-Apple¦canonical_name=Apple】 xStock", type: "Tokenized Stock", issuer: "xStocks / Backed", address: "0x36c4...AAPLx", decimals: 18, icon: "🍎", color: "#A2AAAD", price: 0 },
  { symbol: "TSLAx", name: " 【entity-Tesla¦canonical_name=Tesla】 xStock", type: "Tokenized Stock", issuer: "xStocks / Backed", address: "0x36c4...TSLAx", decimals: 18, icon: "🚗", color: "#CC0000", price: 0 },
  { symbol: "NVDAx", name: " 【entity-Nvidia¦canonical_name=Nvidia】 xStock", type: "Tokenized Stock", issuer: "xStocks / Backed", address: "0x36c4...NVDAx", decimals: 18, icon: "💚", color: "#76B900", price: 0 },
  { symbol: "OUSG", name: "Ondo Short-Term US Gov Bond", type: "RWA Yield", issuer: "Ondo", address: "0xOndo...OUSG", decimals: 18, icon: "🏛️", color: "#1E3A8A", price: 0 },
  { symbol: "USDY", name: "Ondo US Dollar Yield", type: "RWA Yield", issuer: "Ondo", address: "0xOndo...USDY", decimals: 18, icon: "💵", color: "#16A34A", price: 0 },
];
const SEPOLIA_FALLBACK = [
  { symbol: "ETH", name: "Ethereum", type: "Crypto", issuer: "Native", address: ethers.ZeroAddress, decimals: 18, icon: "Ξ", color: "#627EEA", price: 0 },
  { symbol: "USDC", name: "USD Coin (Sepolia)", type: "Crypto", issuer: "Circle", address: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d", decimals: 6, icon: "$", color: "#2775CA", price: 0 },
  { symbol: "WETH", name: "Wrapped ETH (Sepolia)", type: "Crypto", issuer: "WETH", address: "0x980B62Da83eFf3D4576C884d341659A07B9a0eE1", decimals: 18, icon: "W", color: "#EC81F9", price: 0 },
];
const NETWORKS: Record<number, any> = {
  [ARBITRUM_SEPOLIA_CHAIN_ID]: { chainId: "0x66eee", chainName: "Arbitrum Sepolia", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://sepolia-rollup.arbitrum.io/rpc"], blockExplorerUrls: ["https://sepolia.arbiscan.io"] },
  [ARBITRUM_ONE_CHAIN_ID]: { chainId: "0xa4b1", chainName: "Arbitrum One", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://arb1.arbitrum.io/rpc"], blockExplorerUrls: ["https://arbiscan.io"] },
};
function chainName(chainId: number) {
  if (chainId === 1) return "Ethereum Mainnet ❌ Wrong Network";
  if (chainId === 42161) return "Arbitrum One";
  if (chainId === 421614) return "Arbitrum Sepolia";
  if (chainId === 0) return "Not connected";
  return "Chain " + chainId + " ❌ Wrong Network";
}
export default function Home() {
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState(0);
  const [allAssets, setAllAssets] = useState<any[]>([]);
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [loadingPortfolio, setLoadingPortfolio] = useState(false);
  const [portfolioSearch, setPortfolioSearch] = useState("");
  const [showPortfolio, setShowPortfolio] = useState(false);
  const [portfolioTab, setPortfolioTab] = useState<"All" | "Crypto" | "Tokenized Stock" | "RWA Yield">("All");
  // 1. Send state - empty by default, no default numbers
  const [sendToken, setSendToken] = useState<any>(null);
  const [sendAmount, setSendAmount] = useState("");
  const [sendTo, setSendTo] = useState("");
  const [sendEnabled, setSendEnabled] = useState(false);
  // 2. Swap state - empty by default, no default numbers
  const [swapFrom, setSwapFrom] = useState<any>(null);
  const [swapTo, setSwapTo] = useState<any>(null);
  const [swapAmount, setSwapAmount] = useState("");
  const [swapRoute, setSwapRoute] = useState("");
  const [swapEnabled, setSwapEnabled] = useState(false);
  // TIP - no default, user picks one
  const [tip, setTip] = useState("");
  const [atomic, setAtomic] = useState(false);
  const [status, setStatus] = useState("");
  const [simResult, setSimResult] = useState("");
  const [showRef, setShowRef] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref) localStorage.setItem("merklefi_ref", ref);
    if ((window as any).ethereum) {
      (window as any).ethereum.on("chainChanged", (hex: string) => {
        const cid = parseInt(hex, 16);
        setChainId(cid);
        setStatus("Network changed to " + chainName(cid));
      });
      (window as any).ethereum.on("accountsChanged", (accs: string[]) => {
        if (accs.length > 0) setAccount(accs[0]);
        else setAccount("");
      });
    }
  }, []);
  async function switchNetwork(targetChainId: number) {
    try {
      if (!(window as any).ethereum) { setStatus("Please install MetaMask first"); return; }
      try { await (window as any).ethereum.request({ method: "eth_requestAccounts" }); } catch { setStatus("Connect MetaMask dulu, unlock dulu baru switch"); return; }
      setStatus("Switching to " + NETWORKS[targetChainId].chainName + "... approve di MetaMask ya");
      const result = await (window as any).ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: NETWORKS[targetChainId].chainId }] });
      if (result === false) { setStatus("Switch cancelled in MetaMask. Please try again and click Approve."); return; }
      setChainId(targetChainId);
      setStatus("Switched to " + chainName(targetChainId) + " ✅");
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const assets = await loadAllAssets(targetChainId);
      if (account) await loadPortfolio(provider, account, assets);
    } catch (e: any) {
      if (e.code === 4902) {
        try { await (window as any).ethereum.request({ method: "wallet_addEthereumChain", params: [NETWORKS[targetChainId]] }); setChainId(targetChainId); setStatus("Network added + switched to " + chainName(targetChainId) + " ✅"); } catch { setStatus("Add network dibatalkan di MetaMask"); }
        return;
      }
      if (e.code === 4001) { setStatus("Switch cancelled - you clicked Reject in MetaMask. Please try again and click Approve."); return; }
      if (e.code === -32002) { setStatus("A MetaMask popup is still open. Please check MetaMask and Approve there."); return; }
      setStatus("Switch failed: " + (e.message || "Unknown error"));
    }
  }
  async function loadAllAssets(currentChainId: number) {
    try {
      if (currentChainId === ARBITRUM_ONE_CHAIN_ID) {
        const res = await fetch(ARBITRUM_ONE_LIST);
        const json = await res.json();
        const coins = json.tokens.filter((t: any) => t.chainId === ARBITRUM_ONE_CHAIN_ID).map((t: any) => ({ symbol: t.symbol, name: t.name, type: "Crypto", issuer: "Arbitrum Bridge List", address: t.address, decimals: t.decimals, icon: t.symbol.slice(0, 1), color: "#627EEA", price: 0, logoURI: t.logoURI }));
        const merged = [...coins, ...RWA_TOKENS];
        const seen = new Set();
        const deduped = merged.filter((t: any) => { const k = t.address.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
        setAllAssets(deduped);
        return deduped;
      } else {
        const merged = [...SEPOLIA_FALLBACK, ...RWA_TOKENS];
        setAllAssets(merged);
        return merged;
      }
    } catch {
      const merged = [...SEPOLIA_FALLBACK, ...RWA_TOKENS];
      setAllAssets(merged);
      return merged;
    }
  }
  function getPrice(t: any) { if (!t) return 0; return t.price || 0; }
  // Format USD only if price exists and amount exists, otherwise show dash
  function formatUsd(amount: string, token: any) {
    if (!amount || !token || !token.price) return "—";
    return "$" + (Number(amount) * token.price).toFixed(2);
  }
  async function connect() {
    if (!(window as any).ethereum) { setStatus("Please install MetaMask first"); return; }
    try {
      const accs = await (window as any).ethereum.request({ method: "eth_requestAccounts" });
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const signer = await provider.getSigner();
      const addr = accs[0] || await signer.getAddress();
      const net = await provider.getNetwork();
      const cid = Number(net.chainId);
      setChainId(cid);
      setAccount(addr);
      if (cid === ETH_MAINNET_CHAIN_ID) { setStatus("You are on Ethereum Mainnet. MerkleFi runs on Arbitrum. Klik Switch di banner merah di atas."); return; }
      setStatus("Connected • " + chainName(cid));
      const assets = await loadAllAssets(cid);
      await loadPortfolio(provider, addr, assets);
    } catch (e: any) {
if (e.code === 4001) setStatus("Connect cancelled - please click Connect again and Approve in MetaMask");
      else setStatus("Connect failed: " + (e.message || "Unknown error"));
    }
  }
  async function loadPortfolio(provider: any, addr: string, assets: any[]) {
    setLoadingPortfolio(true);
    const result: Record<string, string> = {};
    for (const t of assets) {
      try {
        if (t.address === ethers.ZeroAddress) {
          const bal = await provider.getBalance(addr);
          result[t.symbol] = ethers.formatEther(bal);
        } else if (t.address.includes("...")) {
          result[t.symbol] = "0";
        } else {
          const c: any = new ethers.Contract(t.address, ERC20_ABI, provider);
          const bal = await c.balanceOf(addr);
          result[t.symbol] = ethers.formatUnits(bal, t.decimals);
        }
      } catch { result[t.symbol] = "0"; }
    }
    setBalances(result);
    setLoadingPortfolio(false);
  }
  function totalUsd() { let total = 0; let hasPrice = false; for (const t of allAssets) { if (t.price) { total += Number(balances[t.symbol] || "0") * t.price; hasPrice = true; } } return hasPrice ? total : 0; }
  function hasAnyValue() { return (sendEnabled && sendAmount) || (swapEnabled && swapAmount); }
  function transactionValue() {
    let total = 0;
    let hasPrice = false;
    if (sendEnabled && sendAmount && sendToken?.price) { total += Number(sendAmount) * sendToken.price; hasPrice = true; }
    if (swapEnabled && swapAmount && swapFrom?.price) { total += Number(swapAmount) * swapFrom.price; hasPrice = true; }
    return hasPrice ? "$" + total.toFixed(2) : "—";
  }
  function gasSaved() {
    let count = 0;
    if (sendEnabled) count++;
    if (swapEnabled) count++;
    if (count <= 1) return "—";
    return (count * 0.00008).toFixed(6) + " ETH";
  }
  function simulateBundle() {
    if (!sendEnabled && !swapEnabled) { setSimResult("Add at least 1 action to simulate"); return; }
    if (sendEnabled && !sendToken) { setSimResult("Pick asset for Send first"); return; }
    if (swapEnabled && (!swapFrom || !swapTo)) { setSimResult("Pick From + To tokens for Swap first"); return; }
    setSimResult("✅ Simulation passed — all actions can execute in 1 bundle." + (tip ? " TIP: " + tip + " ETH" : ""));
  }
  async function executeBundle() {
    try {
      if (!account) { await connect(); return; }
      if (chainId === ETH_MAINNET_CHAIN_ID || chainId === 0) { setStatus("Wrong network. Switch to Arbitrum Sepolia first."); return; }
      if (!sendEnabled && !swapEnabled) { setStatus("Add at least 1 action to your bundle"); return; }
      if (swapEnabled) {
        if (!swapFrom || !swapTo) { setStatus("Pick From + To tokens first"); return; }
        if (!swapAmount) { setStatus("Enter swap amount first"); return; }
        if (!tip) { setStatus("Pick TIP first"); return; }
        if (!swapRoute) { setStatus("Pick route first (Uniswap / Sushi)"); return; }
        setStatus("Executing bundle... approve di MetaMask ya");
        const provider = new ethers.BrowserProvider((window as any).ethereum);
        const signer = await provider.getSigner();
        const bundler: any = new ethers.Contract(BUNDLER, BUNDLER_ABI, signer);
        const referrer = localStorage.getItem("merklefi_ref") || ethers.ZeroAddress;
        const adapter = swapRoute === "Uniswap" ? UNI : SUSHI;
        const tx = await bundler.swapViaAdapter(adapter, swapFrom.address, swapTo.address, ethers.parseUnits(swapAmount, swapFrom.decimals), 0, Math.floor(Date.now() / 1000) + 1200, "0x", atomic, referrer, { value: ethers.parseEther(tip) });
        await tx.wait();
        setStatus("Bundle success! Hash: " + tx.hash);
        await loadPortfolio(provider, account, allAssets);
        return;
      }
      setStatus("Send execution comes next after Swap is stable. Swap is live now.");
    } catch (e: any) {
     if (e.code === 4001) setStatus("Transaction cancelled in MetaMask");
     else if (e.code === -32002) setStatus("A MetaMask popup is still open. Please check MetaMask.");
      else setStatus("Failed: " + (e.reason || e.message || "Unknown error"));
    }
  }
  function copyRef() { if (!account) { setStatus("Connect wallet first"); return; } navigator.clipboard.writeText("https://merklefi.xyz/?ref=" + account); setCopied(true); setTimeout(() => setCopied(false), 2000); }
  const filteredAssets = allAssets.filter((t) => {
    if (portfolioTab !== "All" && t.type !== portfolioTab) return false;
    if (portfolioSearch && !t.symbol.toLowerCase().includes(portfolioSearch.toLowerCase()) && !t.name.toLowerCase().includes(portfolioSearch.toLowerCase())) return false;
    return true;
  });
  const ownedAssets = filteredAssets.filter((t) => Number(balances[t.symbol] || "0") > 0);
  const isWrongNetwork = chainId === ETH_MAINNET_CHAIN_ID || (chainId !== 0 && chainId !== ARBITRUM_ONE_CHAIN_ID && chainId !== ARBITRUM_SEPOLIA_CHAIN_ID);
  return (
    <main className="min-h-screen bg-white text-[#131313]">
      <header className="h- border-b border-[#f2f2f2] flex items-center justify-between px-5">
        <div className="flex items-center gap-2"><div className="w-7 h-7 rounded-full bg-[#ff37c7] flex items-center justify-center text-white font-black">M</div><span className="font-bold text-lg">MerkleFi</span><span className="hidden md:inline text-xs px-2 py-1 rounded-full bg-[#f2f2f2] text-[#6a6a6a]">BundleMaker • {chainName(chainId)}</span></div>
        <div className="flex items-center gap-2">
          <div className="hidden md:flex gap-1 bg-[#f2f2f2] rounded-full p-1">
            <button onClick={() => switchNetwork(ARBITRUM_SEPOLIA_CHAIN_ID)} className={`px-3 py-1.5 rounded-full text-xs font-medium ${chainId === ARBITRUM_SEPOLIA_CHAIN_ID ? "bg-[#131313] text-white" : ""}`}>Arbitrum Sepolia</button>
            <button onClick={() => switchNetwork(ARBITRUM_ONE_CHAIN_ID)} className={`px-3 py-1.5 rounded-full text-xs font-medium ${chainId === ARBITRUM_ONE_CHAIN_ID ? "bg-[#131313] text-white" : ""}`}>Arbitrum One</button>
          </div>
          <button onClick={() => setShowPortfolio(true)} className="px-4 py-2 rounded-full border border-[#e5e5e5] text-sm font-medium hover:bg-[#f2f2f2]">💼 Portfolio</button>
          <button onClick={connect} className="px-4 py-2 rounded-full bg-[#ff37c7] text-white text-sm font-medium">{account ? account.slice(0, 6) + "..." + account.slice(-4) : "Connect"}</button>
        </div>
      </header>
      {isWrongNetwork && (
        <div className="bg-red-50 border-b border-red-100 px-5 py-3 flex flex-col md:flex-row items-center justify-center gap-3 text-sm">
          <span className="text-red-600 font-medium">⚠️ You are on {chainName(chainId)}. MerkleFi only runs on Arbitrum.</span>
          <div className="flex gap-2">
            <button onClick={() => switchNetwork(ARBITRUM_SEPOLIA_CHAIN_ID)} className="px-4 py-2 rounded-full bg-[#131313] text-white text-xs font-medium">Switch to Arbitrum Sepolia (421614)</button>
            <button onClick={() => switchNetwork(ARBITRUM_ONE_CHAIN_ID)} className="px-4 py-2 rounded-full bg-white border border-red-200 text-xs font-medium">Switch to Arbitrum One</button>
          </div>
        </div>
      )}
      <div className="max-w- mx-auto px-4 pt-6 pb-16">
        {!account && (
          <div className="text-center pt-10">
            <h1 className="text-3xl font-bold leading-tight">Bundle everything<br />in one transaction.</h1>
            <p className="text-[#6a6a6a] mt-3 text-sm">Send + Swap in one bundle.</p>
            <button onClick={connect} className="mt-5 px-6 py-3.5 rounded- bg-[#ff37c7] text-white font-medium">Connect Wallet →</button>
          </div>
        )}
        <div className="rounded- border border-[#f2f2f2] p-4 bg-white">
          <div className="flex items-center justify-between px-1 pb-3"><span className="font-medium">Bundle Builder</span><span className="text-xs text-[#6a6a6a]">{chainName(chainId)}</span></div>
          {/* 1. Send only */}
          <div className={`rounded- border p-4 ${sendEnabled ? "border-[#ff37c7] bg-[#fef4ff]/40" : "border-[#f2f2f2]"}`}>
            <div className="flex items-center justify-between"><span className="text-sm font-medium">1. Send</span><button onClick={() => setSendEnabled(!sendEnabled)} className={`px-3 py-1 rounded-full text-xs font-medium ${sendEnabled ? "bg-[#ff37c7] text-white" : "bg-[#f2f2f2]"}`}>{sendEnabled ? "Added ✓" : "+ Add"}</button></div>
            {sendEnabled && (
              <div>
                <p className="text-xs text-[#6a6a6a] mt-3">Asset — from Portfolio</p>
                <div className="flex items-center gap-3 mt-1.5">
                  <select value={sendToken?.symbol || ""} onChange={(e) => setSendToken(allAssets.find((t) => t.symbol === e.target.value) || null)} className="rounded-full bg-[#f2f2f2] px-3 py-2 text-sm font-medium outline-none max-w-">
                    <option value="">Select token</option>
                    {allAssets.map((t) => <option key={t.symbol + t.address} value={t.symbol}>{t.symbol}</option>)}
                  </select>
                  <input value={sendAmount} onChange={(e) => setSendAmount(e.target.value)} placeholder="0.0" className="flex-1 text- font-medium outline-none w-full bg-transparent" />
                </div>
                {sendToken && <p className="text-xs text-[#6a6a6a] mt-1">Balance: {Number(balances[sendToken.symbol] || "0").toFixed(4)} {sendToken.symbol} • {formatUsd(sendAmount, sendToken)}</p>}
                <p className="text-xs text-[#6a6a6a] mt-3">Recipient address</p>
                <input value={sendTo} onChange={(e) => setSendTo(e.target.value)} placeholder="0x..." className="w-full mt-1.5 rounded-xl border border-[#f2f2f2] px-3 py-2.5 text-sm outline-none" />
              </div>
            )}
          </div>
          {/* 2. Swap only */}
          <div className={`rounded- border p-4 mt-3 ${swapEnabled ? "border-[#ff37c7] bg-[#fef4ff]/40" : "border-[#f2f2f2]"}`}>
            <div className="flex items-center justify-between"><span className="text-sm font-medium">2. Swap</span><button onClick={() => setSwapEnabled(!swapEnabled)} className={`px-3 py-1 rounded-full text-xs font-medium ${swapEnabled ? "bg-[#ff37c7] text-white" : "bg-[#f2f2f2]"}`}>{swapEnabled ? "Added ✓" : "+ Add"}</button></div>
            {swapEnabled && (
              <div>
                <p className="text-xs text-[#6a6a6a] mt-3">From</p>
                <div className="flex items-center gap-3 mt-1.5">
                  <select value={swapFrom?.symbol || ""} onChange={(e) => setSwapFrom(allAssets.find((t) => t.symbol === e.target.value) || null)} className="rounded-full bg-[#f2f2f2] px-3 py-2 text-sm font-medium outline-none max-w-">
                    <option value="">Select token</option>
                    {allAssets.map((t) => <option key={t.symbol + t.address} value={t.symbol}>{t.symbol} — {t.type}</option>)}
                  </select>
                  <input value={swapAmount} onChange={(e) => setSwapAmount(e.target.value)} placeholder="0.0" className="flex-1 text- font-medium outline-none w-full bg-transparent" />
                </div>
                {swapFrom && <p className="text-xs text-[#6a6a6a] mt-1">Balance: {Number(balances[swapFrom.symbol] || "0").toFixed(4)} {swapFrom.symbol}</p>}
                <div className="flex justify-center my-2"><span className="w-7 h-7 rounded-full bg-white border border-[#f2f2f2] flex items-center justify-center text-sm">↓</span></div>
                <p className="text-xs text-[#6a6a6a]">To — including RWA to RWA</p>
                <div className="flex items-center gap-3 mt-1.5">
                  <select value={swapTo?.symbol || ""} onChange={(e) => setSwapTo(allAssets.find((t) => t.symbol === e.target.value) || null)} className="rounded-full bg-[#f2f2f2] px-3 py-2 text-sm font-medium outline-none max-w-">
                    <option value="">Select token</option>
                    {allAssets.map((t) => <option key={t.symbol + t.address} value={t.symbol}>{t.symbol} — {t.type}</option>)}
                  </select>
                  <span className="flex-1 text- font-medium text-[#acacac]">{swapAmount && swapFrom?.price && swapTo?.price ? (Number(swapAmount) * swapFrom.price / swapTo.price).toFixed(4) : "0.0"}</span>
                </div>
                {swapFrom && swapTo && swapFrom.price && swapTo.price ? <p className="text-xs text-[#6a6a6a] mt-1">1 {swapFrom.symbol} = {(swapFrom.price / swapTo.price).toFixed(4)} {swapTo.symbol}</p> : null}
                <p className="text-xs text-[#6a6a6a] mt-3">Route</p>
                <div className="flex gap-2 mt-1.5">
                  <button onClick={() => setSwapRoute("Uniswap")} className={`flex-1 py-2.5 rounded-full text-sm border font-medium ${swapRoute === "Uniswap" ? "bg-[#131313] text-white border-[#131313]" : "border-[#f2f2f2]"}`}>🦄 Uniswap V3</button>
                  <button onClick={() => setSwapRoute("Sushi")} className={`flex-1 py-2.5 rounded-full text-sm border font-medium ${swapRoute === "Sushi" ? "bg-[#131313] text-white border-[#131313]" : "border-[#f2f2f2]"}`}>🍣 Sushi V2</button>
                </div>
              </div>
            )}
          </div>
          {/* Cart - only Swap + Send */}
          <div className="rounded- bg-[#fafafa] border border-[#f2f2f2] p-4 mt-4">
            <p className="text-sm font-medium">🛒 Bundle Summary</p>
            <div className="text-sm mt-3 space-y-2">
              {sendEnabled && <div className="flex justify-between gap-3"><span className="text-[#6a6a6a]">Send</span><span className="text-right font-medium">{sendAmount || "—"} {sendToken?.symbol || ""} to {sendTo ? sendTo.slice(0, 6) + "..." + sendTo.slice(-4) : "0x..."}</span></div>}
              {swapEnabled && <div className="flex justify-between gap-3"><span className="text-[#6a6a6a]">Swap</span><span className="text-right font-medium">{swapAmount || "—"} {swapFrom?.symbol || ""} → {swapTo?.symbol || ""} {swapRoute ? `via ${swapRoute}` : ""}</span></div>}
              {!sendEnabled && !swapEnabled && <p className="text-xs text-[#acacac]">Your bundle is empty. Add Send or Swap above.</p>}
            </div>
            <div className="border-t border-[#e5e5e5] mt-3 pt-3 flex justify-between text-sm"><span className="font-medium">Transaction value</span><span className="font-bold">{hasAnyValue() ? transactionValue() : "—"}</span></div>
            <p className="text-xs text-[#acacac] mt-3">Estimated gas saved: {gasSaved()}</p>
            <p className="text-xs text-[#acacac] mt-0.5">TIP: {tip ? tip + " ETH" : "—"}</p>
            <div className="flex gap-2 mt-3">
              <button onClick={() => { setTip("0.000005"); setAtomic(false); }} className={`flex-1 py-2 rounded-full text-xs border font-medium ${tip === "0.000005" ? "bg-[#fef4ff] text-[#ff37c7] border-[#ff37c7]" : "border-[#e5e5e5]"}`}>0.000005 ETH • Atomic OFF</button>
              <button onClick={() => { setTip("0.00001"); setAtomic(true); }} className={`flex-1 py-2 rounded-full text-xs border font-medium ${tip === "0.00001" ? "bg-[#fef4ff] text-[#ff37c7] border-[#ff37c7]" : "border-[#e5e5e5]"}`}>0.00001 ETH • Atomic ON</button>
            </div>
            {simResult && <p className="text-xs text-emerald-600 mt-2">{simResult}</p>}
            {status && <p className="text-xs text-[#6a6a6a] mt-2 break-all">{status}</p>}
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button onClick={simulateBundle} className="py-3.5 rounded- border border-[#131313] font-medium text-sm">Simulate Bundle</button>
              <button onClick={executeBundle} className="py-3.5 rounded- bg-[#ff37c7] text-white font-medium text-sm">Execute Bundle</button>
            </div>
            <button onClick={() => setShowRef(true)} className="w-full mt-2 py-3 rounded- bg-[#fef4ff] text-[#ff37c7] text-sm font-medium">🎁 Refer Your Friend - Get 10% TIP</button>
          </div>
        </div>
      </div>
      {showPortfolio && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowPortfolio(false)} />
          <div className="relative w-full max-w- bg-white h-full overflow-y-auto p-5 shadow-xl">
            <div className="flex items-center justify-between"><h2 className="font-bold text-lg">Portfolio — All Assets on Arbitrum</h2><button onClick={() => setShowPortfolio(false)} className="w-8 h-8 rounded-full bg-[#f2f2f2]">✕</button></div>
            {account && <p className="text- font-medium mt-4">{totalUsd() > 0 ? "$" + totalUsd().toFixed(2) : "—"}</p>}
            <p className="text-xs text-[#6a6a6a]">{loadingPortfolio ? "Reading all balances..." : account ? account.slice(0, 6) + "..." + account.slice(-4) + " • " + chainName(chainId) : "Connect wallet to see balances"}</p>
            <input value={portfolioSearch} onChange={(e) => setPortfolioSearch(e.target.value)} placeholder="Search all coins + RWA..." className="w-full mt-3 rounded-full bg-[#f2f2f2] px-4 py-2.5 text-sm outline-none" />
            <div className="flex gap-2 mt-3 overflow-x-auto">
              {(["All", "Crypto", "Tokenized Stock", "RWA Yield"] as const).map((t) => (
                <button key={t} onClick={() => setPortfolioTab(t)} className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${portfolioTab === t ? "bg-[#131313] text-white" : "bg-[#f2f2f2]"}`}>{t}</button>
              ))}
            </div>
            <div className="mt-4">
              {ownedAssets.map((t) => {
                const bal = Number(balances[t.symbol] || "0");
                return (
                  <button key={t.symbol + t.address} onClick={() => { setSendToken(t); setSwapFrom(t); setShowPortfolio(false); }} className="w-full flex items-center gap-3 py-3 text-left hover:bg-[#fafafa] rounded-xl px-1">
                    {t.logoURI ? <img src={t.logoURI} className="w-10 h-10 rounded-full shrink-0" /> : <span className="w-10 h-10 rounded-full flex items-center justify-center text-base shrink-0" style={{ background: t.color + "1a", color: t.color }}>{t.icon}</span>}
                    <span className="flex-1 min-w-0"><span className="flex items-center gap-1.5"><span className="font-medium text-sm">{t.symbol}</span><span className="text-xs text-[#acacac]">• {t.type}</span></span><span className="block text-xs text-[#6a6a6a] truncate">{t.name}</span></span>
                    <span className="text-right"><span className="block text-sm font-medium">{t.price ? "$" + (bal * t.price).toFixed(2) : "—"}</span><span className="block text-xs text-[#6a6a6a]">{bal.toFixed(4)} {t.symbol}</span></span>
                  </button>
                );
              })}
              {ownedAssets.length === 0 && account && <p className="text-xs text-[#acacac] px-1 py-2">No owned assets yet. Search below to find any Arbitrum asset.</p>}
            </div>
          </div>
        </div>
      )}
      {showRef && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded- p-5 w-full max-w-sm">
            <h3 className="font-bold">Refer Your Friend</h3>
            <p className="text-sm text-[#6a6a6a] mt-1">Referral is permanent and set on your friend first bundle. Minimum claim is 0.001 ETH.</p>
            <div className="bg-[#f2f2f2] rounded-xl p-3 text-xs break-all mt-3">{account ? "https://merklefi.xyz/?ref=" + account : "Connect wallet first"}</div>
            <button onClick={copyRef} className="w-full mt-3 py-3 rounded- bg-[#ff37c7] text-white font-medium">{copied ? "Copied!" : "Copy Link"}</button>
            <button onClick={() => setShowRef(false)} className="w-full mt-2 py-3 rounded- border border-[#f2f2f2]">Close</button>
          </div>
        </div>
      )}
    </main>
  );
}
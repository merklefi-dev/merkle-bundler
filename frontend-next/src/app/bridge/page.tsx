"use client";

import { useEffect, useState } from "react";
import { ethers } from "ethers";
import { FONT, PAGE, CONTAINER, HERO_TITLE, HERO_DESC, CARD, INPUT, LABEL, HINT, BTN_PRIMARY_BLOCK, BTN_OUTLINE } from "../../lib/ui";

const APP_FEE = "0.0005";
const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";

const CHAINS = {
  arbitrum: {
    id: 42161, name: "Arbitrum One", weth: "0x0000000000000000000000000000000000000000",
    rpc: "https://arb1.arbitrum.io/rpc", explorer: "https://arbiscan.io",
  },
  robinhood: {
    id: 4663, name: "Robinhood Chain", weth: "0x0000000000000000000000000000000000000000",
    rpc: "https://rpc.mainnet.chain.robinhood.com", explorer: "https://robinhoodchain.blockscout.com",
  },
} as const;

type Dir = "arbToRh" | "rhToArb";

function fmt(v: string | undefined): string {
  if (!v) return "-";
  return Number(ethers.formatEther(BigInt(v))).toFixed(6);
}

export default function BridgePage() {
  const [dir, setDir] = useState<Dir>("arbToRh");
  const [amount, setAmount] = useState("");
  const [account, setAccount] = useState("");
  const [quote, setQuote] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [txHash, setTxHash] = useState("");

  const from = dir === "arbToRh" ? CHAINS.arbitrum : CHAINS.robinhood;
  const to = dir === "arbToRh" ? CHAINS.robinhood : CHAINS.arbitrum;

  function ethProvider(): any {
    return (window as any).__merkleProvider || (window as any).ethereum;
  }

  async function connect() {
    const eth = ethProvider();
    if (!eth) { setStatus("No wallet found"); return; }
    const accounts = await eth.request({ method: "eth_requestAccounts" });
    setAccount(accounts[0]);
  }

  useEffect(() => {
    setQuote(null);
    if (!account || !amount || Number(amount) <= 0) return;
    const t = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          tradeType: "exactInput",
          amount: ethers.parseEther(amount).toString(),
          inputToken: from.weth,
          outputToken: to.weth,
          originChainId: String(from.id),
          destinationChainId: String(to.id),
          depositor: account,
          recipient: account,
          appFee: APP_FEE,
          appFeeRecipient: TREASURY,
        });
        const res = await fetch("https://app.across.to/api/swap/approval?" + params);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Quote failed");
        setQuote(data);
        setStatus("");
      } catch (e: any) {
        setStatus(e.message || "Quote failed");
      }
    }, 600);
    return () => clearTimeout(t);
  }, [amount, account, dir]);

  async function ensureChain() {
    const eth = ethProvider();
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x" + from.id.toString(16) }] });
    } catch (e: any) {
      if (e.code === 4902) {
        await eth.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: "0x" + from.id.toString(16),
            chainName: from.name,
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: [from.rpc],
            blockExplorerUrls: [from.explorer],
          }],
        });
      } else throw e;
    }
  }

  async function execute() {
    if (!quote) return;
    setBusy(true);
    try {
      await ensureChain();
      const provider = new ethers.BrowserProvider(ethProvider());
      const signer = await provider.getSigner();
      for (const approval of quote.approvalTxns || []) {
        setStatus("Approving WETH...");
        const tx = await signer.sendTransaction({ to: approval.to, data: approval.data });
        await tx.wait();
      }
      setStatus("Sending bridge deposit...");
      const tx = await signer.sendTransaction({ to: quote.swapTx.to, data: quote.swapTx.data, value: BigInt(quote.inputAmount) });
      setTxHash(tx.hash);
      await tx.wait();
      setStatus("Deposit confirmed, waiting for fill...");
      for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const res = await fetch("https://app.across.to/api/deposit/status?originChainId=" + from.id + "&depositTxHash=" + tx.hash);
        const data = await res.json();
        if (data.status === "filled") { setStatus("Filled on " + to.name); break; }
        if (i === 29) setStatus("Still filling, check again in a minute");
      }
    } catch (e: any) {
      setStatus(e.shortMessage || e.message || "Bridge failed");
    } finally {
      setBusy(false);
    }
  }

  const appFee = quote?.fees?.total?.details?.app?.amount;
  const bridgeFee = quote?.fees?.total?.details?.bridge?.amount;

  return (
    <main style={PAGE}>
      <div style={CONTAINER}>
        <h1 style={HERO_TITLE}>Bridge</h1>
        <p style={HERO_DESC}>Move ETH between Arbitrum One and Robinhood Chain in seconds, powered by Across.</p>
        <div style={{ ...CARD, maxWidth: 520, marginTop: 32 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 17 }}>{from.name}</div>
              <div style={HINT}>to {to.name}</div>
            </div>
            <button style={BTN_OUTLINE} onClick={() => setDir(dir === "arbToRh" ? "rhToArb" : "arbToRh")}>Swap direction</button>
          </div>
          <label style={LABEL}>Amount (ETH)</label>
          <input style={INPUT} value={amount} inputMode="decimal" placeholder="0.0"
            onChange={e => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} />
          {quote && (
            <div style={{ marginTop: 18, fontSize: 14, lineHeight: 1.9 }}>
              <div>You receive <b>{fmt(quote.expectedOutputAmount)} ETH</b></div>
              <div style={{ color: "var(--muted)" }}>Bridge fee {fmt(bridgeFee)} ETH</div>
              <div style={{ color: "var(--muted)" }}>MerkleFi fee {fmt(appFee)} ETH</div>
              <div style={{ color: "var(--muted)" }}>Estimated fill {quote.expectedFillTime}s</div>
            </div>
          )}
          <div style={{ marginTop: 22 }}>
            {!account
              ? <button style={BTN_PRIMARY_BLOCK} onClick={connect}>Connect Wallet</button>
              : <button style={{ ...BTN_PRIMARY_BLOCK, opacity: quote && !busy ? 1 : 0.5 }} disabled={!quote || busy} onClick={execute}>
                  {busy ? "Working..." : "Bridge ETH"}
                </button>}
          </div>
          {status && <div style={HINT}>{status}</div>}
          {txHash && <div style={HINT}><a href={from.explorer + "/tx/" + txHash} target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>View deposit transaction</a></div>}
          <div style={{ ...HINT, fontFamily: FONT }}>Mainnet only. Native ETH in, native ETH out.</div>
        </div>
      </div>
    </main>
  );
}


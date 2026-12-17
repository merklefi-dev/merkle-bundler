"use client";

import { useState } from "react";
import { ethers } from "ethers";
import { executeBundle, BUNDLER_V8, TOKEN_FACTORY, WETH, USDC } from "@merklefi/sdk";

const CHAIN_ID = 421614;

export default function CoinCreatorPage() {
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [supply, setSupply] = useState("1000000");
  const [createPool, setCreatePool] = useState(true);
  const [pairToken, setPairToken] = useState<"WETH" | "USDC">("WETH");
  const [liquidityAmount, setLiquidityAmount] = useState("0.01");
  const [status, setStatus] = useState("");
  const [txHash, setTxHash] = useState("");
  const [createdToken, setCreatedToken] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    try {
      if (!name || !symbol || !supply) {
        setStatus("Fill name, symbol, and supply first.");
        return;
      }
      if (!window.ethereum) {
        setStatus("No wallet found. Install MetaMask first.");
        return;
      }

      setLoading(true);
      setStatus("Connecting wallet...");
      setTxHash("");
      setCreatedToken("");

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const userAddress = await signer.getAddress();

      const network = await provider.getNetwork();
      if (Number(network.chainId) !== CHAIN_ID) {
        setStatus("Wrong network. Switch to Arbitrum Sepolia first.");
        setLoading(false);
        return;
      }

      const supplyWei = ethers.parseUnits(supply, 18);

      // Action 1: CREATE_TOKEN
      const actions: any[] = [
        {
          type: "CREATE_TOKEN",
          name,
          symbol,
          supply: supplyWei.toString(),
        },
      ];

      // Action 2 + 3: CREATE_POOL + ADD_LIQUIDITY (only if checked)
      // NOTE: CREATE_POOL needs the new token address, which only exists AFTER the bundle executes.
      // So for V1, pool creation is done as a second bundle after token is created.
      // We keep the checkbox as intent, and auto-run step 2 after step 1 succeeds.

      setStatus("Step 1/2: Creating token...");
      const result: any = await executeBundle({
        signer,
        bundlerAddress: BUNDLER_V8,
        actions,
        atomic: true,
      });

      const hash = result.txHash || result.hash || "";
      setTxHash(hash);
      setStatus(`Token created. TX: ${hash}. Waiting for token address...`);

      // Get created token address from factory event / receipt
      const receipt = await provider.getTransactionReceipt(hash);
      let tokenAddress = "";
      if (receipt && receipt.logs) {
        // TokenCreated event: first log from factory with token address in topics/data
        // Fallback: read from result if SDK returns it
        tokenAddress = result.tokenAddress || result.createdToken || "";
        if (!tokenAddress && receipt.logs.length > 0) {
          // Try to parse: token address is often in logs[0] topics or data
          // If SDK does not return it, user can paste it manually below
          setStatus(`Token created. TX: ${hash}. Copy token address from Arbiscan, then run Step 2 if pool is enabled.`);
        }
      }

      if (tokenAddress) {
        setCreatedToken(tokenAddress);
      }

      if (!createPool) {
        setStatus(`Done. Token created. TX: ${hash}`);
        setLoading(false);
        return;
      }

      if (!tokenAddress) {
        setStatus(
          `Token created, but token address not detected automatically. TX: ${hash}. Open Arbiscan, copy the new token address, paste it below, then click Create Pool + Add LP.`
        );
        setLoading(false);
        return;
      }

      await handleCreatePool(tokenAddress, signer, provider);
    } catch (e: any) {
      setStatus(`Failed: ${e?.message || e}`);
      setLoading(false);
    }
  }

  async function handleCreatePool(
    tokenAddressArg?: string,
    signerArg?: any,
    providerArg?: any
  ) {
    try {
      const tokenAddress = tokenAddressArg || createdToken;
      if (!tokenAddress) {
        setStatus("Paste the created token address first.");
        return;
      }
      if (!window.ethereum) return;

      setLoading(true);
      const provider = providerArg || new ethers.BrowserProvider(window.ethereum);
      const signer = signerArg || (await provider.getSigner());

      const pairAddress = pairToken === "WETH" ? WETH : USDC;
      const pairDecimals = pairToken === "WETH" ? 18 : 6;
      const liquidityWei = ethers.parseUnits(liquidityAmount, pairDecimals);

      setStatus("Step 2/2: Creating pool + adding liquidity...");

      const actions: any[] = [
        {
          type: "CREATE_POOL",
          tokenA: tokenAddress,
          tokenB: pairAddress,
          fee: 3000,
        },
        {
          type: "ADD_LIQUIDITY",
          tokenA: tokenAddress,
          tokenB: pairAddress,
          fee: 3000,
          amountA: ethers.parseUnits(supply, 18).toString(),
          amountB: liquidityWei.toString(),
        },
      ];

      const result: any = await executeBundle({
        signer,
        bundlerAddress: BUNDLER_V8,
        actions,
        atomic: true,
      });

      const hash = result.txHash || result.hash || "";
      setTxHash(hash);
      setStatus(`Done. Pool + LP created. TX: ${hash}`);
      setLoading(false);
    } catch (e: any) {
      setStatus(`Pool failed: ${e?.message || e}`);
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: 24 }}>
      <h1 style={{ fontSize: 28, fontWeight: 800 }}>Coin Creator</h1>
      <p style={{ color: "#999" }}>
        Create token, then create pool + add LP — in 2 bundles. Fee: 0.001 ETH for create token.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 20 }}>
        <label>
          Token Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Merkle Dog"
            style={{ width: "100%", marginTop: 6 }}
          />
        </label>

        <label>
          Symbol
          <input
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            placeholder="e.g. MDOG"
            style={{ width: "100%", marginTop: 6 }}
          />
        </label>

        <label>
          Total Supply
          <input
            value={supply}
            onChange={(e) => setSupply(e.target.value)}
            placeholder="1000000"
            style={{ width: "100%", marginTop: 6 }}
          />
        </label>

        <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <input
            type="checkbox"
            checked={createPool}
            onChange={(e) => setCreatePool(e.target.checked)}
            style={{ width: 18, height: 18 }}
          />
          Also create pool + add LP after token is created
        </label>

        {createPool && (
          <>
            <label>
              Pair Token
              <select
                value={pairToken}
                onChange={(e) => setPairToken(e.target.value as "WETH" | "USDC")}
                style={{ width: "100%", marginTop: 6 }}
              >
                <option value="WETH">WETH</option>
                <option value="USDC">USDC</option>
              </select>
            </label>

            <label>
              Liquidity Amount ({pairToken})
              <input
                value={liquidityAmount}
                onChange={(e) => setLiquidityAmount(e.target.value)}
                placeholder="0.01"
                style={{ width: "100%", marginTop: 6 }}
              />
            </label>

            <label>
              Created Token Address (auto-filled after Step 1)
              <input
                value={createdToken}
                onChange={(e) => setCreatedToken(e.target.value)}
                placeholder="0x... paste from Arbiscan if not auto-filled"
                style={{ width: "100%", marginTop: 6 }}
              />
            </label>
          </>
        )}

        <div style={{ background: "#111", border: "1px solid #222", borderRadius: 12, padding: 14, fontSize: 13, color: "#ccc" }}>
          <div><b style={{ color: "#fff" }}>Preview</b></div>
          <div>Token: {name || "-"} ({symbol || "-"}) — Supply: {supply}</div>
          <div>Fee: 0.001 ETH (create token)</div>
          <div>Pool: {createPool ? `${symbol || "TOKEN"} / ${pairToken} — LP ${liquidityAmount} ${pairToken}` : "No pool"}</div>
          <div>Factory: {TOKEN_FACTORY}</div>
          <div>Bundler: {BUNDLER_V8}</div>
        </div>

        <button
          onClick={handleCreate}
          disabled={loading}
          style={{
            background: "#3B82F6",
            color: "#fff",
            border: "none",
            borderRadius: 10,
            padding: "12px 16px",
            fontWeight: 700,
            opacity: loading ? 0.6 : 1,
          }}
        >
          {loading ? "Processing..." : "Create Token"}
        </button>

        {createPool && createdToken && (
          <button
            onClick={() => handleCreatePool()}
            disabled={loading}
            style={{
              background: "#111",
              color: "#fff",
              border: "1px solid #333",
              borderRadius: 10,
              padding: "12px 16px",
              fontWeight: 700,
            }}
          >
            Create Pool + Add LP (Step 2)
          </button>
        )}

        {status && (
          <div style={{ background: "#111", border: "1px solid #222", borderRadius: 10, padding: 12, fontSize: 13, whiteSpace: "pre-wrap" }}>
            {status}
          </div>
        )}

        {txHash && (
          <a
            href={`https://sepolia.arbiscan.io/tx/${txHash}`}
            target="_blank"
            rel="noreferrer"
            style={{ color: "#60A5FA", fontSize: 13 }}
          >
            View on Arbiscan →
          </a>
        )}
      </div>
    </div>
  );
}
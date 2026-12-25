import { NextResponse } from "next/server";
import { CHAIN_ID } from "../../../lib/chain";
import { ethers } from "ethers";
import { makeProvider } from "../../../lib/rpc";


const MERKLE_IMPL_V2 = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";

export async function POST(req: Request) {
  try {
    const key = process.env.RELAYER_PRIVATE_KEY;
    if (!key) return NextResponse.json({ error: "Relayer not configured" }, { status: 500 });

    const body = await req.json();
    const account = ethers.getAddress(String(body?.account || ""));
    const nonce = Number(body?.nonce);
    const r = String(body?.r || "");
    const s = String(body?.s || "");
    const yParity = Number(body?.yParity);
    if (!Number.isInteger(nonce) || nonce < 0) {
      return NextResponse.json({ error: "Invalid nonce" }, { status: 400 });
    }
    if (yParity !== 0 && yParity !== 1) {
      return NextResponse.json({ error: "Invalid yParity" }, { status: 400 });
    }

    const authRlp = ethers.encodeRlp([
      ethers.toBeHex(CHAIN_ID),
      MERKLE_IMPL_V2,
      nonce === 0 ? "0x" : ethers.toBeHex(nonce),
    ]);
    const digest = ethers.keccak256(ethers.concat(["0x05", authRlp]));
    const recovered = ethers.recoverAddress(digest, { r, s, v: yParity + 27 });
    if (recovered.toLowerCase() !== account.toLowerCase()) {
      return NextResponse.json({ error: "Invalid authorization signature" }, { status: 400 });
    }

    const provider = makeProvider();
    const code = await provider.getCode(account);
    if (code.toLowerCase() === "0xef0100" + MERKLE_IMPL_V2.slice(2).toLowerCase()) {
      return NextResponse.json({ error: "Already delegated", account }, { status: 400 });
    }
    const currentNonce = await provider.getTransactionCount(account);
    if (nonce !== currentNonce) {
      return NextResponse.json({ error: "Nonce mismatch", currentNonce }, { status: 400 });
    }

    const relayerWallet = new ethers.Wallet(key, provider);
    const fee = await provider.getFeeData();
    const tx = new ethers.Transaction();
    tx.type = 4;
    tx.chainId = CHAIN_ID;
    tx.nonce = await provider.getTransactionCount(relayerWallet.address);
    tx.to = account;
    tx.value = 0n;
    tx.data = "0x";
    tx.gasLimit = 100000n;
    tx.maxFeePerGas = fee.maxFeePerGas || fee.gasPrice || 100000000n;
    tx.maxPriorityFeePerGas = fee.maxPriorityFeePerGas && fee.maxPriorityFeePerGas < tx.maxFeePerGas
      ? fee.maxPriorityFeePerGas
      : 0n;
    tx.authorizationList = [{
      chainId: CHAIN_ID,
      address: MERKLE_IMPL_V2,
      nonce,
      signature: { r, s, yParity },
    }];

    const signed = await relayerWallet.signTransaction(tx);
    const sent = await provider.broadcastTransaction(signed);
    return NextResponse.json({ hash: sent.hash, account, impl: MERKLE_IMPL_V2 });
  } catch (e: any) {
    const msg = e?.reason || e?.shortMessage || e?.message || "Authorize failed";
    return NextResponse.json({ error: String(msg).slice(0, 300) }, { status: 500 });
  }
}


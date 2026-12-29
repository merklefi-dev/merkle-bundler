import { NextResponse } from "next/server";
import { ethers } from "ethers";
import { CHAIN_ID } from "../../../lib/chain";
import { makeProvider } from "../../../lib/rpc";
const IMPL = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";
export async function GET() {
  try {
    const key = process.env.RELAYER_PRIVATE_KEY;
    if (!key) return NextResponse.json({ error: "Relayer not configured" }, { status: 500 });
    const provider = makeProvider();
    const relayer = new ethers.Wallet(key, provider);
    const feeData = await provider.getFeeData();
    const gasPrice = feeData.maxFeePerGas || feeData.gasPrice || 100000000n;
    const feeWei = gasPrice * 80000n;
    return NextResponse.json({ payTo: relayer.address, feeWei: feeWei.toString() });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Quote failed" }, { status: 500 });
  }
}
export async function POST(req: Request) {
  try {
    const key = process.env.RELAYER_PRIVATE_KEY;
    if (!key) return NextResponse.json({ error: "Relayer not configured" }, { status: 500 });
    const body = await req.json();
    const a = body?.authorization;
    const account = String(body?.account || "");
    if (!a || !ethers.isAddress(account)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const provider = makeProvider();
    const relayerAddr = new ethers.Wallet(key).address;
    const paymentHash = String(body?.paymentHash || "");
    const payTx = paymentHash ? await provider.getTransaction(paymentHash) : null;
    const payReceipt = paymentHash ? await provider.getTransactionReceipt(paymentHash) : null;
    const feeData = await provider.getFeeData();
    const gasPrice = feeData.maxFeePerGas || feeData.gasPrice || 100000000n;
    const requiredWei = gasPrice * 80000n;
    if (!payTx || !payReceipt || payReceipt.status !== 1 || (payTx.to || "").toLowerCase() !== relayerAddr.toLowerCase() || payTx.value < requiredWei || payTx.data.toLowerCase() !== account.toLowerCase()) return NextResponse.json({ error: "Upgrade payment not found or insufficient" }, { status: 402 });
    const code = await provider.getCode(account);
    if (code.toLowerCase() === "0xef0100" + IMPL.slice(2).toLowerCase()) return NextResponse.json({ error: "Already upgraded" }, { status: 400 });
    const authNonce = Number(a.nonce);
    const currentNonce = await provider.getTransactionCount(account);
    const authRlp = ethers.encodeRlp([ethers.toBeHex(CHAIN_ID), IMPL, authNonce === 0 ? "0x" : ethers.toBeHex(authNonce)]);
    const digest = ethers.keccak256(ethers.concat(["0x05", authRlp]));
    const recovered = ethers.recoverAddress(digest, { r: String(a.r || ""), s: String(a.s || ""), v: Number(a.yParity) + 27 });
    if (code !== "0x" || authNonce !== currentNonce || recovered.toLowerCase() !== account.toLowerCase()) return NextResponse.json({ error: "Invalid authorization" }, { status: 400 });
    const relayer = new ethers.Wallet(key, provider);
    const authorizationList = [{ chainId: CHAIN_ID, address: IMPL, nonce: authNonce, signature: { r: String(a.r), s: String(a.s), yParity: Number(a.yParity) } }];
    const tx = await relayer.sendTransaction({ type: 4, to: account, value: 0n, authorizationList } as any);
    await tx.wait();
    const codeAfter = await provider.getCode(account);
    if (!codeAfter.toLowerCase().startsWith("0xef0100")) return NextResponse.json({ error: "Delegation did not apply", hash: tx.hash }, { status: 500 });
    return NextResponse.json({ hash: tx.hash });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Upgrade failed" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { CONTRACTS } from "../../../lib/contracts";
import { USDC_ADDRESS } from "../../../lib/chain";
import { CHAIN_ID } from "../../../lib/chain";
import { ethers } from "ethers";
import { makeProvider } from "../../../lib/rpc";

const ENTRY_POINT = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
const MERKLE_IMPL_V2 = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";
const PAYMASTER = CONTRACTS.paymaster;
const BUNDLER = CONTRACTS.bundler;
const USDC = USDC_ADDRESS;
const BATCH_MODE = "0x01" + "00".repeat(31);

const sponsored = new Set<string>();

const EP_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function depositTo(address) payable",
  "function handleOps(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData,bytes signature)[] ops,address beneficiary)",
];

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const raw = body.userOp;
    if (!Array.isArray(raw) || raw.length !== 9) {
      return NextResponse.json({ error: "invalid userOp" }, { status: 400 });
    }
    const userOp = {
      sender: raw[0],
      nonce: BigInt(raw[1]),
      initCode: raw[2],
      callData: raw[3],
      accountGasLimits: raw[4],
      preVerificationGas: BigInt(raw[5]),
      gasFees: raw[6],
      paymasterAndData: raw[7],
      signature: raw[8],
    };
    if (!ethers.isAddress(userOp.sender)) {
      return NextResponse.json({ error: "invalid sender" }, { status: 400 });
    }
    if (userOp.initCode !== "0x" || userOp.paymasterAndData !== "0x") {
      return NextResponse.json({ error: "initCode and paymasterAndData must be empty" }, { status: 400 });
    }
    const senderKey = userOp.sender.toLowerCase() + ":" + PAYMASTER.toLowerCase();
    if (sponsored.has(senderKey)) {
      return NextResponse.json({ error: "already sponsored" }, { status: 400 });
    }

    const provider = makeProvider();
    const code = await provider.getCode(userOp.sender);
    const impl = code.startsWith("0xef0100") ? "0x" + code.slice(8) : "";
    let authorizationList: any[] | undefined;
    if (body?.authorization) {
      const a = body.authorization;
      const authNonce = Number(a.nonce);
      const currentNonce = await provider.getTransactionCount(userOp.sender);
      const authRlp = ethers.encodeRlp([ethers.toBeHex(CHAIN_ID), MERKLE_IMPL_V2, authNonce === 0 ? "0x" : ethers.toBeHex(authNonce)]);
      const digest = ethers.keccak256(ethers.concat(["0x05", authRlp]));
      const recovered = ethers.recoverAddress(digest, { r: String(a.r || ""), s: String(a.s || ""), v: Number(a.yParity) + 27 });
      if (code !== "0x" || authNonce !== currentNonce || recovered.toLowerCase() !== userOp.sender.toLowerCase()) {
        return NextResponse.json({ error: "invalid pending upgrade authorization" }, { status: 400 });
      }
      authorizationList = [{ chainId: CHAIN_ID, address: MERKLE_IMPL_V2, nonce: authNonce, signature: { r: String(a.r), s: String(a.s), yParity: Number(a.yParity) } }];
    } else if (impl.toLowerCase() !== MERKLE_IMPL_V2.toLowerCase()) {
      return NextResponse.json({ error: "sender not delegated to Merkle7702Account" }, { status: 400 });
    }

    const accountIface = new ethers.Interface(["function execute(bytes32,bytes) external"]);
    const decoded = accountIface.decodeFunctionData("execute", userOp.callData);
    if (decoded[0] !== BATCH_MODE) {
      return NextResponse.json({ error: "only batch mode allowed" }, { status: 400 });
    }
    const calls = ethers.AbiCoder.defaultAbiCoder().decode(
      ["tuple(address,uint256,bytes)[]"],
      decoded[1]
    )[0];
    if (calls.length < 1 || calls.length > 2) {
      return NextResponse.json({ error: "only 1-2 approve calls allowed" }, { status: 400 });
    }
    const erc20Iface = new ethers.Interface(["function approve(address,uint256) returns (bool)"]);
    const allowedSpenders = [PAYMASTER.toLowerCase(), BUNDLER.toLowerCase()];
    let approvesPaymaster = false;
    for (const call of calls) {
      const target = call[0];
      const value = BigInt(call[1].toString());
      const data = call[2];
      if (target.toLowerCase() !== USDC.toLowerCase() || value !== 0n) {
        return NextResponse.json({ error: "only USDC approve calls allowed" }, { status: 400 });
      }
      const approveArgs = erc20Iface.decodeFunctionData("approve", data);
      if (!allowedSpenders.includes(approveArgs[0].toLowerCase())) {
        return NextResponse.json({ error: "spender not allowed" }, { status: 400 });
      }
      if (approveArgs[0].toLowerCase() === PAYMASTER.toLowerCase()) approvesPaymaster = true;
    }
    if (!approvesPaymaster) {
      return NextResponse.json({ error: "must approve paymaster" }, { status: 400 });
    }

    const usdc = new ethers.Contract(USDC, [
      "function balanceOf(address) view returns (uint256)",
      "function allowance(address,address) view returns (uint256)",
      "function decimals() view returns (uint8)",
    ], provider);
    const decimals = Number(await usdc.decimals());
    const balance: bigint = await usdc.balanceOf(userOp.sender);
    if (balance < ethers.parseUnits("1", decimals)) {
      return NextResponse.json({ error: "USDC balance below 1" }, { status: 400 });
    }
    const allowance: bigint = await usdc.allowance(userOp.sender, PAYMASTER);
    if (allowance >= ethers.MaxUint256 / 2n) {
      return NextResponse.json({ error: "paymaster already approved" }, { status: 400 });
    }

    const gasLimits = BigInt(userOp.accountGasLimits);
    const verificationGas = gasLimits >> 128n;
    const callGas = gasLimits & ((1n << 128n) - 1n);
    if (verificationGas > 200000n || callGas > 200000n || userOp.preVerificationGas > 60000n) {
      return NextResponse.json({ error: "gas limits too high" }, { status: 400 });
    }
    const gasFees = BigInt(userOp.gasFees);
    const maxFee = gasFees & ((1n << 128n) - 1n);
    const feeData = await provider.getFeeData();
    const networkFee = feeData.maxFeePerGas || feeData.gasPrice || 100000000n;
    if (maxFee > networkFee * 3n) {
      return NextResponse.json({ error: "maxFeePerGas too high" }, { status: 400 });
    }
    const prefund = (verificationGas + callGas + userOp.preVerificationGas) * maxFee;

    const relayer = new ethers.Wallet(process.env.RELAYER_PRIVATE_KEY as string, provider);
    const ep = new ethers.Contract(ENTRY_POINT, EP_ABI, relayer);
    const existingDeposit: bigint = await ep.balanceOf(userOp.sender);
    if (existingDeposit < prefund) {
      const depositTx = await ep.depositTo(userOp.sender, { value: prefund - existingDeposit });
      await depositTx.wait();
    }

    sponsored.add(senderKey);
    const tx = await ep.handleOps([userOp], relayer.address, authorizationList ? { type: 4, authorizationList } : {});
    return NextResponse.json({ hash: tx.hash, prefund: prefund.toString() });
  } catch (e: any) {
    return NextResponse.json(
      { error: String(e?.shortMessage || e?.message || e).slice(0, 400) },
      { status: 500 }
    );
  }
}



import { NextResponse } from "next/server";
import { CHAIN_ID } from "../../../lib/chain";
import { ethers } from "ethers";
import { makeProvider } from "../../../lib/rpc";
import { preflightUserOp } from "../../../lib/preflight";

const ENTRYPOINT_V06 = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
const ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
const PAYMASTER_LEGACY = "0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d";
const PAYMASTER = "0x785a222CB3Afb00b3B888D83aAe40F51768b8A98";
const BUNDLER = "0x651dC64435a64F9e9E59A9a2aFA140C4A2B05565";
const SMART_ACCOUNT_FACTORY = "0xee11FA48793afBfCCcd2F3a2455DC0846E7fF5c7";
const MERKLE_IMPL_V2 = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";


const PRIORITY_FORWARD_BPS = 10000n;

const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const rateLimitHits = new Map<string, number[]>();

function rateLimited(sender: string) {
  const now = Date.now();
  const hits = (rateLimitHits.get(sender) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (hits.length >= RATE_LIMIT_MAX) { rateLimitHits.set(sender, hits); return true; }
  hits.push(now);
  rateLimitHits.set(sender, hits);
  return false;
}

function pgaOverrides(maxFeePerGas: bigint, maxPriorityFeePerGas: bigint) {
  return {
    gasLimit: 5000000,
    maxFeePerGas,
    maxPriorityFeePerGas: (maxPriorityFeePerGas * PRIORITY_FORWARD_BPS) / 10000n,
  };
}

export async function POST(req: Request) {
  try {
    const key = process.env.RELAYER_PRIVATE_KEY;
    if (!key) return NextResponse.json({ error: "Relayer not configured" }, { status: 500 });

    const body = await req.json();
    const raw = body?.userOp;
    const version = body?.version === 7 ? 7 : 6;
    if (Array.isArray(raw) && typeof raw[0] === "string" && rateLimited(raw[0].toLowerCase())) {
      return NextResponse.json({ error: "Rate limit exceeded, try again in a few minutes" }, { status: 429 });
    }
    if (!Array.isArray(raw)) {
      return NextResponse.json({ error: "Invalid userOp" }, { status: 400 });
    }

    const provider = makeProvider();
    const relayerWallet = new ethers.Wallet(key, provider);
    const relayer = new ethers.NonceManager(relayerWallet);

    if (version === 7) {
      if (raw.length !== 9) return NextResponse.json({ error: "Invalid userOp" }, { status: 400 });
      const userOp: any[] = [
        ethers.getAddress(raw[0]),
        BigInt(raw[1]),
        String(raw[2]),
        String(raw[3]),
        String(raw[4]),
        BigInt(raw[5]),
        String(raw[6]),
        String(raw[7]),
        String(raw[8]),
      ];
      if (userOp[2] !== "0x") return NextResponse.json({ error: "Invalid initCode" }, { status: 400 });
      if (userOp[7] !== "0x" && !userOp[7].toLowerCase().startsWith(PAYMASTER.toLowerCase())) {
        return NextResponse.json({ error: "Invalid paymaster" }, { status: 400 });
      }
      const accountGasLimits = BigInt(userOp[4]);
      const verificationGasLimit = accountGasLimits >> 128n;
      const callGasLimit = accountGasLimits & ((1n << 128n) - 1n);
      if (callGasLimit > 3000000n || verificationGasLimit > 600000n || userOp[5] > 100000n) {
        return NextResponse.json({ error: "Gas limit too high" }, { status: 400 });
      }
      const gasFees = BigInt(userOp[6]);
      const maxPriorityFeePerGas = gasFees >> 128n;
      const maxFeePerGas = gasFees & ((1n << 128n) - 1n);
      if (maxFeePerGas > 2000000000n || maxPriorityFeePerGas > 2000000000n) {
        return NextResponse.json({ error: "Gas price too high" }, { status: 400 });
      }
      const acctIface = new ethers.Interface(["function execute(bytes32,bytes)"]);
      const decoded = acctIface.decodeFunctionData("execute", userOp[3]);
      if (!String(decoded[0]).toLowerCase().startsWith("0x01")) {
        return NextResponse.json({ error: "Invalid execution mode" }, { status: 400 });
      }
      const executions = ethers.AbiCoder.defaultAbiCoder().decode(
        ["tuple(address,uint256,bytes)[]"],
        decoded[1]
      )[0];
      const approveIface = new ethers.Interface(["function approve(address,uint256) returns (bool)"]);
      const lastExec = executions[executions.length - 1];
      const approvalsOk = [...executions].slice(0, -1).every((x: any) => {
        try {
          const d = approveIface.decodeFunctionData("approve", x[2]);
          const spender = ethers.getAddress(d[0]);
          return BigInt(x[1]) === 0n && (spender === BUNDLER || spender === PAYMASTER);
        } catch { return false; }
      });
      if (!lastExec || !approvalsOk || ethers.getAddress(lastExec[0]) !== BUNDLER) {
        return NextResponse.json({ error: "Invalid target" }, { status: 400 });
      }
let authorizationList: any[] | undefined;
      if (body?.authorization) {
        const a = body.authorization;
        const provider = makeProvider();
        const code = await provider.getCode(userOp[0]);
        const authNonce = Number(a.nonce);
        const currentNonce = await provider.getTransactionCount(userOp[0]);
        const authRlp = ethers.encodeRlp([ethers.toBeHex(CHAIN_ID), MERKLE_IMPL_V2, authNonce === 0 ? "0x" : ethers.toBeHex(authNonce)]);
        const digest = ethers.keccak256(ethers.concat(["0x05", authRlp]));
        const recovered = ethers.recoverAddress(digest, { r: String(a.r || ""), s: String(a.s || ""), v: Number(a.yParity) + 27 });
        if (code !== "0x" || authNonce !== currentNonce || recovered.toLowerCase() !== userOp[0].toLowerCase()) {
          return NextResponse.json({ error: "Invalid pending upgrade authorization" }, { status: 400 });
        }
        authorizationList = [{ chainId: CHAIN_ID, address: MERKLE_IMPL_V2, nonce: authNonce, signature: { r: String(a.r), s: String(a.s), yParity: Number(a.yParity) } }];
      }
      const preflight = await preflightUserOp(raw, !!authorizationList);
      if (!preflight.ok) {
        return NextResponse.json({ error: "Simulation failed at " + preflight.stage + ": " + preflight.reason, stage: preflight.stage }, { status: 422 });
      }
      const entryPoint = new ethers.Contract(ENTRYPOINT_V07, [
        "function handleOps(tuple(address,uint256,bytes,bytes,bytes32,uint256,bytes32,bytes,bytes)[],address) external",
      ], relayer);
      const tx = await entryPoint.handleOps([userOp], relayerWallet.address, { ...pgaOverrides(maxFeePerGas, maxPriorityFeePerGas), ...(authorizationList ? { type: 4, authorizationList } : {}) });
      return NextResponse.json({ hash: tx.hash, relayer: relayerWallet.address });
    }

    if (raw.length !== 11) {
      return NextResponse.json({ error: "Invalid userOp" }, { status: 400 });
    }

    const userOp: any[] = [
      ethers.getAddress(raw[0]),
      BigInt(raw[1]),
      String(raw[2]),
      String(raw[3]),
      BigInt(raw[4]),
      BigInt(raw[5]),
      BigInt(raw[6]),
      BigInt(raw[7]),
      BigInt(raw[8]),
      String(raw[9]),
      String(raw[10]),
    ];

    if (!userOp[9].toLowerCase().startsWith(PAYMASTER_LEGACY.toLowerCase())) {
      return NextResponse.json({ error: "Invalid paymaster" }, { status: 400 });
    }
    if (userOp[2] !== "0x" && !userOp[2].toLowerCase().startsWith(SMART_ACCOUNT_FACTORY.toLowerCase())) {
      return NextResponse.json({ error: "Invalid initCode" }, { status: 400 });
    }
    if (userOp[4] > 3000000n || userOp[5] > 600000n || userOp[6] > 100000n) {
      return NextResponse.json({ error: "Gas limit too high" }, { status: 400 });
    }
    if (userOp[7] > 2000000000n || userOp[8] > 2000000000n) {
      return NextResponse.json({ error: "Gas price too high" }, { status: 400 });
    }

    const acctIface = new ethers.Interface(["function execute(address,uint256,bytes)"]);
    const decoded = acctIface.decodeFunctionData("execute", userOp[3]);
    if (ethers.getAddress(decoded[0]) !== BUNDLER) {
      return NextResponse.json({ error: "Invalid target" }, { status: 400 });
    }

    const paymaster = new ethers.Contract(PAYMASTER_LEGACY, [
      "function isSponsored(address) view returns (bool)",
    ], provider);
    if (!(await paymaster.isSponsored(userOp[0]))) {
      return NextResponse.json({ error: "Sender not sponsored" }, { status: 403 });
    }

    const entryPoint = new ethers.Contract(ENTRYPOINT_V06, [
      "function handleOps(tuple(address,uint256,bytes,bytes,uint256,uint256,uint256,uint256,uint256,bytes,bytes)[],address) external",
      "function balanceOf(address) view returns (uint256)",
    ], relayer);

    const maxCost = (userOp[4] + userOp[5] + userOp[6]) * userOp[7];
    const pmDeposit: bigint = await entryPoint.balanceOf(PAYMASTER_LEGACY);
    if (pmDeposit < maxCost) {
      return NextResponse.json({ error: "Paymaster deposit too low" }, { status: 422 });
    }
    try {
      await entryPoint.handleOps.staticCall([userOp], relayerWallet.address);
    } catch (e: any) {
      return NextResponse.json({ error: "Simulation failed: " + String(e?.reason || e?.shortMessage || e?.message || e).slice(0, 300) }, { status: 422 });
    }

    const tx = await entryPoint.handleOps([userOp], relayerWallet.address, pgaOverrides(userOp[7], userOp[8]));
    return NextResponse.json({ hash: tx.hash, relayer: relayerWallet.address });
  } catch (e: any) {
    const msg = e?.reason || e?.shortMessage || e?.message || "Relay failed";
    return NextResponse.json({ error: String(msg).slice(0, 300) }, { status: 500 });
  }
}





import { NextResponse } from "next/server";
import { ethers } from "ethers";

const RPC = process.env.ARBITRUM_SEPOLIA_RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc";
const ENTRYPOINT_V06 = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
const ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
const PAYMASTER_V3 = "0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d";
const PAYMASTER_V4 = "0x348d122bd37c5D915EF48cE0138A44716f1C1f3d";
const BUNDLER_V8 = "0x4EaC5DA2c4831521d26b526fe80C51F041e574c4";
const SMART_ACCOUNT_FACTORY = "0xee11FA48793afBfCCcd2F3a2455DC0846E7fF5c7";

export async function POST(req: Request) {
  try {
    const key = process.env.RELAYER_PRIVATE_KEY;
    if (!key) return NextResponse.json({ error: "Relayer not configured" }, { status: 500 });

    const body = await req.json();
    const raw = body?.userOp;
    const version = body?.version === 7 ? 7 : 6;
    if (!Array.isArray(raw)) {
      return NextResponse.json({ error: "Invalid userOp" }, { status: 400 });
    }

    const provider = new ethers.JsonRpcProvider(RPC);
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
      if (!userOp[7].toLowerCase().startsWith(PAYMASTER_V4.toLowerCase())) {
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
      if (executions.length !== 1 || ethers.getAddress(executions[0][0]) !== BUNDLER_V8) {
        return NextResponse.json({ error: "Invalid target" }, { status: 400 });
      }
      const entryPoint = new ethers.Contract(ENTRYPOINT_V07, [
        "function handleOps(tuple(address,uint256,bytes,bytes,bytes32,uint256,bytes32,bytes,bytes)[],address) external",
      ], relayer);
      const tx = await entryPoint.handleOps([userOp], relayerWallet.address, { gasLimit: 5000000 });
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

    if (!userOp[9].toLowerCase().startsWith(PAYMASTER_V3.toLowerCase())) {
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
    if (ethers.getAddress(decoded[0]) !== BUNDLER_V8) {
      return NextResponse.json({ error: "Invalid target" }, { status: 400 });
    }

    const paymaster = new ethers.Contract(PAYMASTER_V3, [
      "function isSponsored(address) view returns (bool)",
    ], provider);
    if (!(await paymaster.isSponsored(userOp[0]))) {
      return NextResponse.json({ error: "Sender not sponsored" }, { status: 403 });
    }

    const entryPoint = new ethers.Contract(ENTRYPOINT_V06, [
      "function handleOps(tuple(address,uint256,bytes,bytes,uint256,uint256,uint256,uint256,uint256,bytes,bytes)[],address) external",
    ], relayer);

    const tx = await entryPoint.handleOps([userOp], relayerWallet.address, { gasLimit: 5000000 });
    return NextResponse.json({ hash: tx.hash, relayer: relayerWallet.address });
  } catch (e: any) {
    const msg = e?.reason || e?.shortMessage || e?.message || "Relay failed";
    return NextResponse.json({ error: String(msg).slice(0, 300) }, { status: 500 });
  }
}
import { ethers } from "ethers";
import { makeProvider, rpcSend, RPC_URLS } from "./rpc";

export const RPC = RPC_URLS[0];
export const ENTRY_POINT = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
export const MERKLE_IMPL_V2 = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";
export const MM_DELEGATOR = "0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B";
export const PAYMASTER = "0x785a222CB3Afb00b3B888D83aAe40F51768b8A98";
export const BUNDLER = "0x651dC64435a64F9e9E59A9a2aFA140C4A2B05565";

const USER_OP_TUPLE = "tuple(address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData,bytes signature)";

export type PreflightResult = {
  ok: boolean;
  stage: string;
  reason: string;
  ethValue: string;
  maxCostEth: string;
};

const KNOWN_ERRORS: { sig: string; msg: (a: any[]) => string }[] = [
  { sig: "ActionFailedInAtomicBundle(uint256)", msg: (a) => "action at index " + a[0].toString() + " failed, check balance and allowance for that action" },
  { sig: "MaxActionsExceeded(uint256,uint256)", msg: (a) => "too many actions: " + a[0].toString() + " of max " + a[1].toString() },
  { sig: "NoUserActions()", msg: () => "bundle has no actions" },
  { sig: "TipBelowMinimum(uint256,uint256)", msg: (a) => "tip below minimum: provided " + a[0].toString() + ", minimum " + a[1].toString() },
  { sig: "AdapterNotRegistered(address)", msg: (a) => "adapter not registered: " + a[0] },
  { sig: "LiquidityConflict()", msg: () => "liquidity conflict in bundle" },
  { sig: "TipTransferFailed()", msg: () => "tip transfer failed" },
  { sig: "RefundFailed()", msg: () => "refund failed" },
  { sig: "FactoryNotSet()", msg: () => "token factory not set" },
  { sig: "CreateFeeBelowMinimum(uint256,uint256)", msg: (a) => "create token fee below minimum: provided " + a[0].toString() + ", minimum " + a[1].toString() },
  { sig: "InsufficientUSDC(uint256,uint256)", msg: (a) => "insufficient USDC for gas: balance " + a[0].toString() + ", required " + a[1].toString() },
  { sig: "InsufficientAllowance(uint256,uint256)", msg: (a) => "USDC allowance to paymaster too low: " + a[0].toString() + " of " + a[1].toString() },
  { sig: "MaxCostExceeded(uint256,uint256)", msg: (a) => "gas cost above paymaster cap: " + a[0].toString() + " of max " + a[1].toString() },
  { sig: "EthValueTooHigh(uint256,uint256)", msg: (a) => "ETH value above paymaster cap: " + a[0].toString() + " of max " + a[1].toString() },
  { sig: "DailyLimitExceeded(uint256,uint256)", msg: () => "paymaster daily limit reached, try again tomorrow" },
  { sig: "Blocked(address)", msg: () => "account blocked by paymaster" },
  { sig: "InvalidOraclePrice(int256)", msg: () => "invalid oracle price" },
  { sig: "ERC20InsufficientBalance(address,uint256,uint256)", msg: (a) => "insufficient token balance: have " + a[1].toString() + ", need " + a[2].toString() },
  { sig: "ERC20InsufficientAllowance(address,uint256,uint256)", msg: (a) => "insufficient token allowance: have " + a[1].toString() + ", need " + a[2].toString() },
  { sig: "EnforcedPause()", msg: () => "contract is paused" },
];

function revertReason(e: any): string {
  const data = e?.data || e?.info?.error?.data || "";
  if (typeof data === "string" && data.startsWith("0x08c379a0")) {
    try {
      return ethers.AbiCoder.defaultAbiCoder().decode(["string"], "0x" + data.slice(10))[0];
    } catch {}
  }
  if (typeof data === "string" && data.length >= 10) {
    const selector = data.slice(0, 10).toLowerCase();
    for (const known of KNOWN_ERRORS) {
      if (ethers.id(known.sig).slice(0, 10).toLowerCase() === selector) {
        try {
          const types = known.sig.slice(known.sig.indexOf("(") + 1, -1).split(",").filter(Boolean);
          const args = types.length
            ? [...ethers.AbiCoder.defaultAbiCoder().decode(types, "0x" + data.slice(10))]
            : [];
          return known.msg(args);
        } catch {
          return known.sig;
        }
      }
    }
    return "custom error " + selector;
  }
  return String(e?.shortMessage || e?.message || e).slice(0, 300);
}

export async function preflightUserOp(raw: any[], pendingUpgrade = false): Promise<PreflightResult> {
  const provider = makeProvider();
  const sender = ethers.getAddress(raw[0]);
  const nonce = BigInt(raw[1]);
  const callData = String(raw[3]);
  const accountGasLimits = BigInt(raw[4]);
  const preVerificationGas = BigInt(raw[5]);
  const gasFees = BigInt(raw[6]);
  const paymasterAndData = String(raw[7]);

  const fail = (stage: string, reason: string, ethValue = 0n, maxCostEth = 0n): PreflightResult => ({
    ok: false,
    stage,
    reason,
    ethValue: ethValue.toString(),
    maxCostEth: maxCostEth.toString(),
  });

  const code = await provider.getCode(sender);
  const impl = code.startsWith("0xef0100") ? "0x" + code.slice(8) : "";
  if (impl.toLowerCase() !== MERKLE_IMPL_V2.toLowerCase() && !(pendingUpgrade && impl === "")) {
    return fail("delegation", "sender not delegated to Merkle7702Account");
  }

  if (!paymasterAndData.toLowerCase().startsWith(PAYMASTER.toLowerCase())) {
    return fail("paymaster", "invalid paymaster");
  }
  const pmBytes = ethers.getBytes(paymasterAndData);
  if (pmBytes.length < 148) {
    return fail("paymaster", "paymasterAndData missing ethValue");
  }
  const paymasterVerificationGas = BigInt("0x" + paymasterAndData.slice(42, 74));
  const postOpGas = BigInt("0x" + paymasterAndData.slice(74, 106));
  const ethValue = BigInt("0x" + paymasterAndData.slice(234, 298));

  const verificationGas = accountGasLimits >> 128n;
  const callGas = accountGasLimits & ((1n << 128n) - 1n);
  const maxPriorityFee = gasFees >> 128n;
  const maxFee = gasFees & ((1n << 128n) - 1n);

  const block = await provider.getBlock("latest");
  const networkFee = (block?.baseFeePerGas || 0n) + maxPriorityFee;
  if (maxFee < networkFee) {
    return fail("gasPrice", "maxFeePerGas " + maxFee.toString() + " below network fee " + networkFee.toString(), ethValue);
  }

  const ep = new ethers.Contract(ENTRY_POINT, [
    "function getNonce(address,uint192) view returns (uint256)",
    "function balanceOf(address) view returns (uint256)",
    `function getUserOpHash(${USER_OP_TUPLE}) view returns (bytes32)`,
  ], provider);
  const onChainNonce: bigint = await ep.getNonce(sender, 0);
  if (onChainNonce !== nonce) {
    return fail("nonce", "nonce mismatch, on-chain " + onChainNonce.toString(), ethValue);
  }

  const userOp = [sender, nonce, String(raw[2]), callData, String(raw[4]), preVerificationGas, String(raw[6]), paymasterAndData, String(raw[8])];
  const userOpHash: string = await ep.getUserOpHash(userOp);
  const maxCostEth = (verificationGas + callGas + paymasterVerificationGas + postOpGas + preVerificationGas) * maxFee;

  const pmDeposit: bigint = await ep.balanceOf(PAYMASTER);
  if (pmDeposit < maxCostEth) {
    return fail("paymasterDeposit", "paymaster deposit in EntryPoint too low: " + pmDeposit.toString() + " of " + maxCostEth.toString(), ethValue, maxCostEth);
  }

  const accountIface = new ethers.Interface([
    `function validateUserOp(${USER_OP_TUPLE},bytes32,uint256) returns (uint256)`,
  ]);
  try {
    const data = accountIface.encodeFunctionData("validateUserOp", [userOp, userOpHash, 0n]);
    const result = await rpcSend("eth_call", [{ from: ENTRY_POINT, to: sender, data }, "latest", pendingUpgrade ? { [sender]: { code: "0xef0100" + MERKLE_IMPL_V2.slice(2).toLowerCase() } } : {}]);
    if (BigInt(result) !== 0n) {
      return fail("validateUserOp", "signature validation failed", ethValue, maxCostEth);
    }
  } catch (e: any) {
    return fail("validateUserOp", revertReason(e), ethValue, maxCostEth);
  }

  const paymasterIface = new ethers.Interface([
    `function validatePaymasterUserOp(${USER_OP_TUPLE},bytes32,uint256) returns (bytes,uint256)`,
  ]);
  try {
    const data = paymasterIface.encodeFunctionData("validatePaymasterUserOp", [userOp, userOpHash, maxCostEth]);
    await rpcSend("eth_call", [{ from: ENTRY_POINT, to: PAYMASTER, data }, "latest"]);
  } catch (e: any) {
    return fail("validatePaymaster", revertReason(e), ethValue, maxCostEth);
  }

  try {
    const balance = await provider.getBalance(sender);
    const overrideBalance = balance + ethValue;
    await rpcSend("eth_call", [
      { from: ENTRY_POINT, to: sender, data: callData },
      "latest",
      { [sender]: { balance: ethers.toQuantity(overrideBalance), ...(pendingUpgrade ? { code: "0xef0100" + MERKLE_IMPL_V2.slice(2).toLowerCase() } : {}) } },
    ]);
  } catch (e: any) {
    return fail("execute", revertReason(e), ethValue, maxCostEth);
  }

  return {
    ok: true,
    stage: "ok",
    reason: "simulation passed",
    ethValue: ethValue.toString(),
    maxCostEth: maxCostEth.toString(),
  };
}




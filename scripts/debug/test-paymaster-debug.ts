import "dotenv/config";
import { ethers } from "ethers";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "";
const PAYMASTER = "0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf";
const SMART_ACCOUNT = "0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2";
const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  const entrypoint = new ethers.Contract(ENTRYPOINT, [
    "function getNonce(address,uint192) view returns (uint256)",
    "function getUserOpHash(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature)) view returns (bytes32)",
    "function simulateValidation(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature))",
  ], wallet);
  const sa = new ethers.Contract(SMART_ACCOUNT, ["function execute(address,uint256,bytes) returns (bytes)"], provider);
  const erc20 = new ethers.Interface(["function transfer(address,uint256) returns (bool)"]);
  const inner = erc20.encodeFunctionData("transfer", [wallet.address, 10000]);
  const saCallData = sa.interface.encodeFunctionData("execute", [USDC, 0, inner]);
  const nonce = await entrypoint.getNonce(SMART_ACCOUNT, 0);
  console.log("Nonce:", nonce.toString());
  const userOp: any = {
    sender: SMART_ACCOUNT,
    nonce,
    initCode: "0x",
    callData: saCallData,
    callGasLimit: 300000,
    verificationGasLimit: 300000,
    preVerificationGas: 50000,
    maxFeePerGas: ethers.parseUnits("2", "gwei"),
    maxPriorityFeePerGas: ethers.parseUnits("1", "gwei"),
    paymasterAndData: PAYMASTER,
    signature: "0x",
  };
  const hash = await entrypoint.getUserOpHash(userOp);
  userOp.signature = await wallet.signMessage(ethers.getBytes(hash));
  console.log("UserOpHash:", hash);
  try {
    const res = await entrypoint.simulateValidation.staticCall(userOp);
    console.log("simulateValidation OK:", res);
  } catch (e: any) {
    console.log("simulateValidation FAIL:", e.message.slice(0, 2000));
    if (e.data) console.log("revert data:", e.data.slice(0, 1000));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
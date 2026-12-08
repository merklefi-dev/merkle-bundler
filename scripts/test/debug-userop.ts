import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();

  const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const SMART = "0xfB855dFCE6B45f7A5e76243bB7cbF16f8b1d3AFc";
  const PAYMASTER = "0x055786177606050C91E9AD543Ae74fb66ef950c7";

  const entrypointAbi = [
    "function getUserOpHash(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature)) view returns (bytes32)",
    "function simulateValidation(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature))",
    "function getNonce(address sender, uint192 key) view returns (uint256)"
  ];
  const entrypoint = new ethers.Contract(ENTRYPOINT, entrypointAbi, signer);

  const simpleAbi = ["function execute(address dest, uint256 value, bytes calldata func)", "function owner() view returns (address)"];

  const smart = new ethers.Contract(SMART, simpleAbi, signer);
  const owner = await smart.owner();
  console.log("Smart owner:", owner);
  console.log("Signer:", signer.address);
  console.log("Owner match:", owner.toLowerCase() === signer.address.toLowerCase() ? "YES" : "NO");

  const erc20Iface = new ethers.Interface(["function approve(address spender, uint256 amount) returns (bool)"]);
  const approveData = erc20Iface.encodeFunctionData("approve", [PAYMASTER, ethers.MaxUint256]);
  const callData = await smart.execute.populateTransaction(USDC, 0, approveData).then((tx) => tx.data!);
  console.log("CallData:", callData);

  const nonce = await entrypoint.getNonce(SMART, 0);
  console.log("Nonce:", nonce.toString());

  const feeData = await ethers.provider.getFeeData();
  const maxFee = feeData.maxFeePerGas ?? ethers.parseUnits("0.1", "gwei");
  const maxPriority = feeData.maxPriorityFeePerGas ?? ethers.parseUnits("0.01", "gwei");

  const userOp: any = {
    sender: SMART,
    nonce,
    initCode: "0x",
    callData,
    callGasLimit: 300000n,
    verificationGasLimit: 500000n,
    preVerificationGas: 100000n,
    maxFeePerGas: maxFee,
    maxPriorityFeePerGas: maxPriority,
    paymasterAndData: "0x",
    signature: "0x"
  };

  const userOpHash = await entrypoint.getUserOpHash(userOp);
  console.log("UserOpHash:", userOpHash);
  userOp.signature = await signer.signMessage(ethers.getBytes(userOpHash));
  console.log("Signature:", userOp.signature);

  try {
    await entrypoint.simulateValidation.staticCall(userOp);
    console.log("simulateValidation: OK");
  } catch (e: any) {
    console.log("simulateValidation reverted:");
    console.log(e.message?.slice(0, 1000));
    if (e.data) console.log("Data:", e.data);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
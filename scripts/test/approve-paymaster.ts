import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();

  const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
  const PAYMASTER = "0x055786177606050C91E9AD543Ae74fb66ef950c7";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const SMART = "0xfB855dFCE6B45f7A5e76243bB7cbF16f8b1d3AFc";

  const entrypointAbi = [
    "function getUserOpHash(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature)) view returns (bytes32)",
    "function handleOps(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature)[] ops, address beneficiary) payable",
    "function getNonce(address sender, uint192 key) view returns (uint256)"
  ];
  const entrypoint = new ethers.Contract(ENTRYPOINT, entrypointAbi, signer);

  const simpleAbi = ["function execute(address dest, uint256 value, bytes calldata func)"];
  const smart = new ethers.Contract(SMART, simpleAbi, signer);

  const erc20Iface = new ethers.Interface(["function approve(address spender, uint256 amount) returns (bool)", "function allowance(address owner, address spender) view returns (uint256)"]);
  const approveData = erc20Iface.encodeFunctionData("approve", [PAYMASTER, ethers.MaxUint256]);
  const callData = await smart.execute.populateTransaction(USDC, 0, approveData).then((tx) => tx.data!);

  const nonce = await entrypoint.getNonce(SMART, 0);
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

  const tx = await entrypoint.handleOps([userOp], signer.address);
  const receipt = await tx.wait();
  console.log("Approve tx:", receipt.hash);
  console.log("Status:", receipt.status);

  const usdc = new ethers.Contract(USDC, ["function allowance(address,address) view returns (uint256)"], signer);
  const allowance = await usdc.allowance(SMART, PAYMASTER);
  console.log("Allowance Smart -> Paymaster:", allowance.toString());
  console.log("Approved:", allowance > 0n ? "YES" : "NO");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
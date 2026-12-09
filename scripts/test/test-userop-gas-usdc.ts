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

  const erc20Abi = [
    "function balanceOf(address) view returns (uint256)",
    "function decimals() view returns (uint8)"
  ];
  const usdc = new ethers.Contract(USDC, erc20Abi, signer);
  const decimals = await usdc.decimals();

  const simpleAbi = ["function execute(address dest, uint256 value, bytes calldata func)"];
  const smart = new ethers.Contract(SMART, simpleAbi, signer);

  const usdcIface = new ethers.Interface(["function transfer(address,uint256) returns (bool)"]);
  const transferData = usdcIface.encodeFunctionData("transfer", [signer.address, ethers.parseUnits("0.1", decimals)]);
  const callData = await smart.execute.populateTransaction(USDC, 0, transferData).then((tx) => tx.data!);

  const nonce = await entrypoint.getNonce(SMART, 0);
  const feeData = await ethers.provider.getFeeData();
  const maxFee = feeData.maxFeePerGas ?? ethers.parseUnits("0.1", "gwei");
  const maxPriority = feeData.maxPriorityFeePerGas ?? ethers.parseUnits("0.01", "gwei");

  const paymasterAndData = PAYMASTER;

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
    paymasterAndData,
    signature: "0x"
  };

  const userOpHash = await entrypoint.getUserOpHash(userOp);
  console.log("UserOpHash:", userOpHash);

  const signature = await signer.signMessage(ethers.getBytes(userOpHash));
  userOp.signature = signature;

  const ethBefore = await ethers.provider.getBalance(SMART);
  const usdcBefore = await usdc.balanceOf(SMART);
  console.log("Smart ETH before:", ethers.formatEther(ethBefore));
  console.log("Smart USDC before:", ethers.formatUnits(usdcBefore, decimals));

  console.log("Sending UserOp via handleOps...");
  const tx = await entrypoint.handleOps([userOp], signer.address);
  const receipt = await tx.wait();
  console.log("UserOp tx:", receipt.hash);
  console.log("Status:", receipt.status);

  const ethAfter = await ethers.provider.getBalance(SMART);
  const usdcAfter = await usdc.balanceOf(SMART);
  console.log("Smart ETH after:", ethers.formatEther(ethAfter));
  console.log("Smart USDC after:", ethers.formatUnits(usdcAfter, decimals));
  console.log("USDC spent (transfer 0.1 + gas):", ethers.formatUnits(usdcBefore - usdcAfter, decimals));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
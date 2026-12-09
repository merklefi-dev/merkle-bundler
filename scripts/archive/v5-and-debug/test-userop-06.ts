import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();

  const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const SMART = "0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2";
  const PAYMASTER = "0x055786177606050C91E9AD543Ae74fb66ef950c7";
  const RECIPIENT = signer.address;

  const entrypointAbi = [
    "function getUserOpHash(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature)) view returns (bytes32)",
    "function simulateValidation(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature))",
    "function getNonce(address sender, uint192 key) view returns (uint256)",
    "function handleOps(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature)[] ops, address payable beneficiary)"
  ];
  const entrypoint = new ethers.Contract(ENTRYPOINT, entrypointAbi, signer);
  const smart = new ethers.Contract(SMART, ["function execute(address dest, uint256 value, bytes calldata func)", "function owner() view returns (address)"], signer);
  const usdc = new ethers.Contract(USDC, ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)", "function transfer(address to, uint256 amount) returns (bool)"], signer);
  const paymaster = new ethers.Contract(PAYMASTER, ["function getUsdcBalance() view returns (uint256)", "function getDeposit() view returns (uint256)"], signer);

  console.log("Smart owner:", await smart.owner());
  console.log("Smart USDC before:", ethers.formatEther(await usdc.balanceOf(SMART)));
  console.log("Smart ETH before:", ethers.formatEther(await ethers.provider.getBalance(SMART)));
  console.log("Paymaster USDC before:", ethers.formatEther(await paymaster.getUsdcBalance()));
  console.log("Paymaster deposit before:", ethers.formatEther(await paymaster.getDeposit()));

  const erc20Iface = new ethers.Interface(["function transfer(address to, uint256 amount) returns (bool)"]);
  const transferData = erc20Iface.encodeFunctionData("transfer", [RECIPIENT, ethers.parseUnits("0.1", 18)]);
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
  userOp.signature = await signer.signMessage(ethers.getBytes(userOpHash));

  try {
    await entrypoint.simulateValidation.staticCall(userOp);
    console.log("simulateValidation: OK (returned, unexpected)");
  } catch (e: any) {
    const data = e.data ?? e.error?.data ?? "";
    console.log("Full data:", String(data));
    try {
      const iface = new ethers.Interface(["error FailedOp(uint256 opIndex, string reason)"]);
      const decoded = iface.parseError(String(data));
      console.log("FailedOp reason:", decoded?.args[1]);
    } catch {
      console.log("Decode failed, raw data above");
    }
    console.log("Result: FailedOp = GAGAL");
    return;
  }

  const tx = await entrypoint.handleOps([userOp], signer.address);
  console.log("handleOps tx:", tx.hash);
  await tx.wait();
  console.log("handleOps confirmed");

  console.log("Smart USDC after:", ethers.formatEther(await usdc.balanceOf(SMART)));
  console.log("Smart ETH after:", ethers.formatEther(await ethers.provider.getBalance(SMART)));
  console.log("Paymaster USDC after:", ethers.formatEther(await paymaster.getUsdcBalance()));
  console.log("Paymaster deposit after:", ethers.formatEther(await paymaster.getDeposit()));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
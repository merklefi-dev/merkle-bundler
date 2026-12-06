import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Bundle 15 - PULL + WRAP + SWAP + ADD_LP + SEND with wallet:", signer.address);

  const BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  const ERC20_ABI = ["function approve(address spender, uint256 amount) external returns (bool)", "function allowance(address owner, address spender) external view returns (uint256)"];
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  const allowance = await mrkl.allowance(signer.address, BUNDLER);
  console.log("Allowance to Bundler:", ethers.formatEther(allowance), "MRKL");
  if (allowance < ethers.parseEther("100000")) {
    console.log("Approving Bundler...");
    const approveTx = await mrkl.approve(BUNDLER, ethers.parseEther("1000000"));
    console.log("Approve tx:", approveTx.hash);
    await approveTx.wait();
    console.log("Approve done");
  }

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [10000]);
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, 68800, 69200]);

  const actions = [
    {
      actionType: 6,
      adapter: ethers.ZeroAddress,
      tokenA: MRKL,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("200"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
    {
      actionType: 4,
      adapter: ethers.ZeroAddress,
      tokenA: ethers.ZeroAddress,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("0.02"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
    {
      actionType: 1,
      adapter: ADAPTER,
      tokenA: MRKL,
      tokenB: WETH,
      to: signer.address,
      amountA: ethers.parseEther("10"),
      amountB: 0,
      deadline: deadline,
      data: swapData,
    },
    {
      actionType: 2,
      adapter: ADAPTER,
      tokenA: MRKL,
      tokenB: WETH,
      to: signer.address,
      amountA: ethers.parseEther("50"),
      amountB: ethers.parseEther("0.005"),
      deadline: deadline,
      data: lpData,
    },
    {
      actionType: 0,
      adapter: ethers.ZeroAddress,
      tokenA: MRKL,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("1"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
  ];

  const provider = signer.provider;
  const feeData = await provider.getFeeData();
  const gasPrice = feeData.gasPrice ?? 0n;
  const estimatedGasLimit = 900000n;
  const estimatedGasFee = estimatedGasLimit * gasPrice;
  const tip = await bundler.previewDynamicTip(actions.length, estimatedGasFee);
  console.log("Action count:", actions.length);
  console.log("Gas Price:", ethers.formatUnits(gasPrice, "gwei"), "gwei");
  console.log("Estimated Gas Fee:", ethers.formatEther(estimatedGasFee), "ETH");
  console.log("Dynamic TIP from contract:", ethers.formatEther(tip), "ETH");

  const valueToSend = ethers.parseEther("0.02") + tip;
  console.log("Executing Bundle 15, value=", valueToSend.toString());
  const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, tip, { value: valueToSend, gasLimit: 1200000 });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt?.status);

  const realGasUsed = receipt?.gasUsed ?? 0n;
  const realGasPrice = receipt?.gasPrice ?? gasPrice;
  const realGasFee = realGasUsed * realGasPrice;
  console.log("--- REAL RESULT ---");
  console.log("Real Gas Used:", realGasUsed.toString());
  console.log("Real Gas Price:", ethers.formatUnits(realGasPrice, "gwei"), "gwei");
  console.log("Real Gas Fee:", ethers.formatEther(realGasFee), "ETH");
  console.log("Real TIP paid:", ethers.formatEther(tip), "ETH");
  console.log("Real Total:", ethers.formatEther(realGasFee + tip), "ETH");
  console.log("TIP / Gas:", Number((tip * 10000n) / realGasFee) / 100, "%");
  console.log("Bundle 15 done");
}

main().catch((e) => { console.error(e); process.exit(1); });
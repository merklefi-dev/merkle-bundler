import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test C - PULL + WRAP + ADD_LP + SWAP with wallet:", signer.address);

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
    const approveTx = await mrkl.approve(BUNDLER, ethers.parseEther("1000000"));
    await approveTx.wait();
  }

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const lpData10000 = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, 68800, 69200]);
  const feeData10000 = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [10000]);

  const actions = [
    { actionType: 6, adapter: ethers.ZeroAddress, tokenA: MRKL, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("100"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 4, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("0.02"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 2, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("100"), amountB: ethers.parseEther("0.01"), deadline: deadline, data: lpData10000 },
    { actionType: 1, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline: deadline, data: feeData10000 },
  ];

  const provider = signer.provider;
  const feeData = await provider.getFeeData();
  const gasPrice = feeData.gasPrice ?? 0n;
  const tip = await bundler.previewDynamicTip(actions.length, 800000n * gasPrice);
  console.log("Action count:", actions.length);
  console.log("TIP:", ethers.formatEther(tip));

  const valueToSend = ethers.parseEther("0.02") + tip;
  const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, tip, { value: valueToSend, gasLimit: 1000000 });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt?.status);
  console.log("Gas Used:", receipt?.gasUsed.toString());
  console.log("Test C done");
}

main().catch((e) => { console.error(e); process.exit(1); });
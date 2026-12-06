import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Testing with wallet:", signer.address);

  const BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  console.log("MinTip onchain:", (await bundler.minTip()).toString());

  // Approve Bundler to PULL MRKL first, this is required for PULL
  const ERC20_ABI = ["function approve(address spender, uint256 amount) external returns (bool)", "function allowance(address owner, address spender) external view returns (uint256)"];
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  const allowance = await mrkl.allowance(signer.address, BUNDLER);
  console.log("Allowance before:", allowance.toString());
  if (allowance < ethers.parseEther("10")) {
    console.log("Approving Bundler to pull MRKL...");
    const approveTx = await mrkl.approve(BUNDLER, ethers.parseEther("1000"));
    console.log("Approve Tx:", approveTx.hash);
    await approveTx.wait();
    console.log("Approve done");
  }

  const actions = [
    {
      actionType: 6, // PULL
      adapter: ethers.ZeroAddress,
      tokenA: MRKL,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("1"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
    {
      actionType: 0, // SEND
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

  console.log("Test 1: TIP 0.000005 (hemat)");
  const tx1 = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, ethers.parseEther("0.000005"));
  console.log("Tx1:", tx1.hash);
  await tx1.wait();
  console.log("Test 1 sukses - TIP 0.000005 jalan");

  console.log("Test 2: TIP 0.00001 (cepet)");
  const tx2 = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, ethers.parseEther("0.00001"));
  console.log("Tx2:", tx2.hash);
  await tx2.wait();
  console.log("Test 2 sukses - TIP 0.00001 jalan, user bisa pilih TIP");
  console.log("Done. TIP editable by user works.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
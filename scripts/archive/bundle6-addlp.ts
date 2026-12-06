import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Bundle 6 - Fill 2 pools with wallet:", signer.address);

  const BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  const ERC20_ABI = ["function approve(address spender, uint256 amount) external returns (bool)", "function allowance(address owner, address spender) external view returns (uint256)"];
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  const allowance = await mrkl.allowance(signer.address, BUNDLER);
  if (allowance < ethers.parseEther("100000")) {
    console.log("Approving Bundler...");
    const approveTx = await mrkl.approve(BUNDLER, ethers.parseEther("1000000"));
    await approveTx.wait();
    console.log("Approve done");
  }

  const deadline = Math.floor(Date.now() / 1000) + 3600;

  const lpData10000 = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, 68800, 69200]);
  const lpData3000 = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, 0, 887220]);

  const actions = [
    {
      actionType: 6, // PULL MRKL
      adapter: ethers.ZeroAddress,
      tokenA: MRKL,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("10000"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
    {
      actionType: 4, // WRAP 1 ETH
      adapter: ethers.ZeroAddress,
      tokenA: ethers.ZeroAddress,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("1"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
    {
      actionType: 2, // ADD_LP pool 10000
      adapter: ADAPTER,
      tokenA: MRKL,
      tokenB: WETH,
      to: signer.address,
      amountA: ethers.parseEther("5000"),
      amountB: ethers.parseEther("0.5"),
      deadline: deadline,
      data: lpData10000,
    },
    {
      actionType: 2, // ADD_LP pool 3000
      adapter: ADAPTER,
      tokenA: MRKL,
      tokenB: WETH,
      to: signer.address,
      amountA: ethers.parseEther("5000"),
      amountB: ethers.parseEther("0.5"),
      deadline: deadline,
      data: lpData3000,
    },
  ];

  const valueToSend = ethers.parseEther("1.000005");
  console.log("Executing Bundle 6, ADD_LP 2 pools, value=", valueToSend.toString());
  const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, ethers.parseEther("0.000005"), { value: valueToSend });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt?.status);
  console.log("Bundle 6 done - 2 pools filled");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
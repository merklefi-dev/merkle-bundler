import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Bundle 5 with wallet:", signer.address);

  const BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  const ERC20_ABI = ["function approve(address spender, uint256 amount) external returns (bool)", "function allowance(address owner, address spender) external view returns (uint256)"];
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  const allowance = await mrkl.allowance(signer.address, BUNDLER);
  if (allowance < ethers.parseEther("100")) {
    console.log("Approving Bundler...");
    const approveTx = await mrkl.approve(BUNDLER, ethers.parseEther("1000"));
    await approveTx.wait();
    console.log("Approve done");
  }

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const feeData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [10000]);

  const actions = [
    {
      actionType: 6, // PULL 5 MRKL
      adapter: ethers.ZeroAddress,
      tokenA: MRKL,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("5"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
    {
      actionType: 1, // SWAP 1 MRKL -> WETH fee 10000
      adapter: ADAPTER,
      tokenA: MRKL,
      tokenB: WETH,
      to: signer.address,
      amountA: ethers.parseEther("1"),
      amountB: 0,
      deadline: deadline,
      data: feeData,
    },
    {
      actionType: 0, // SEND 1 MRKL to self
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
      actionType: 4, // WRAP 0.001 ETH
      adapter: ethers.ZeroAddress,
      tokenA: ethers.ZeroAddress,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("0.001"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
    {
      actionType: 5, // UNWRAP 0.001 WETH
      adapter: ethers.ZeroAddress,
      tokenA: WETH,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("0.001"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
  ];

  const valueToSend = ethers.parseEther("0.001005");
  console.log("Executing Bundle 5, atomic=true, TIP=0.000005, fee=10000, value=", valueToSend.toString());
  const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, ethers.parseEther("0.000005"), { value: valueToSend });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt?.status);
  console.log("Bundle 5 done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
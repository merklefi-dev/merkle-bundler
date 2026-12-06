import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Fourth bundle V2, wallet:", signer.address);

  const BUNDLER = ethers.getAddress("0xDd1e61c0b3044C6C1e8b258e28973F52b7Ba91dd");
  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter ?? adapterSaved.address);
  console.log("Bundler:", BUNDLER);
  console.log("Adapter:", ADAPTER);

  const WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const TARGET = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) external payable",
    ],
    signer
  );

  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const weth = new ethers.Contract(
    WETH,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const fee = 3000;
  const tickLower = -69960;
  const tickUpper = -68040;

  const SEND = 0;
  const SWAP = 1;
  const ADD_LP = 2;
  const PULL = 6;

  // PULL dulu: MRKL total 22 = 1 swap + 1 LP + 20 send, WETH 0.001 buat LP
  const actions = [
    {
      actionType: PULL,
      adapter: ethers.ZeroAddress,
      tokenA: MRKL,
      tokenB: ethers.ZeroAddress,
      to: ethers.ZeroAddress,
      amountA: ethers.parseEther("22"),
      amountB: 0n,
      deadline: deadline,
      data: "0x",
    },
    {
      actionType: PULL,
      adapter: ethers.ZeroAddress,
      tokenA: WETH,
      tokenB: ethers.ZeroAddress,
      to: ethers.ZeroAddress,
      amountA: ethers.parseEther("0.001"),
      amountB: 0n,
      deadline: deadline,
      data: "0x",
    },
    {
      actionType: SWAP,
      adapter: ADAPTER,
      tokenA: MRKL,
      tokenB: WETH,
      to: ethers.ZeroAddress,
      amountA: ethers.parseEther("1"),
      amountB: 0n,
      deadline: deadline,
      data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [fee]),
    },
    {
      actionType: ADD_LP,
      adapter: ADAPTER,
      tokenA: WETH,
      tokenB: MRKL,
      to: ethers.ZeroAddress,
      amountA: ethers.parseEther("0.001"),
      amountB: ethers.parseEther("1"),
      deadline: deadline,
      data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [fee, tickLower, tickUpper]),
    },
    {
      actionType: SEND,
      adapter: ethers.ZeroAddress,
      tokenA: MRKL,
      tokenB: ethers.ZeroAddress,
      to: TARGET,
      amountA: ethers.parseEther("20"),
      amountB: 0n,
      deadline: deadline,
      data: "0x",
    },
  ];

  console.log("Target MRKL before:", ethers.formatEther(await mrkl.balanceOf(TARGET)));

  await (await mrkl.approve(BUNDLER, ethers.parseEther("100"))).wait();
  await (await weth.approve(BUNDLER, ethers.parseEther("1"))).wait();
  console.log("Approved bundler");

  const tx = await bundler.executeActions(actions, true, ethers.ZeroAddress, {
    value: ethers.parseEther("0.000005"),
  });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt?.status);

  console.log("Target MRKL after:", ethers.formatEther(await mrkl.balanceOf(TARGET)));
  console.log("Target harusnya nambah +20 MRKL");
  console.log("Done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
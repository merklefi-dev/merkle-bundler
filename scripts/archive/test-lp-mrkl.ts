import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Testing LP via Bundler with wallet:", signer.address);

  const BUNDLER = ethers.getAddress("0x8a78c7ee80fda9169dcafd7e104cffe5551ab08f");
  const ADAPTER = ethers.getAddress("0x1a626f4c2b77e4edaf968d6af4963da85883d4c4");
  const WETH = ethers.getAddress("0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a");
  const MRKL = ethers.getAddress("0x9228f6a004e6262c1c6a750257e389a35f578f86");
  const TIP = ethers.parseEther("0.000005");

  const amountWETH = ethers.parseEther("0.005");
  const amountMRKL = ethers.parseEther("5");

  const weth = new ethers.Contract(
    WETH,
    [
      "function deposit() payable",
      "function approve(address spender, uint256 amount) returns (bool)",
      "function balanceOf(address) view returns (uint256)",
    ],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    [
      "function approve(address spender, uint256 amount) returns (bool)",
      "function balanceOf(address) view returns (uint256)",
    ],
    signer
  );

  const wethBal = await weth.balanceOf(signer.address);
  console.log("WETH before:", wethBal.toString());
  console.log("MRKL before:", (await mrkl.balanceOf(signer.address)).toString());

  if (wethBal < amountWETH) {
    const need = amountWETH - wethBal;
    console.log("Wrapping", need.toString(), "ETH to WETH...");
    await (await weth.deposit({ value: need })).wait();
  }

  console.log("Approving Bundler...");
  await (await weth.approve(BUNDLER, amountWETH)).wait();
  await (await mrkl.approve(BUNDLER, amountMRKL)).wait();

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const data = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint24", "int24", "int24"],
    [3000, 63060, 75120]
  );

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeBundle((address token, address to, uint256 amount)[] sends, (address adapter, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes data)[] swaps, (address adapter, address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, uint256 deadline, bytes data)[] lps, bool atomic, address referrer) payable",
    ],
    signer
  );

  const lp = {
    adapter: ADAPTER,
    tokenA: WETH,
    tokenB: MRKL,
    amountADesired: amountWETH,
    amountBDesired: amountMRKL,
    amountAMin: 0,
    amountBMin: 0,
    deadline,
    data,
  };

  console.log("Calling executeBundle(sends, swaps, lps, atomic, referrer)...");
  const tx = await bundler.executeBundle(
    [],
    [],
    [lp],
    false,
    ethers.ZeroAddress,
    { value: TIP, gasLimit: 1500000 }
  );
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("LP VIA BUNDLER SUCCESS, tx:", receipt?.hash);
  console.log("WETH after:", (await weth.balanceOf(signer.address)).toString());
  console.log("MRKL after:", (await mrkl.balanceOf(signer.address)).toString());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
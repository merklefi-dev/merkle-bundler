import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER = ethers.getAddress("0x8a78c7ee80fda9169dcafd7e104cffe5551ab08f");
  const ADAPTER = ethers.getAddress("0x1a626f4c2b77e4edaf968d6af4963da85883d4c4");
  const WETH = ethers.getAddress("0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a");
  const MRKL = ethers.getAddress("0x9228f6a004e6262c1c6a750257e389a35f578f86");
  const TIP = ethers.parseEther("0.000005");

  const weth = new ethers.Contract(
    WETH,
    ["function approve(address spender, uint256 amount) returns (bool)", "function balanceOf(address) view returns (uint256)"],
    signer
  );
  const amountIn = ethers.parseEther("0.002");
  if ((await weth.balanceOf(signer.address)) < amountIn) {
    console.log("Not enough WETH for swap test, wrap first via test-lp script");
    return;
  }
  await (await weth.approve(BUNDLER, amountIn)).wait();

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeBundle((address token, address to, uint256 amount)[] sends, (address adapter, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes data)[] swaps, (address adapter, address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, uint256 deadline, bytes data)[] lps, bool atomic, address referrer) payable",
    ],
    signer
  );

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]);

  console.log("Test Swap WETH -> MRKL via Bundler...");
  try {
    const tx = await bundler.executeBundle(
      [],
      [{ adapter: ADAPTER, tokenIn: WETH, tokenOut: MRKL, amountIn, amountOutMin: 0, deadline, data: swapData }],
      [],
      false,
      ethers.ZeroAddress,
      { value: TIP, gasLimit: 1500000 }
    );
    console.log("Tx sent:", tx.hash);
    await tx.wait();
    console.log("SWAP VIA BUNDLER SUCCESS");
  } catch (e: any) {
    console.log("SWAP FAILED:", e?.reason || e?.message?.slice(0, 500));
    console.log("If swap fails, check UniswapV3Adapter.sol swap() - what does it abi.decode(data) as?");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
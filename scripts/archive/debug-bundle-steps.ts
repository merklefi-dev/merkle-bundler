import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER = ethers.getAddress("0x8a78c7eE80FdA9169DcaFd7E104cffe5551AB08F");
  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const TARGET = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");

  const saved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const NEW_ADAPTER = ethers.getAddress(saved.adapter);
  console.log("Wallet:", signer.address);
  console.log("Bundler:", BUNDLER);
  console.log("New Adapter:", NEW_ADAPTER);
  console.log("Target:", TARGET);

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function getAdapters() view returns (address[])",
      "function isAdapter(address) view returns (bool)",
      "function sendToken(address token, address to, uint256 amount, address referrer) external",
      "function swapViaAdapter(address adapter, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes data, bool atomic, address referrer) returns (uint256)",
      "function addLiquidityViaAdapter(address adapter, address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, uint256 deadline, bytes data, bool atomic, address referrer) returns (uint256, uint256, uint256)",
    ],
    signer
  );
  console.log("Bundler adapters:", await bundler.getAdapters());
  console.log("Is new adapter registered:", await bundler.isAdapter(NEW_ADAPTER));

  const weth = new ethers.Contract(
    WETH,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const data = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]);

  // Step 1: Send via Bundler - staticCall only, no real tx
  console.log("\n--- Step 1: sendToken staticCall ---");
  try {
    await bundler.sendToken.staticCall(ethers.ZeroAddress, TARGET, ethers.parseEther("0.001"), ethers.ZeroAddress);
    console.log("Send staticCall: OK");
  } catch (e: any) {
    console.log("Send staticCall FAILED:", (e?.reason || e?.message || "").slice(0, 400));
  }

  // Step 2: Swap via Bundler + New Adapter - staticCall only
  console.log("\n--- Step 2: swapViaAdapter staticCall (New Adapter) ---");
  try {
    const out = await bundler.swapViaAdapter.staticCall(
      NEW_ADAPTER, WETH, MRKL, ethers.parseEther("0.002"), 0, deadline, data, false, ethers.ZeroAddress
    );
    console.log("Swap staticCall: OK, amountOut:", out.toString());
  } catch (e: any) {
    console.log("Swap staticCall FAILED:", (e?.reason || e?.message || "").slice(0, 400));
    console.log("Full error data:", e?.data);
  }

  // Step 3: LP via Bundler + New Adapter - staticCall only
  console.log("\n--- Step 3: addLiquidityViaAdapter staticCall (New Adapter) ---");
  try {
    const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, 63060, 75120]);
    const res = await bundler.addLiquidityViaAdapter.staticCall(
      NEW_ADAPTER, WETH, MRKL, ethers.parseEther("0.005"), ethers.parseEther("5"), 0, 0, deadline, lpData, false, ethers.ZeroAddress
    );
    console.log("LP staticCall: OK, result:", res);
  } catch (e: any) {
    console.log("LP staticCall FAILED:", (e?.reason || e?.message || "").slice(0, 400));
    console.log("Full error data:", e?.data);
  }

  console.log("\nWETH:", (await weth.balanceOf(signer.address)).toString());
  console.log("MRKL:", (await mrkl.balanceOf(signer.address)).toString());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
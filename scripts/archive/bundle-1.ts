import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("First full bundle with wallet:", signer.address);

  const BUNDLER = ethers.getAddress("0x8a78c7eE80FdA9169DcaFd7E104cffe5551AB08F");
  const WETH = ethers.getAddress("0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const TARGET = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");
  const ZERO = ethers.ZeroAddress;

  // Always use newest adapter, never hardcode old adapter
  const saved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(saved.adapter);
  console.log("Using Adapter:", ADAPTER);

  // Bundle params
  const SEND_ETH = ethers.parseEther("0.001");
  const TIP = ethers.parseEther("0.000005");
  const SWAP_WETH = ethers.parseEther("0.002");
  const LP_WETH = ethers.parseEther("0.005");
  const LP_MRKL = ethers.parseEther("5");

  const weth = new ethers.Contract(
    WETH,
    [
      "function balanceOf(address) view returns (uint256)",
      "function approve(address spender, uint256 amount) returns (bool)",
      "function deposit() payable",
    ],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    ["function balanceOf(address) view returns (uint256)", "function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeBundle((address token, address to, uint256 amount)[] sends, (address adapter, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes data)[] swaps, (address adapter, address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, uint256 deadline, bytes data)[] lps, bool atomic, address referrer) payable",
      "function getAdapters() view returns (address[])",
      "function isAdapter(address) view returns (bool)",
    ],
    signer
  );

  console.log("Bundler adapters:", await bundler.getAdapters());
  console.log("Is adapter registered:", await bundler.isAdapter(ADAPTER));

  console.log("WETH before:", (await weth.balanceOf(signer.address)).toString());
  console.log("MRKL before:", (await mrkl.balanceOf(signer.address)).toString());

  // Ensure we have enough WETH for Swap + LP: 0.002 + 0.005 = 0.007
  const wethBalance = await weth.balanceOf(signer.address);
  const wethNeeded = SWAP_WETH + LP_WETH;
  if (wethBalance < wethNeeded) {
    const shortfall = wethNeeded - wethBalance;
    console.log(`Wrapping ${shortfall.toString()} ETH to WETH...`);
    const txWrap = await weth.deposit({ value: shortfall });
    await txWrap.wait();
    console.log("Wrapped, WETH now:", (await weth.balanceOf(signer.address)).toString());
  }

  // Approve Bundler for WETH + MRKL
  // Bundler pulls WETH for Swap + LP, and MRKL for LP
  console.log("Approving Bundler for WETH + MRKL...");
  await (await weth.approve(BUNDLER, wethNeeded)).wait();
  await (await mrkl.approve(BUNDLER, LP_MRKL)).wait();
  console.log("Approved");

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]);
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, 63060, 75120]);

  // Sends: Send 0.001 ETH (token = ZeroAddress means native ETH)
  const sends = [[ZERO, TARGET, SEND_ETH]];
  // Swaps: Swap 0.002 WETH -> MRKL via new adapter
  const swaps = [[ADAPTER, WETH, MRKL, SWAP_WETH, 0, deadline, swapData]];
  // LPs: LP 0.005 WETH + 5 MRKL via new adapter
  const lps = [[ADAPTER, WETH, MRKL, LP_WETH, LP_MRKL, 0, 0, deadline, lpData]];

  console.log("Calling executeBundle: 1 Send + 1 Swap + 1 LP...");
  console.log("Send 0.001 ETH to", TARGET);
  console.log("Swap 0.002 WETH -> MRKL");
  console.log("LP 0.005 WETH + 5 MRKL");
  console.log("TIP:", ethers.formatEther(TIP), "ETH");
  console.log("Value sent with executeBundle:", ethers.formatEther(SEND_ETH + TIP), "ETH");

  // CRITICAL: Send ETH value = Send amount + TIP
  // Without this, Bundler reverts with Insufficient ETH for send + TIP
  const valueToSend = SEND_ETH + TIP;
  const tx = await bundler.executeBundle(sends, swaps, lps, false, ZERO, { value: valueToSend });
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("Tx status:", receipt.status);
  console.log("Gas used:", receipt.gasUsed.toString());

  if (receipt.status !== 1) {
    throw new Error("Bundle tx failed, status 0");
  }

  console.log("WETH after:", (await weth.balanceOf(signer.address)).toString());
  console.log("MRKL after:", (await mrkl.balanceOf(signer.address)).toString());
  console.log("Full bundle SUCCESS");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
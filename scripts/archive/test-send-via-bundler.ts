import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER = ethers.getAddress("0x8a78c7ee80fda9169dcafd7e104cffe5551ab08f");
  const TARGET = ethers.getAddress("0xaaa7b67293a59c2c5440388ed7c6c2dc93a95426");
  const TIP = ethers.parseEther("0.000005");
  const sendETH = ethers.parseEther("0.001");

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeBundle((address token, address to, uint256 amount)[] sends, (address adapter, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes data)[] swaps, (address adapter, address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, uint256 deadline, bytes data)[] lps, bool atomic, address referrer) payable",
    ],
    signer
  );

  // Try 1: token = ZeroAddress for ETH
  console.log("Test Send with token = ZeroAddress...");
  try {
    const tx = await bundler.executeBundle(
      [{ token: ethers.ZeroAddress, to: TARGET, amount: sendETH }],
      [],
      [],
      false,
      ethers.ZeroAddress,
      { value: sendETH + TIP, gasLimit: 1000000 }
    );
    console.log("Tx sent:", tx.hash);
    await tx.wait();
    console.log("SEND WITH ZeroAddress SUCCESS");
    return;
  } catch (e: any) {
    console.log("SEND WITH ZeroAddress FAILED:", e?.reason || e?.message?.slice(0, 300));
  }

  // Try 2: token = WETH for ETH send (some Bundlers use WETH to mean native ETH)
  const WETH = ethers.getAddress("0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a");
  console.log("Test Send with token = WETH...");
  try {
    const tx = await bundler.executeBundle(
      [{ token: WETH, to: TARGET, amount: sendETH }],
      [],
      [],
      false,
      ethers.ZeroAddress,
      { value: sendETH + TIP, gasLimit: 1000000 }
    );
    console.log("Tx sent:", tx.hash);
    await tx.wait();
    console.log("SEND WITH WETH SUCCESS");
  } catch (e: any) {
    console.log("SEND WITH WETH FAILED:", e?.reason || e?.message?.slice(0, 300));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
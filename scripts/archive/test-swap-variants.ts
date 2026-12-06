import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER = ethers.getAddress("0x8a78c7ee80fda9169dcafd7e104cffe5551ab08f");
  const ADAPTER = ethers.getAddress("0x1a626f4c2b77e4edaf968d6af4963da85883d4c4");
  const WETH = ethers.getAddress("0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a");
  const MRKL = ethers.getAddress("0x9228f6a004e6262c1c6a750257e389a35f578f86");
  const TIP = ethers.parseEther("0.000005");

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeBundle((address token, address to, uint256 amount)[] sends, (address adapter, address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOutMin, uint256 deadline, bytes data)[] swaps, (address adapter, address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, uint256 deadline, bytes data)[] lps, bool atomic, address referrer) payable",
    ],
    signer
  );

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const amountIn = ethers.parseEther("0.002");

  const variants: { name: string; data: string }[] = [
    { name: "empty 0x", data: "0x" },
    { name: "fee only (uint24)", data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]) },
    { name: "fee + sqrtPriceLimit (uint24, uint160)", data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [3000, 0]) },
    { name: "fee + tickLower + tickUpper (like LP)", data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, 63060, 75120]) },
    { name: "fee as uint256", data: ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [3000]) },
  ];

  for (const v of variants) {
    console.log(`\nTrying: ${v.name}...`);
    try {
      await bundler.executeBundle.staticCall(
        [],
        [{ adapter: ADAPTER, tokenIn: WETH, tokenOut: MRKL, amountIn, amountOutMin: 0, deadline, data: v.data }],
        [],
        false,
        ethers.ZeroAddress,
        { value: TIP, from: signer.address }
      );
      console.log(`✅ ${v.name} - SUCCESS! This is the correct encoding`);
    } catch (e: any) {
      console.log(`❌ ${v.name} - FAILED: ${(e?.reason || e?.message || "").slice(0, 200)}`);
    }
  }
  console.log("\nDone. Use the SUCCESS variant in first-bundle-mrkl.ts");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
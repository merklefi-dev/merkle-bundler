import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const provider = connection.ethers.provider;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const QUOTER_V2 = "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B";

  const quoterAbi = [
    "function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)",
  ];

  const quoter = new ethers.Contract(QUOTER_V2, quoterAbi, provider);

  console.log("Quoting 0.01 WETH -> USDC...");
  try {
    const q = await quoter.quoteExactInputSingle.staticCall({
      tokenIn: WETH,
      tokenOut: USDC,
      amountIn: ethers.parseEther("0.01"),
      fee: 3000,
      sqrtPriceLimitX96: 0,
    });
    console.log("Quote 0.01 WETH -> USDC:", ethers.formatEther(q[0]));
    console.log("Gas estimate:", q[3].toString());
  } catch (e: any) {
    console.log("Quoter error:", e?.message?.slice(0, 800));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


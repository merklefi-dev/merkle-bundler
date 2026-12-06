import { ethers } from "ethers";

async function rawCall(to, data) {
  const res = await fetch("https://sepolia-rollup.arbitrum.io/rpc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] })
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message);
  return json.result;
}

async function main() {
  console.log("PR 1 - Step 6 v3: Find Route, Camelot return (amountOut, fee)");

  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const UNI_QUOTER = "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B";
  const uniIface = new ethers.Interface([
    "function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"
  ]);

  // Algebra Quoter: 4 param, 2 return
  const CAMELOT_QUOTER = "0xe49ef2F48539EA7498605CC1B3a242042cb5FC83";
  const camelotIface = new ethers.Interface([
    "function quoteExactInputSingle(address tokenIn, address tokenOut, uint256 amountIn, uint160 limitSqrtPrice) external returns (uint256 amountOut, uint16 fee)"
  ]);

  const amountIn = ethers.parseEther("10");
  console.log("Quoting SWAP 10 MRKL -> WETH");

  let uniOut = 0n;
  try {
    const data = uniIface.encodeFunctionData("quoteExactInputSingle", [{ tokenIn: MRKL, tokenOut: WETH, amountIn, fee: 10000, sqrtPriceLimitX96: 0 }]);
    const raw = await rawCall(UNI_QUOTER, data);
    const decoded = uniIface.decodeFunctionResult("quoteExactInputSingle", raw);
    uniOut = decoded[0];
    console.log(`Uniswap V3 fee 10000: ${ethers.formatEther(uniOut)} WETH`);
  } catch (e) {
    console.log(`Uniswap: FAILED - ${e.message.slice(0, 150)}`);
  }

  let camelotOut = 0n;
  try {
    const data = camelotIface.encodeFunctionData("quoteExactInputSingle", [MRKL, WETH, amountIn, 0]);
    const raw = await rawCall(CAMELOT_QUOTER, data);
    const decoded = camelotIface.decodeFunctionResult("quoteExactInputSingle", raw);
    camelotOut = decoded[0];
    console.log(`Camelot V3: ${ethers.formatEther(camelotOut)} WETH | Fee ${decoded[1].toString()}`);
  } catch (e) {
    console.log(`Camelot: FAILED - ${e.message.slice(0, 400)}`);
  }

  console.log("--- FIND ROUTE RESULT ---");
  if (uniOut > camelotOut && uniOut > 0n) {
    console.log(`WINNER: Uniswap V3, ${ethers.formatEther(uniOut)} WETH, pake Adapter UniswapV3`);
  } else if (camelotOut > uniOut && camelotOut > 0n) {
    console.log(`WINNER: Camelot V3, ${ethers.formatEther(camelotOut)} WETH, pake Adapter CamelotV3`);
  } else {
    console.log("DRAW / FAILED");
  }
  console.log("PR 1 Step 6 v3 done - PR 1 Find Route BERES");
}

main().catch((e) => { console.error(e); process.exit(1); });
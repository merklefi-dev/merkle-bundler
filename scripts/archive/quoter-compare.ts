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
  console.log("PR 1 - Step 4 v7: Quoter pake alamat Sepolia, bukan Mainnet");

  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const UNI_QUOTER = "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B";
  console.log("UNI_QUOTER Sepolia:", UNI_QUOTER, "len:", UNI_QUOTER.length);

  const iface = new ethers.Interface([
    "function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)"
  ]);

  const amountIn = ethers.parseEther("10");
  console.log("Quoting SWAP 10 MRKL -> WETH");

  for (const fee of [100, 500, 3000, 10000]) {
    try {
      const data = iface.encodeFunctionData("quoteExactInputSingle", [{ tokenIn: MRKL, tokenOut: WETH, amountIn, fee, sqrtPriceLimitX96: 0 }]);
      const raw = await rawCall(UNI_QUOTER, data);
      if (raw === "0x") {
        console.log(`Uniswap V3 fee ${fee}: FAILED - Pool belum ada / Quoter return 0x`);
        continue;
      }
      const decoded = iface.decodeFunctionResult("quoteExactInputSingle", raw);
      console.log(`Uniswap V3 fee ${fee}: ${ethers.formatEther(decoded[0])} WETH | Gas ${decoded[3].toString()}`);
    } catch (e) {
      console.log(`Uniswap V3 fee ${fee}: FAILED - ${e.message.slice(0, 250)}`);
    }
  }

  console.log("PR 1 Step 4 v7 done");
}

main().catch((e) => { console.error(e); process.exit(1); });
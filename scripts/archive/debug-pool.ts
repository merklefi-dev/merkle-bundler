import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const provider = connection.ethers.provider;
  const [signer] = await connection.ethers.getSigners();

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const POOL = "0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43";
  const ROUTER02 = "0x101F443B4d1b059569D643917553c771E1b9663E";

  const poolAbi = [
    "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
    "function liquidity() view returns (uint128)",
    "function token0() view returns (address)",
    "function token1() view returns (address)",
    "function fee() view returns (uint24)",
    "function tickSpacing() view returns (int24)",
  ];
  const erc20Abi = [
    "function balanceOf(address) view returns (uint256)",
    "function allowance(address owner, address spender) view returns (uint256)",
  ];

  const pool = new ethers.Contract(POOL, poolAbi, provider);
  console.log("token0:", await pool.token0());
  console.log("token1:", await pool.token1());
  console.log("fee:", await pool.fee());
  console.log("tickSpacing:", await pool.tickSpacing());
  console.log("liquidity:", (await pool.liquidity()).toString());
  const slot0 = await pool.slot0();
  console.log("sqrtPriceX96:", slot0[0].toString());
  console.log("tick:", slot0[1].toString());
  console.log("unlocked:", slot0[6]);

  const weth = new ethers.Contract(WETH, erc20Abi, provider);
  console.log("WETH balance:", ethers.formatEther(await weth.balanceOf(signer.address)));
  console.log("WETH allowance to router:", ethers.formatEther(await weth.allowance(signer.address, ROUTER02)));

  const routerAbi = [
    "function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256 amountOut)",
  ];
  const router = new ethers.Contract(ROUTER02, routerAbi, provider);
  const deadline = Math.floor(Date.now() / 1000) + 3600;
  console.log("\nTrying staticCall exactInputSingle...");
  try {
    const out = await router.exactInputSingle.staticCall({
      tokenIn: WETH,
      tokenOut: USDC,
      fee: 3000,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("0.01"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 4295128739n,
    });
    console.log("staticCall SUCCESS, amountOut:", ethers.formatEther(out));
  } catch (e: any) {
    console.log("staticCall FAILED:");
    console.log("message:", e?.message?.slice(0, 1000));
    console.log("data:", e?.data);
    console.log("reason:", e?.reason);
    console.log("errorArgs:", e?.errorArgs);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


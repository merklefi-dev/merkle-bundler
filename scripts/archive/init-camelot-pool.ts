import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("PR 1 - Step 5 v3: Initialize + Mint Camelot V3 pake globalState, wallet:", signer.address);

  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const POOL = "0x85111Ad5Eb645b814AD35B9CA5e0F9B8E263dea8";
  const NPM = "0x79EA6cB3889fe1FC7490A1C69C7861761d882D4A";

  // Algebra Pool: pake globalState, bukan slot0
  const POOL_ABI = [
    "function initialize(uint160 sqrtPriceX96) external",
    "function globalState() external view returns (uint160 price, int24 tick, uint16 feeZto, uint16 feeOtz, uint16 timepointIndex, uint8 communityFeeToken0, uint8 communityFeeToken1, bool unlocked)"
  ];
  const pool = new ethers.Contract(POOL, POOL_ABI, signer);

  const gs = await pool.globalState();
  console.log("GlobalState price:", gs[0].toString(), "tick:", gs[1].toString(), "unlocked:", gs[7]);
  if (gs[0] !== 0n) {
    console.log("Pool udah di-initialize, skip initialize");
  } else {
    const sqrtPriceX96 = BigInt("2531000000000000000000000000000");
    console.log("Initializing pool, sqrtPrice:", sqrtPriceX96.toString());
    const tx = await pool.initialize(sqrtPriceX96);
    console.log("Initialize Tx:", tx.hash);
    await tx.wait();
    console.log("Initialize done");
    const gsAfter = await pool.globalState();
    console.log("GlobalState after: price:", gsAfter[0].toString(), "tick:", gsAfter[1].toString(), "unlocked:", gsAfter[7]);
  }

  const NPM_ABI = [
    "function mint((address token0, address token1, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) external payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)"
  ];
  const npm = new ethers.Contract(NPM, NPM_ABI, signer);

  const gsNow = await pool.globalState();
  const currentTick = Number(gsNow[1]);
  console.log("Current Tick:", currentTick);
  const tickLower = Math.floor(currentTick / 60) * 60 - 600;
  const tickUpper = Math.floor(currentTick / 60) * 60 + 600;
  console.log("Mint tick range:", tickLower, "to", tickUpper);

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const mintParams = {
    token0: WETH,
    token1: MRKL,
    tickLower,
    tickUpper,
    amount0Desired: ethers.parseEther("0.005"),
    amount1Desired: ethers.parseEther("50"),
    amount0Min: 0,
    amount1Min: 0,
    recipient: signer.address,
    deadline
  };

  const tx = await npm.mint(mintParams);
  console.log("Mint Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Mint Status:", receipt?.status);
  console.log("ADD_LP Camelot V3 sukses!");
  console.log("PR 1 Step 5 v3 done");
}

main().catch((e) => { console.error(e); process.exit(1); });
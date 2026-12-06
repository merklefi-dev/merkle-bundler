import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const provider = new ethers.JsonRpcProvider(RPC);

  const POSITION_MANAGER = "0xC36442b4a46eF978da0f9d63E23bC2dC1C6eC6F8f";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const PM_ABI = [
    "function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)",
    "function ownerOf(uint256 tokenId) external view returns (address)"
  ];

  const pm = new ethers.Contract(POSITION_MANAGER, PM_ABI, provider);
  const ids = [4251n, 4250n, 4249n, 4242n, 4241n];

  for (const id of ids) {
    const owner = await pm.ownerOf(id);
    const pos = await pm.positions(id);
    console.log(`--- NFT #${id.toString()} ---`);
    console.log(`Owner: ${owner}`);
    console.log(`Fee: ${pos.fee}`);
    console.log(`Tick: ${pos.tickLower} - ${pos.tickUpper}`);
    console.log(`Liquidity: ${pos.liquidity.toString()}`);
    console.log(`Token0: ${pos.token0} ${pos.token0.toLowerCase() === WETH.toLowerCase() ? "(WETH)" : pos.token0.toLowerCase() === MRKL.toLowerCase() ? "(MRKL)" : ""}`);
    console.log(`Token1: ${pos.token1} ${pos.token1.toLowerCase() === WETH.toLowerCase() ? "(WETH)" : pos.token1.toLowerCase() === MRKL.toLowerCase() ? "(MRKL)" : ""}`);
    console.log(`Fee owed token0: ${ethers.formatEther(pos.tokensOwed0)}`);
    console.log(`Fee owed token1: ${ethers.formatEther(pos.tokensOwed1)}`);
    console.log(`Kalo liquidity-nya 0, posisi-nya udah kosong, tinggal collect fee doang`);
  }
  console.log("Check 5 NFT done");
}

main().catch((e) => { console.error(e); process.exit(1); });
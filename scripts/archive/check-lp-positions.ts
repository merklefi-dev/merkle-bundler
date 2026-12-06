import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Check LP positions for wallet:", signer.address);

  const POSITION_MANAGER = "0xC36442b4a46eF978da0f9d63E23bC2dC1C6eC6F8f"; // Uniswap V3 NonfungiblePositionManager Arbitrum Sepolia
  const BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const OLD_BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const PM_ABI = [
    "function balanceOf(address owner) external view returns (uint256)",
    "function tokenOfOwnerByIndex(address owner, uint256 index) external view returns (uint256)",
    "function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)"
  ];

  const ERC20_ABI = ["function balanceOf(address) external view returns (uint256)", "function symbol() external view returns (string)"];

  const pm = new ethers.Contract(POSITION_MANAGER, PM_ABI, signer);

  const checkOwner = async (label: string, owner: string) => {
    console.log(`--- ${label} (${owner}) ---`);
    try {
      const bal = await pm.balanceOf(owner);
      console.log("Total NFT LP:", bal.toString());
      let totalWeth = 0n;
      let totalMrkl = 0n;
      for (let i = 0n; i < bal; i++) {
        const tokenId = await pm.tokenOfOwnerByIndex(owner, i);
        const pos = await pm.positions(tokenId);
        console.log(`  NFT #${tokenId.toString()}: fee=${pos.fee} tick=${pos.tickLower} - ${pos.tickUpper} liquidity=${pos.liquidity.toString()} token0=${pos.token0} token1=${pos.token1} owed0=${ethers.formatEther(pos.tokensOwed0)} owed1=${ethers.formatEther(pos.tokensOwed1)}`);
        if (pos.token0.toLowerCase() === WETH.toLowerCase()) totalWeth += pos.tokensOwed0;
        if (pos.token1.toLowerCase() === WETH.toLowerCase()) totalWeth += pos.tokensOwed1;
        if (pos.token0.toLowerCase() === MRKL.toLowerCase()) totalMrkl += pos.tokensOwed0;
        if (pos.token1.toLowerCase() === MRKL.toLowerCase()) totalMrkl += pos.tokensOwed1;
      }
      console.log(`  Total fee owed WETH: ${ethers.formatEther(totalWeth)}`);
      console.log(`  Total fee owed MRKL: ${ethers.formatEther(totalMrkl)}`);
    } catch (e: any) {
      console.log("  Gagal cek, error:", e.message?.slice(0, 200));
    }
  };

  await checkOwner("WALLET LU", signer.address);
  await checkOwner("BUNDLER BARU", BUNDLER);
  await checkOwner("BUNDLER LAMA", OLD_BUNDLER);

  const ethBal = await signer.provider.getBalance(signer.address);
  const weth = new ethers.Contract(WETH, ERC20_ABI, signer);
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  const wethBal = await weth.balanceOf(signer.address);
  const mrklBal = await mrkl.balanceOf(signer.address);

  console.log("--- SALDO WALLET LANGSUNG ---");
  console.log("ETH:", ethers.formatEther(ethBal));
  console.log("WETH:", ethers.formatEther(wethBal));
  console.log("MRKL:", ethers.formatEther(mrklBal));
  console.log("Check LP done - kalo NFT-nya banyak, itu ETH lu yang ke-lock di LP");
}

main().catch((e) => { console.error(e); process.exit(1); });
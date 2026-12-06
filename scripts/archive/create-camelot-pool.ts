import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("PR 1 - Step 5: Create Pool MRKL-WETH di Camelot V3, wallet:", signer.address);

  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const FACTORY = "0xaA37Bea711D585478E1c04b04707cCb0f10D762a";
  const NPM = "0x79EA6cB3889fe1FC7490A1C69C7861761d882D4A";

  const FACTORY_ABI = [
    "function poolByPair(address tokenA, address tokenB) external view returns (address pool)",
    "function createPool(address tokenA, address tokenB) external returns (address pool)"
  ];
  const factory = new ethers.Contract(FACTORY, FACTORY_ABI, signer);

  const existing = await factory.poolByPair(MRKL, WETH);
  console.log("Existing Camelot V3 Pool:", existing);

  if (existing !== ethers.ZeroAddress) {
    console.log("Pool udah ada, skip createPool, langsung ADD_LP aja");
  } else {
    console.log("Creating Pool MRKL-WETH di Camelot V3...");
    const tx = await factory.createPool(MRKL, WETH);
    console.log("CreatePool Tx:", tx.hash);
    await tx.wait();
    const pool = await factory.poolByPair(MRKL, WETH);
    console.log("Pool created:", pool);
  }

  const poolAddr = await factory.poolByPair(MRKL, WETH);
  console.log("Pool Address:", poolAddr);

  // Approve MRKL + WETH ke PositionManager Camelot
  const ERC20_ABI = ["function approve(address spender, uint256 amount) external returns (bool)", "function allowance(address owner, address spender) external view returns (uint256)", "function balanceOf(address owner) external view returns (uint256)"];
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  const weth = new ethers.Contract(WETH, ERC20_ABI, signer);

  const balMrkl = await mrkl.balanceOf(signer.address);
  const balWeth = await weth.balanceOf(signer.address);
  console.log("Balance MRKL:", ethers.formatEther(balMrkl));
  console.log("Balance WETH:", ethers.formatEther(balWeth));

  const allowMrkl = await mrkl.allowance(signer.address, NPM);
  if (allowMrkl < ethers.parseEther("100")) {
    const tx = await mrkl.approve(NPM, ethers.parseEther("1000000"));
    await tx.wait();
    console.log("Approve MRKL to Camelot NPM done");
  }
  const allowWeth = await weth.allowance(signer.address, NPM);
  if (allowWeth < ethers.parseEther("0.01")) {
    const tx = await weth.approve(NPM, ethers.parseEther("100"));
    await tx.wait();
    console.log("Approve WETH to Camelot NPM done");
  }

  // ADD_LP di Camelot V3 - pake tick range lebar, biar gak out of range
  // Harga 10 MRKL = 0.00979 WETH, jadi 1 MRKL = 0.000979 WETH, tick-nya sekitar -69000
  // Pake range -80000 sampai -50000, lebar, biar aman
  const NPM_ABI = [
    "function mint((address token0, address token1, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) external payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)"
  ];
  const npm = new ethers.Contract(NPM, NPM_ABI, signer);

  const [token0, token1] = MRKL.toLowerCase() < WETH.toLowerCase() ? [MRKL, WETH] : [WETH, MRKL];
  console.log("Token0:", token0, "Token1:", token1);

  // Kalo token0 = MRKL, amount0 = 50 MRKL, amount1 = 0.005 WETH
  // Kalo token0 = WETH, kebalik
  const isMrklToken0 = token0.toLowerCase() === MRKL.toLowerCase();
  const amount0Desired = isMrklToken0 ? ethers.parseEther("50") : ethers.parseEther("0.005");
  const amount1Desired = isMrklToken0 ? ethers.parseEther("0.005") : ethers.parseEther("50");

  console.log("Minting LP Camelot V3, amount0:", ethers.formatEther(amount0Desired), "amount1:", ethers.formatEther(amount1Desired));

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const mintParams = {
    token0,
    token1,
    tickLower: -80000,
    tickUpper: -50000,
    amount0Desired,
    amount1Desired,
    amount0Min: 0,
    amount1Min: 0,
    recipient: signer.address,
    deadline
  };

  try {
    const tx = await npm.mint(mintParams);
    console.log("Mint Tx:", tx.hash);
    const receipt = await tx.wait();
    console.log("Mint Status:", receipt?.status);
    console.log("ADD_LP Camelot V3 sukses, pool-nya sekarang ada liquidity-nya");
  } catch (e) {
    console.log("Mint FAILED:", e.message.slice(0, 500));
    console.log("Kemungkinan: Pool-nya belum di-initialize (sqrtPrice-nya 0), harus initialize dulu pake harga awal");
    console.log("Kirim error-nya, gue bikinin initialize-nya");
  }

  console.log("PR 1 Step 5 done");
}

main().catch((e) => { console.error(e); process.exit(1); });
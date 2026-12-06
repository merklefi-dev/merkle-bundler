import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Testing direct SWAP with wallet:", signer.address);

  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const POOL = "0x9e3C1f2CF2810e615C307E7C19fED88b1cd23b97";

  // Cek pool liquidity + slot0
  const POOL_ABI = ["function liquidity() external view returns (uint128)", "function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)", "function token0() external view returns (address)", "function token1() external view returns (address)"];
  const pool = new ethers.Contract(POOL, POOL_ABI, ethers.provider);
  console.log("Pool token0:", await pool.token0());
  console.log("Pool token1:", await pool.token1());
  console.log("Pool liquidity:", (await pool.liquidity()).toString());
  const slot0 = await pool.slot0();
  console.log("Pool sqrtPrice:", slot0[0].toString(), "tick:", slot0[1].toString(), "unlocked:", slot0[6]);

  // Cek balance MRKL user
  const ERC20_ABI = ["function balanceOf(address) external view returns (uint256)", "function approve(address,uint256) external returns (bool)"];
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  console.log("My MRKL:", (await mrkl.balanceOf(signer.address)).toString());

  // Approve adapter
  console.log("Approving adapter...");
  const approveTx = await mrkl.approve(ADAPTER, ethers.parseEther("1"));
  await approveTx.wait();
  console.log("Approve done");

  // Try direct swap via adapter, biar keliatan revert reason asli
  const ADAPTER_ABI = ["function swap(address,address,uint256,uint256,uint256,bytes) external returns (uint256)"];
  const adapter = new ethers.Contract(ADAPTER, ADAPTER_ABI, signer);
  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const feeData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]);

  console.log("Calling adapter.swap 1 MRKL -> WETH...");
  try {
    const tx = await adapter.swap(MRKL, WETH, ethers.parseEther("1"), 0, deadline, feeData);
    console.log("Tx:", tx.hash);
    const r = await tx.wait();
    console.log("✅ Direct SWAP SUKSES, Status:", r?.status);
  } catch (e: any) {
    console.log("❌ Direct SWAP GAGAL, alasan asli:");
    console.log(e.message?.slice(0, 1000));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Testing Adapter directly with wallet:", signer.address);

  const ADAPTER = ethers.getAddress("0x1a626f4c2b77e4edaf968d6af4963da85883d4c4");
  const WETH = ethers.getAddress("0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a");
  const MRKL = ethers.getAddress("0x9228f6a004e6262c1c6a750257e389a35f578f86");

  const amountWETH = ethers.parseEther("0.005");
  const amountMRKL = ethers.parseEther("5");

  const weth = new ethers.Contract(
    WETH,
    [
      "function deposit() payable",
      "function approve(address spender, uint256 amount) returns (bool)",
      "function balanceOf(address) view returns (uint256)",
    ],
    signer
  );
  const mrkl = new ethers.Contract(
    MRKL,
    [
      "function approve(address spender, uint256 amount) returns (bool)",
      "function balanceOf(address) view returns (uint256)",
    ],
    signer
  );

  const wethBal = await weth.balanceOf(signer.address);
  const mrklBal = await mrkl.balanceOf(signer.address);
  console.log("WETH before:", wethBal.toString());
  console.log("MRKL before:", mrklBal.toString());

  // Auto-wrap ETH to WETH if balance is not enough
  if (wethBal < amountWETH) {
    const need = amountWETH - wethBal;
    console.log("WETH not enough, wrapping", need.toString(), "ETH to WETH...");
    const wrapTx = await weth.deposit({ value: need });
    await wrapTx.wait();
    console.log("Wrapped, new WETH balance:", (await weth.balanceOf(signer.address)).toString());
  }

  if (mrklBal < amountMRKL) {
    console.log("MRKL not enough, stop. MRKL balance:", mrklBal.toString());
    return;
  }

  console.log("Approving Adapter...");
  await (await weth.approve(ADAPTER, amountWETH)).wait();
  await (await mrkl.approve(ADAPTER, amountMRKL)).wait();

  const adapter = new ethers.Contract(
    ADAPTER,
    [
      "function addLiquidity(address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, uint256 deadline, bytes data)",
    ],
    signer
  );

  const deadline = Math.floor(Date.now() / 1000) + 1800;

  const data = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint24", "int24", "int24"],
    [3000, 63060, 75120]
  );

  console.log("Calling Adapter.addLiquidity with real signature...");
  const tx = await adapter.addLiquidity(
    WETH,
    MRKL,
    amountWETH,
    amountMRKL,
    0,
    0,
    deadline,
    data,
    { gasLimit: 1000000 }
  );
  console.log("Tx sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("ADAPTER DIRECT SUCCESS, tx:", receipt?.hash);
  console.log("WETH after:", (await weth.balanceOf(signer.address)).toString());
  console.log("MRKL after:", (await mrkl.balanceOf(signer.address)).toString());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
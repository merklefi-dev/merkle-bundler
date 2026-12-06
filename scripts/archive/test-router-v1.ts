import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Test Router V1, wallet:", signer.address);

  const DEX_WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const ROUTER_V1 = ethers.getAddress("0xE592427A0AEce92De3Edee1F18E0157C05861564");
  const ROUTER_V2 = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");
  const PERMIT2 = ethers.getAddress("0x000000000022D473030F116dDEE9F6B43aC78BA3");
  const FEE = 3000;

  const provider = ethers.provider;
  const codeV1 = await provider.getCode(ROUTER_V1);
  const codeV2 = await provider.getCode(ROUTER_V2);
  const codePermit2 = await provider.getCode(PERMIT2);
  console.log("Router V1 code length:", codeV1.length, codeV1 === "0x" ? "NO CODE" : "HAS CODE");
  console.log("Router V2 code length:", codeV2.length, codeV2 === "0x" ? "NO CODE" : "HAS CODE");
  console.log("Permit2 code length:", codePermit2.length, codePermit2 === "0x" ? "NO CODE" : "HAS CODE");

  const mrkl = new ethers.Contract(
    MRKL,
    ["function approve(address spender, uint256 amount) returns (bool)", "function allowance(address owner, address spender) view returns (uint256)"],
    signer
  );

  if (codeV1 !== "0x") {
    console.log("\n--- Router V1 exactInputSingle 1 MRKL -> WETH ---");
    const routerV1 = new ethers.Contract(
      ROUTER_V1,
      ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256)", "function factory() view returns (address)"],
      signer
    );
    try {
      console.log("Router V1 factory:", await routerV1.factory());
    } catch {}
    await (await mrkl.approve(ROUTER_V1, ethers.parseEther("1"))).wait();
    console.log("Allowance V1:", ethers.formatEther(await mrkl.allowance(signer.address, ROUTER_V1)));
    const deadline = Math.floor(Date.now() / 1000) + 1800;
    try {
      const out = await routerV1.exactInputSingle.staticCall({
        tokenIn: MRKL,
        tokenOut: DEX_WETH,
        fee: FEE,
        recipient: signer.address,
        deadline,
        amountIn: ethers.parseEther("1"),
        amountOutMinimum: 0,
        sqrtPriceLimitX96: 0,
      });
      console.log("PASSED V1: out =", ethers.formatEther(out), "WETH");
      console.log("Router V1 BISA, berarti adapter harus pake Router V1, bukan V2");
    } catch (e: any) {
      console.log("FAILED V1:", e.message?.slice(0, 400));
    }
  } else {
    console.log("\nRouter V1 gak ada code-nya di Arbitrum Sepolia, skip");
  }

  console.log("\n--- Router V2 + Permit2: approve MRKL -> Permit2, approve Permit2 -> Router ---");
  // Permit2 approve: token -> Permit2
  await (await mrkl.approve(PERMIT2, ethers.parseEther("1"))).wait();
  console.log("Allowance Permit2:", ethers.formatEther(await mrkl.allowance(signer.address, PERMIT2)));
  const permit2 = new ethers.Contract(
    PERMIT2,
    ["function approve(address token, address spender, uint160 amount, uint48 expiration)"],
    signer
  );
  try {
    const tx = await permit2.approve(MRKL, ROUTER_V2, ethers.parseEther("1"), Math.floor(Date.now() / 1000) + 1800);
    await tx.wait();
    console.log("Permit2 approve Router done");
  } catch (e: any) {
    console.log("Permit2 approve FAILED:", e.message?.slice(0, 300));
  }
  const routerV2 = new ethers.Contract(
    ROUTER_V2,
    ["function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) returns (uint256)"],
    signer
  );
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  try {
    const out = await routerV2.exactInputSingle.staticCall({
      tokenIn: MRKL,
      tokenOut: DEX_WETH,
      fee: FEE,
      recipient: signer.address,
      deadline,
      amountIn: ethers.parseEther("1"),
      amountOutMinimum: 0,
      sqrtPriceLimitX96: 0,
    });
    console.log("PASSED V2 + Permit2: out =", ethers.formatEther(out), "WETH");
  } catch (e: any) {
    console.log("FAILED V2 + Permit2:", e.message?.slice(0, 400));
  }

  console.log("\nTest Router V1 done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Debug factory mismatch, wallet:", signer.address);

  const FACTORY = ethers.getAddress("0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e");
  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");
  const QUOTER = ethers.getAddress("0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B");
  const POSITION_MANAGER = ethers.getAddress("0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65");
  const NEW_POOL = ethers.getAddress("0x9f53E0AC9663807cF177b13feA5ceBa40c8f8621");

  const pool = new ethers.Contract(NEW_POOL, ["function factory() view returns (address)"], signer);
  console.log("Pool factory:", await pool.factory());
  console.log("Factory we use:", FACTORY);

  const router = new ethers.Contract(ROUTER, ["function factory() view returns (address)", "function WETH9() view returns (address)"], signer);
  try {
    console.log("Router factory:", await router.factory());
  } catch (e: any) {
    console.log("Router factory() FAILED:", e.message?.slice(0, 200));
  }
  try {
    console.log("Router WETH9:", await router.WETH9());
  } catch {}

  const quoter = new ethers.Contract(QUOTER, ["function factory() view returns (address)", "function WETH9() view returns (address)"], signer);
  try {
    console.log("Quoter factory:", await quoter.factory());
  } catch (e: any) {
    console.log("Quoter factory() FAILED:", e.message?.slice(0, 200));
  }

  const pm = new ethers.Contract(
    POSITION_MANAGER,
    ["function factory() view returns (address)", "function WETH9() view returns (address)"],
    signer
  );
  try {
    console.log("PositionManager factory:", await pm.factory());
  } catch (e: any) {
    console.log("PositionManager factory() FAILED:", e.message?.slice(0, 200));
  }
  try {
    console.log("PositionManager WETH9:", await pm.WETH9());
  } catch {}

  const factory = new ethers.Contract(
    FACTORY,
    ["function owner() view returns (address)", "function feeAmountTickSpacing(uint24) view returns (int24)"],
    signer
  );
  try {
    console.log("Factory owner:", await factory.owner());
  } catch {}
  try {
    console.log("Factory tickSpacing for 10000:", (await factory.feeAmountTickSpacing(10000)).toString());
  } catch (e: any) {
    console.log("Factory feeAmountTickSpacing FAILED:", e.message?.slice(0, 200));
  }

  console.log("\nDebug factory done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
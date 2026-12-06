import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Deploying Adapter, wallet:", signer.address);

  const ROUTER = ethers.getAddress("0x101F443B4d1b059569D643917553c771E1b9663E");
  const QUOTER = ethers.getAddress("0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B");
  const POSITION_MANAGER = ethers.getAddress("0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65");

  const Factory = await ethers.getContractFactory("UniswapV3Adapter");
  const adapter = await Factory.deploy(ROUTER, QUOTER, POSITION_MANAGER);
  await adapter.waitForDeployment();
  const adapterAddress = await adapter.getAddress();
  console.log("New Adapter deployed:", adapterAddress);
  console.log("Router:", ROUTER);
  console.log("Quoter:", QUOTER);
  console.log("PositionManager:", POSITION_MANAGER);

  // Save address so register + test scripts always use the newest adapter
  fs.writeFileSync(
    "deployed-adapter.json",
    JSON.stringify({ adapter: adapterAddress, router: ROUTER, quoter: QUOTER, positionManager: POSITION_MANAGER }, null, 2)
  );
  console.log("Saved to deployed-adapter.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
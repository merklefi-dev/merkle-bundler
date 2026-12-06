import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("PR 1 - Step 3: Deploy CamelotV2 + CamelotV3, wallet:", signer.address);

  const BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  // Camelot Sepolia official addresses from docs.camelot.exchange
  const CAMELOT_ROUTER = "0x171B925C51565F5D2a7d8C494ba3188D304EFD93";
  const CAMELOT_V3_QUOTER = "0xe49ef2F48539EA7498605CC1B3a242042cb5FC83";
  const CAMELOT_V3_PM = "0x79EA6cB3889fe1FC7490A1C69C7861761d882D4A";

  console.log("Deploying CamelotV2Adapter, router:", CAMELOT_ROUTER);
  const V2 = await ethers.getContractFactory("CamelotV2Adapter");
  const v2 = await V2.deploy(CAMELOT_ROUTER);
  await v2.waitForDeployment();
  const v2Addr = await v2.getAddress();
  console.log("CamelotV2Adapter deployed:", v2Addr);

  const tx1 = await bundler.addAdapter(v2Addr, "CamelotV2");
  console.log("AddAdapter CamelotV2 Tx:", tx1.hash);
  await tx1.wait();
  console.log("AddAdapter CamelotV2 done");

  console.log("Deploying CamelotV3Adapter, router + quoter + PM...");
  const V3 = await ethers.getContractFactory("CamelotV3Adapter");
  const v3 = await V3.deploy(CAMELOT_ROUTER, CAMELOT_V3_QUOTER, CAMELOT_V3_PM);
  await v3.waitForDeployment();
  const v3Addr = await v3.getAddress();
  console.log("CamelotV3Adapter deployed:", v3Addr);

  const tx2 = await bundler.addAdapter(v3Addr, "CamelotV3");
  console.log("AddAdapter CamelotV3 Tx:", tx2.hash);
  await tx2.wait();
  console.log("AddAdapter CamelotV3 done");

  const count = await bundler.getAdapterCount();
  console.log("New Adapter Count:", count.toString(), "(harusnya 4: UniswapV3 + SushiV3-Test + CamelotV2 + CamelotV3)");
  console.log("PR 1 Step 3 done");
}

main().catch((e) => { console.error(e); process.exit(1); });
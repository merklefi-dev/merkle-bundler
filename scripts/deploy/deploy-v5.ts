import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const MIN_TIP = ethers.parseEther("0.000001");
  const ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";

  console.log("Deploying MerkleBundlerV5...");
  const Factory = await connection.ethers.getContractFactory("MerkleBundlerV5");
  const bundler = await Factory.deploy(WETH, TREASURY, MIN_TIP);
  await bundler.waitForDeployment();
  const addr = await bundler.getAddress();
  console.log("MerkleBundlerV5 deployed:", addr);

  console.log("Adding adapter UniswapV3...");
  const tx = await bundler.addAdapter(ADAPTER, "UniswapV3");
  await tx.wait();
  console.log("Adapter added:", tx.hash);

  const [minTip, baseTip, perActionTip, gasShare] = await bundler.getTipConfig();
  console.log("minTip:", ethers.formatEther(minTip));
  console.log("baseTip:", ethers.formatEther(baseTip));
  console.log("perActionTip:", ethers.formatEther(perActionTip));
  console.log("gasShareBps:", gasShare.toString());
  console.log("\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


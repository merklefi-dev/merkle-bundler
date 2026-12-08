import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const ENTRY_POINT = ethers.getAddress("0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789");
  const USDC = ethers.getAddress("0xe323ABa063199b4F7fa29c981De1e37557ac634F");
  const ETH_USD_ORACLE = ethers.getAddress("0xA2f0Da16fDFAF5877Fda2A8605d484D8CDA752C7");
  const TREASURY = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");

  console.log("Deploying MerklePaymaster V2...");
  const Factory = await connection.ethers.getContractFactory("MerklePaymaster");
  const paymaster = await Factory.deploy(ENTRY_POINT, USDC, ETH_USD_ORACLE, TREASURY);
  await paymaster.waitForDeployment();
  const addr = await paymaster.getAddress();
  console.log("MerklePaymaster V2 deployed:", addr);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


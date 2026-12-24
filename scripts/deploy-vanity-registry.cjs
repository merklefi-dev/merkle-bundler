const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const ETH_USD_PRICE = 2500n * 100000000n;

  const Registry = await hre.ethers.getContractFactory("MerkleVanityRegistry");
  const registry = await Registry.deploy(USDC, ETH_USD_PRICE);
  await registry.waitForDeployment();

  const address = await registry.getAddress();
  console.log("MerkleVanityRegistry:", address);

  const tx = await registry.setOperator(deployer.address);
  await tx.wait();
  console.log("Operator set to deployer for testnet:", deployer.address);

  for (const tier of [5, 6, 7, 8]) {
    console.log("Tier", tier, "price USD:", (await registry.priceUsd(tier)).toString());
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();

  const BUNDLER_V4 = "0x897384f83db3931227a4f58B1846F565F0518C56";
  const TREASURY_EXPECTED = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";

  const abi = [
    "function minTip() view returns (uint256)",
    "function baseTip() view returns (uint256)",
    "function perActionTip() view returns (uint256)",
    "function gasShareBps() view returns (uint256)",
    "function treasury() view returns (address)",
    "function getTipConfig() view returns (uint256, uint256, uint256, uint256)",
  ];
  const bundler = new ethers.Contract(BUNDLER_V4, abi, signer);

  const [minTip, baseTip, perActionTip, gasShare] = await bundler.getTipConfig();
  const treasury = await bundler.treasury();

  console.log("Bundler:", BUNDLER_V4);
  console.log("Treasury di kontrak:", treasury);
  console.log("Expected Treasury:", TREASURY_EXPECTED);
  console.log("Sama?", treasury.toLowerCase() === TREASURY_EXPECTED.toLowerCase());
  console.log("\nminTip:", ethers.formatEther(minTip), "ETH");
  console.log("baseTip:", ethers.formatEther(baseTip), "ETH");
  console.log("perActionTip:", ethers.formatEther(perActionTip), "ETH");
  console.log("gasShareBps:", gasShare.toString());

  const balTreasury = await connection.ethers.provider.getBalance(treasury);
  console.log("\nBalance ETH treasury di kontrak:", ethers.formatEther(balTreasury), "ETH");

  const balExpected = await connection.ethers.provider.getBalance(TREASURY_EXPECTED);
  console.log("Expected Treasury ETH Balance:", ethers.formatEther(balExpected), "ETH");

  console.log("\nIf minTip is 0, deploy passed 0, TIP was never deducted.");
  console.log("If treasury differs, TIP went to another address.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


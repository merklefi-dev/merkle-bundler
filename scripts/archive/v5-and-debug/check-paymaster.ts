import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const PAYMASTER = "0x055786177606050C91E9AD543Ae74fb66ef950c7";
  const paymaster = new ethers.Contract(PAYMASTER, [
    "function entryPoint() view returns (address)",
    "function paused() view returns (bool)",
    "function usdc() view returns (address)",
    "function treasury() view returns (address)",
    "function maxCostUsdc() view returns (uint256)",
    "function dailyLimitUsdc() view returns (uint256)",
    "function spentTodayUsdc() view returns (uint256)",
    "function owner() view returns (address)"
  ], signer);
  console.log("entryPoint:", await paymaster.entryPoint());
  console.log("paused:", await paymaster.paused());
  console.log("usdc:", await paymaster.usdc());
  console.log("treasury:", await paymaster.treasury());
  console.log("maxCostUsdc:", ethers.formatEther(await paymaster.maxCostUsdc()));
  console.log("dailyLimitUsdc:", ethers.formatEther(await paymaster.dailyLimitUsdc()));
  console.log("spentTodayUsdc:", ethers.formatEther(await paymaster.spentTodayUsdc()));
  console.log("owner:", await paymaster.owner());
  console.log("Expected entryPoint v0.6: 0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
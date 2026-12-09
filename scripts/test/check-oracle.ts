import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();

  const ORACLE = "0xA2f0Da16fDFAF5877Fda2A8605d484D8CDA752C7";
  const PAYMASTER = "0x055786177606050C91E9AD543Ae74fb66ef950c7";

  const oracleAbi = [
    "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
    "function decimals() view returns (uint8)"
  ];
  const oracle = new ethers.Contract(ORACLE, oracleAbi, signer);
  const [, price, , ,] = await oracle.latestRoundData();
  const dec = await oracle.decimals();
  console.log("Oracle price raw:", price.toString());
  console.log("Oracle decimals:", dec.toString());
  console.log("Oracle price USD:", Number(price) / 10 ** Number(dec));

  const paymasterAbi = [
    "function ethUsdOracle() view returns (address)",
    "function getEthPriceUsd() view returns (uint256)",
    "function estimateUsdcCost(uint256 gasCostEth) view returns (uint256 usdcCost, uint256 markup)"
  ];
  const paymaster = new ethers.Contract(PAYMASTER, paymasterAbi, signer);
  console.log("Paymaster oracle:", await paymaster.ethUsdOracle());
  console.log("Paymaster getEthPriceUsd:", (await paymaster.getEthPriceUsd()).toString());
  const [cost, markup] = await paymaster.estimateUsdcCost(ethers.parseEther("0.0001"));
  console.log("Cost for 0.0001 ETH gas:", ethers.formatEther(cost), "USDC, markup:", ethers.formatEther(markup));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
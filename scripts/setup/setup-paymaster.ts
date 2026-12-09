import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();

  const PAYMASTER = ethers.getAddress("0x055786177606050C91E9AD543Ae74fb66ef950c7");

  const paymaster = new ethers.Contract(PAYMASTER, [
    "function deposit() payable",
    "function setSponsored(address,bool)",
    "function setKeeperBot(address)",
    "function estimateUsdcCost(uint256) view returns (uint256,uint256)",
    "function getEthPriceUsd() view returns (uint256)",
    "function getDeposit() view returns (uint256)",
    "function getUsdcBalance() view returns (uint256)",
  ], signer);

  const ethPrice = await paymaster.getEthPriceUsd();
  console.log("ETH Price USD:", ethers.formatUnits(ethPrice, 18));

  const gasCost = ethers.parseEther("0.0001");
  const [cost, markup] = await paymaster.estimateUsdcCost(gasCost);
  console.log("Estimated Cost:", ethers.formatUnits(cost, 18), "Markup:", ethers.formatUnits(markup, 18));

  const tx1 = await paymaster.deposit({ value: ethers.parseEther("0.004") });
  await tx1.wait();
  console.log("Deposit:", tx1.hash);
  console.log("Paymaster Deposit:", ethers.formatEther(await paymaster.getDeposit()), "ETH");

  const tx2 = await paymaster.setSponsored(signer.address, true);
  await tx2.wait();
  console.log("Set Sponsored:", tx2.hash);

  const tx3 = await paymaster.setKeeperBot(signer.address);
  await tx3.wait();
  console.log("Set Keeper:", tx3.hash);

  console.log("Paymaster USDC Balance:", ethers.formatUnits(await paymaster.getUsdcBalance(), 18));
}

main().catch((e) => { console.error(e); process.exit(1); });


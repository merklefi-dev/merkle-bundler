import { network } from "hardhat";

const ENTRY_POINT = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
const PREVIOUS_PAYMASTER = "0xdb1ed3c50f52D4248Df2839AD6a33fE97Fa43735";
const BUNDLER = "0x651dC64435a64F9e9E59A9a2aFA140C4A2B05565";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [deployer] = await ethers.getSigners();
  console.log("deployer", deployer.address);

  const chain = await ethers.provider.getNetwork();
  console.log("chainId", chain.chainId.toString());
  if (chain.chainId !== 421614n) {
    throw new Error("Wrong network, expected Arbitrum Sepolia 421614");
  }

  const previous = await ethers.getContractAt(
    [
      "function ethUsdOracle() view returns (address)",
      "function treasury() view returns (address)",
    ],
    PREVIOUS_PAYMASTER
  );
  const oracle = await previous.ethUsdOracle();
  const treasury = await previous.treasury();
  console.log("oracle", oracle);
  console.log("treasury", treasury);

  const factory = await ethers.getContractFactory("MerklePaymaster");
  const paymaster = await factory.deploy(
    ENTRY_POINT,
    USDC,
    oracle,
    treasury,
    BUNDLER
  );
  await paymaster.waitForDeployment();
  const address = await paymaster.getAddress();
  console.log("MerklePaymaster", address);
  console.log("markupBps", (await paymaster.markupBps()).toString());
  console.log("usdcDecimals", (await paymaster.usdcDecimals()).toString());
  console.log("ethPriceUsd", ethers.formatEther(await paymaster.getEthPriceUsd()));

  const depositTx = await paymaster.deposit({ value: ethers.parseEther("0.005") });
  await depositTx.wait();
  console.log("entryPointDeposit", ethers.formatEther(await paymaster.getDeposit()));

  const fundTx = await deployer.sendTransaction({
    to: address,
    value: ethers.parseEther("0.002"),
  });
  await fundTx.wait();
  console.log("contractEthBalance", ethers.formatEther(await ethers.provider.getBalance(address)));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

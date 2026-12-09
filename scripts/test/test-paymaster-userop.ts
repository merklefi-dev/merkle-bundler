import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  console.log("Signer:", signer.address);

  const PAYMASTER = "0x055786177606050C91E9AD543Ae74fb66ef950c7";
  const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";

  const entrypointAbi = [
    "function getDepositInfo(address account) view returns (uint256 deposit, bool staked, uint112 stake, uint32 unstakeDelaySec, uint48 withdrawTime)"
  ];
  const entrypoint = new ethers.Contract(ENTRYPOINT, entrypointAbi, signer);
  const deposit = await entrypoint.getDepositInfo(PAYMASTER);
  console.log("EntryPoint deposit:", ethers.formatEther(deposit.deposit), "ETH");
  console.log("Staked:", deposit.staked, "Stake:", ethers.formatEther(deposit.stake));

  const erc20Abi = [
    "function balanceOf(address account) view returns (uint256)",
    "function decimals() view returns (uint8)"
  ];
  const usdc = new ethers.Contract(USDC, erc20Abi, signer);
  const usdcBal = await usdc.balanceOf(PAYMASTER);
  const decimals = await usdc.decimals();
  console.log("Paymaster USDC balance:", ethers.formatUnits(usdcBal, decimals), "USDC");
  console.log("Paymaster USDC decimals:", decimals);

  const paymasterAbi = [
    "function markupBps() view returns (uint256)",
    "function treasury() view returns (address)"
  ];
  const paymaster = new ethers.Contract(PAYMASTER, paymasterAbi, signer);
  try {
    const markup = await paymaster.markupBps();
    console.log("Markup bps:", markup.toString());
  } catch {
    console.log("markupBps not found, check contract");
  }

  try {
    const treasury = await paymaster.treasury();
    console.log("Treasury:", treasury);
  } catch {
    console.log("treasury not found");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
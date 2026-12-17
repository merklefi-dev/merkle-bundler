import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const OLD_SMART = "0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const account = new ethers.Contract(OLD_SMART, [
    "function owner() view returns (address)",
    "function execute(address dest, uint256 value, bytes calldata func) external",
  ], signer);
  console.log("Owner:", await account.owner());
  console.log("Signer:", signer.address);
  const ethBal = await ethers.provider.getBalance(OLD_SMART);
  console.log("ETH:", ethers.formatEther(ethBal));
  const usdc = new ethers.Contract(USDC, ["function balanceOf(address) view returns (uint256)", "function transfer(address,uint256) returns (bool)"], signer);
  const usdcBal = await usdc.balanceOf(OLD_SMART);
  console.log("USDC:", ethers.formatUnits(usdcBal, 18));
  if (usdcBal > 0n) {
    const data = usdc.interface.encodeFunctionData("transfer", [signer.address, usdcBal]);
    const tx = await account.execute(USDC, 0, data);
    await tx.wait();
    console.log("USDC rescue tx:", tx.hash);
  }
  if (ethBal > 0n) {
    const tx = await account.execute(signer.address, ethBal, "0x");
    await tx.wait();
    console.log("ETH rescue tx:", tx.hash);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

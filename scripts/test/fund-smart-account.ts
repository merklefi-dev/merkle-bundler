import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();

  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const SMART = "0xfB855dFCE6B45f7A5e76243bB7cbF16f8b1d3AFc";

  const erc20Abi = [
    "function balanceOf(address) view returns (uint256)",
    "function transfer(address,uint256) returns (bool)",
    "function decimals() view returns (uint8)"
  ];
  const usdc = new ethers.Contract(USDC, erc20Abi, signer);
  const decimals = await usdc.decimals();
  console.log("Decimals:", decimals);

  const before = await usdc.balanceOf(SMART);
  console.log("Smart Account USDC before:", ethers.formatUnits(before, decimals));

  const tx = await usdc.transfer(SMART, ethers.parseUnits("5", decimals));
  await tx.wait();
  console.log("Fund tx:", tx.hash);

  const after = await usdc.balanceOf(SMART);
  console.log("Smart Account USDC after:", ethers.formatUnits(after, decimals));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
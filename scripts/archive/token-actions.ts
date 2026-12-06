import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Token actions, wallet:", signer.address);

  const TOKEN = "0xDc171E78b7AA3CAAa92E8e5C196A373ACD9aa955";
  const token = await ethers.getContractAt("MerkleToken", TOKEN);

  const decimals = await token.decimals();

  const balBefore = await token.balanceOf(signer.address);
  console.log("Balance before:", ethers.formatUnits(balBefore, decimals));

  const mintTx = await token.mint(signer.address, ethers.parseUnits("1000", decimals));
  console.log("Mint tx:", mintTx.hash);
  await mintTx.wait();
  const balAfterMint = await token.balanceOf(signer.address);
  console.log("Balance after mint +1000:", ethers.formatUnits(balAfterMint, decimals));

  const to = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const transferTx = await token.transfer(to, ethers.parseUnits("100", decimals));
  console.log("Transfer tx:", transferTx.hash);
  await transferTx.wait();
  const balAfterTransfer = await token.balanceOf(signer.address);
  const toBal = await token.balanceOf(to);
  console.log("My balance after transfer -100:", ethers.formatUnits(balAfterTransfer, decimals));
  console.log("Treasury balance:", ethers.formatUnits(toBal, decimals));

  const burnTx = await token.burn(ethers.parseUnits("10", decimals));
  console.log("Burn tx:", burnTx.hash);
  await burnTx.wait();
  const balAfterBurn = await token.balanceOf(signer.address);
  const supplyAfterBurn = await token.totalSupply();
  console.log("Balance after burn -10:", ethers.formatUnits(balAfterBurn, decimals));
  console.log("TotalSupply after burn:", ethers.formatUnits(supplyAfterBurn, decimals));

  console.log("Token actions done");
}

main().catch((e) => { console.error(e); process.exit(1); });
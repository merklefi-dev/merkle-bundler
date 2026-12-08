import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Create token, wallet:", signer.address);

  const FACTORY = "0xbe223E7A3A1C697A928B0D04fD807EBEd40aBD2E";
  const factory = await ethers.getContractAt("MerkleTokenFactory", FACTORY);

  const NAME = "Test MRKL";
  const SYMBOL = "TMRKL";
  const SUPPLY = 1000000;
  const DECIMALS = 18;

  const tx = await factory.createToken(NAME, SYMBOL, SUPPLY, DECIMALS);
  console.log("createToken tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt?.status);

  const tokens = await factory.getTokensByCreator(signer.address);
  console.log("My tokens:", tokens.length);
  const tokenAddress = tokens[tokens.length - 1];
  console.log("New Token:", tokenAddress);

  const token = await ethers.getContractAt("MerkleToken", tokenAddress);
  const name = await token.name();
  const symbol = await token.symbol();
  const decimals = await token.decimals();
  const totalSupply = await token.totalSupply();
  const balance = await token.balanceOf(signer.address);
  const owner = await token.owner();
  console.log("Name:", name);
  console.log("Symbol:", symbol);
  console.log("Decimals:", decimals.toString());
  console.log("TotalSupply:", ethers.formatUnits(totalSupply, decimals));
  console.log("My balance:", ethers.formatUnits(balance, decimals));
  console.log("Owner:", owner);
  console.log("Owner match:", owner.toLowerCase() === signer.address.toLowerCase());

  console.log("Create token done");
}

main().catch((e) => { console.error(e); process.exit(1); });



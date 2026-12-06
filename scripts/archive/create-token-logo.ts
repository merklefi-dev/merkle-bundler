import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Create token with Logo + Fixed, wallet:", signer.address);

  const FACTORY = "0x239B3a9FD1082A05825D12767213cAa7893cCf4a";
  const factory = await ethers.getContractAt("MerkleTokenFactory", FACTORY);

  const NAME = "Logo Test";
  const SYMBOL = "LGT";
  const SUPPLY = 500000;
  const DECIMALS = 18;
  const MINTABLE = false;
  const LOGO = "ipfs://QmTestLogo123";

  const tx = await factory.createToken(NAME, SYMBOL, SUPPLY, DECIMALS, MINTABLE, LOGO);
  console.log("createToken tx:", tx.hash);
  await tx.wait();

  const tokens = await factory.getTokensByCreator(signer.address);
  const tokenAddress = tokens[tokens.length - 1];
  console.log("New Token:", tokenAddress);

  const token = await ethers.getContractAt("MerkleToken", tokenAddress);
  console.log("Name:", await token.name());
  console.log("Symbol:", await token.symbol());
  console.log("Mintable:", await token.mintable());
  console.log("LogoURI:", await token.logoURI());
  console.log("TotalSupply:", ethers.formatUnits(await token.totalSupply(), DECIMALS));

  console.log("Test mint on Fixed token, harusnya revert:");
  try {
    const mintTx = await token.mint(signer.address, ethers.parseUnits("100", DECIMALS));
    await mintTx.wait();
    console.log("WADUH, mint sukses, padahal harusnya Fixed, gagal!");
  } catch (e: any) {
    console.log("Mint revert as expected:", e.message.slice(0, 200));
  }

  console.log("Test setLogo:");
  const setTx = await token.setLogo("ipfs://QmNewLogo456");
  await setTx.wait();
  console.log("Logo after setLogo:", await token.logoURI());

  console.log("Create token logo done");
}

main().catch((e) => { console.error(e); process.exit(1); });
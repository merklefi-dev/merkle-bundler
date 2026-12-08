import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const FACTORY = "0xC2F679445aa4d950959455B36a490872A4Dbd0d7";

  const factory = new ethers.Contract(
    FACTORY,
    [
      "function createToken(string name, string symbol, uint256 initialSupply, uint8 decimals_, bool mintable, string logoURI) payable returns (address)",
      "function creationFee() view returns (uint256)",
      "function getTokenCount() view returns (uint256)",
      "function getAllTokens() view returns (address[])",
    ],
    signer
  );

  const fee = await factory.creationFee();
  console.log("Factory fee:", ethers.formatEther(fee));
  console.log("TokenCount before:", (await factory.getTokenCount()).toString());

  // CREATE COIN - param lengkap 6 biji
  // name, symbol, supply, decimals, mintable, logoURI
  const tx = await factory.createToken(
    "Merkle Test Coin",
    "MTC",
    ethers.parseUnits("1000000", 18),
    18,
    false,
    "",
    { value: fee }
  );
  console.log("CREATE_TOKEN Tx:", tx.hash);
  const rc = await tx.wait();
  console.log("Status:", rc?.status);

  const count = await factory.getTokenCount();
  console.log("TokenCount after:", count.toString());
  const all = await factory.getAllTokens();
  console.log("New Token:", all[all.length - 1]);
  console.log("\nDone. Copy Tx + New Token address to DEPLOYMENTS.md");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
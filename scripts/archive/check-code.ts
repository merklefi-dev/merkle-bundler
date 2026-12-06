import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");

  // Kandidat WETH Sepolia dari Arbiscan
  const candidates = [
    "0x429ba8eafc00faffc9c6ab659bd545c600d14a8b",
    "0xca5af6cac797d2f6767dbf3c4a6f505d1dc88331",
    "0xa80d2f625ce88f4ac5c2705c3ebcda14abce350e",
    "0xf75235d32b6fc87fcf82a1fd44efd31453b88f4c",
    "0x6eae3676f1124d7201c541950f633e3766d056da",
    "0x75faf114eafb1bdbe2f0316df893fd58ce46aa4d", // USDC bener buat pembanding
  ];

  for (const addr of candidates) {
    const code = await ethers.provider.getCode(addr);
    if (code === "0x") {
      console.log(addr, "-> KOSONG");
      continue;
    }
    try {
      const token = new ethers.Contract(
        addr,
        ["function name() view returns (string)", "function symbol() view returns (string)", "function decimals() view returns (uint8)"],
        ethers.provider
      );
      console.log(addr, "->", await token.name(), await token.symbol(), "decimals:", await token.decimals());
    } catch (e) {
      console.log(addr, "-> ADA CODE tapi bukan ERC20");
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
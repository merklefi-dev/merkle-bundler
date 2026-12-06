import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  const TK = "0x157be6124F94d7c76Afca912DA10E32AFdE67152";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
  const tk = new ethers.Contract(TK, ["function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)"], signer);
  const weth = new ethers.Contract(WETH, ["function balanceOf(address) view returns (uint256)"], signer);
  const factory = new ethers.Contract(FACTORY, ["function getPool(address,address,uint24) view returns (address)"], signer);
  console.log("TK balance:", ethers.formatEther(await tk.balanceOf(signer.address)));
  console.log("WETH balance:", ethers.formatEther(await weth.balanceOf(signer.address)));
  console.log("TK decimals:", await tk.decimals());
  console.log("Pool TK-WETH fee 3000:", await factory.getPool(TK, WETH, 3000));
  console.log("Pool TK-WETH fee 10000:", await factory.getPool(TK, WETH, 10000));
}

main().catch((e) => { console.error(e); process.exit(1); });
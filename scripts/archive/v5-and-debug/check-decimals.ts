import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;

  const tokens = {
    WETH: "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a",
    USDC: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
    NVDAx: "0x0F19989b827Bc031e68ac5D06642BfB118800EFA",
  };

  for (const [name, addr] of Object.entries(tokens)) {
    const c = new ethers.Contract(addr, ["function decimals() view returns (uint8)", "function symbol() view returns (string)"], connection.ethers.provider);
    console.log(name, await c.symbol(), "decimals:", await c.decimals());
  }
}

main().catch((e) => { console.error(e); process.exit(1); });


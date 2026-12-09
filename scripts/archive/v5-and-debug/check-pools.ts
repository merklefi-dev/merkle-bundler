import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;

  const FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";

  const factory = new ethers.Contract(FACTORY, ["function getPool(address,address,uint24) view returns (address)"], connection.ethers.provider);

  for (const fee of [100, 500, 3000, 10000]) {
    const wethUsdc = await factory.getPool(WETH, USDC, fee);
    const nvdaUsdc = await factory.getPool(NVDAx, USDC, fee);
    console.log(`fee ${fee} | WETH/USDC: ${wethUsdc} | NVDAx/USDC: ${nvdaUsdc}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });


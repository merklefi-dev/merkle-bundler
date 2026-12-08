import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Create pool TMRKL-WETH, wallet:", signer.address);

  const FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
  const TMRKL = "0xDc171E78b7AA3CAAa92E8e5C196A373ACD9aa955";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const FEE = 10000;

  const factoryAbi = ["function getPool(address,address,uint24) view returns (address)", "function createPool(address,address,uint24) returns (address)"];
  const poolAbi = ["function initialize(uint160)"];

  const factory = new ethers.Contract(FACTORY, factoryAbi, signer);

  const existing = await factory.getPool(TMRKL, WETH, FEE);
  console.log("Existing pool:", existing);
  if (existing !== ethers.ZeroAddress) {
    console.log("Pool already exists, skip create, proceed to ADD_LP");
    return;
  }

  const tx = await factory.createPool(TMRKL, WETH, FEE);
  console.log("createPool tx:", tx.hash);
  await tx.wait();

  const pool = await factory.getPool(TMRKL, WETH, FEE);
  console.log("New Pool:", pool);

  const sqrtPrice = BigInt(Math.floor(Math.sqrt(100000) * 2 ** 96));
  console.log("sqrtPriceX96:", sqrtPrice.toString());

  const poolContract = new ethers.Contract(pool, poolAbi, signer);
  const initTx = await poolContract.initialize(sqrtPrice);
  console.log("initialize tx:", initTx.hash);
  await initTx.wait();
  console.log("Pool created + initialized, ready for ADD_LP");
}

main().catch((e) => { console.error(e); process.exit(1); });



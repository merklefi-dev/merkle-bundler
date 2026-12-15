import "dotenv/config";
import { ethers } from "ethers";
import { executeBundle, ACTIONS } from "../dist/index.js";

const RPC = process.env.RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY;
const WETH = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const signer = new ethers.Wallet(PRIVATE_KEY, provider);
  const owner = await signer.getAddress();
  const deadline = Math.floor(Date.now() / 1000) + 3600;

  const tokenName = "MyToken";
  const tokenSymbol = "MTK";
  const totalSupply = ethers.parseUnits("1000000", 18);

  const createTokenData = ethers.AbiCoder.defaultAbiCoder().encode(
    ["string", "string", "uint8", "uint256", "address", "address"],
    [tokenName, tokenSymbol, 18, totalSupply, owner, owner]
  );

  const createPoolData = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint24", "uint160"],
    [3000, "79228162514264337593543950336"]
  );

  const result = await executeBundle(signer, [
    {
      actionType: ACTIONS.CREATE_TOKEN,
      tokenA: ethers.ZeroAddress,
      amountA: totalSupply,
      data: createTokenData,
      deadline,
    },
    {
      actionType: ACTIONS.CREATE_POOL,
      tokenA: ethers.ZeroAddress,
      tokenB: WETH,
      data: createPoolData,
      deadline,
    },
  ], { atomic: true });

  console.log("TX:", result.txHash);
  console.log("Atomic:", result.atomic);
  console.log("Success:", result.successes);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
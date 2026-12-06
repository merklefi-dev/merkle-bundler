import { ethers } from "ethers";

async function main() {
  const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
  const POSITION_MANAGER = "0x6b2937bde17889edcf8fbd8de31c3c2a70bc4d65";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aaf0d0a13dc1b1f1f76460503a";

  const PM_ABI = [
    "function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)",
    "function ownerOf(uint256 tokenId) external view returns (address)"
  ];

  const iface = new ethers.Interface(PM_ABI);

  async function ethCall(to, data) {
    const res = await fetch(RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] })
    });
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    return json.result;
  }

  const ids = [4251n, 4250n, 4249n, 4242n, 4241n];

  for (const id of ids) {
    const ownerData = await ethCall(POSITION_MANAGER, iface.encodeFunctionData("ownerOf", [id]));
    const [owner] = iface.decodeFunctionResult("ownerOf", ownerData);
    const posData = await ethCall(POSITION_MANAGER, iface.encodeFunctionData("positions", [id]));
    const decoded = iface.decodeFunctionResult("positions", posData);
    const nonce = decoded[0];
    const operator = decoded[1];
    const token0 = decoded[2];
    const token1 = decoded[3];
    const fee = decoded[4];
    const tickLower = decoded[5];
    const tickUpper = decoded[6];
    const liquidity = decoded[7];
    const tokensOwed0 = decoded[10];
    const tokensOwed1 = decoded[11];
    console.log(`--- NFT #${id.toString()} ---`);
    console.log(`Owner: ${owner}`);
    console.log(`Nonce: ${nonce.toString()}`);
    console.log(`Operator: ${operator}`);
    console.log(`Fee: ${fee}`);
    console.log(`Tick: ${tickLower} - ${tickUpper}`);
    console.log(`Liquidity: ${liquidity.toString()}`);
    console.log(`Token0: ${token0} ${token0.toLowerCase() === WETH ? "(WETH)" : token0.toLowerCase() === MRKL ? "(MRKL)" : ""}`);
    console.log(`Token1: ${token1} ${token1.toLowerCase() === WETH ? "(WETH)" : token1.toLowerCase() === MRKL ? "(MRKL)" : ""}`);
    console.log(`Fee owed token0: ${ethers.formatEther(tokensOwed0)}`);
    console.log(`Fee owed token1: ${ethers.formatEther(tokensOwed1)}`);
  }
  console.log("Check 5 NFT done");
}

main().catch((e) => { console.error(e); process.exit(1); });
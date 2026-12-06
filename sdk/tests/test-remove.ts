import "dotenv/config";
import { ethers } from "ethers";
import { BUNDLER_V4, ADAPTERS, ACTIONS, WETH } from "../constants";

async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  const TK = "0x157be6124F94d7c76Afca912DA10E32AFdE67152";
  const bundler = new ethers.Contract(BUNDLER_V4, ["function executeActionsWithTip(tuple(uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address tokenOut, uint256 tip) payable"], signer);
  const adapter = new ethers.Contract(ADAPTERS.UniswapV3, ["function lastMintedTokenId() view returns (uint256)", "function positionManager() view returns (address)"], provider);
  const pmAddress = await adapter.positionManager();
  console.log("PositionManager:", pmAddress);
  const pm = new ethers.Contract(pmAddress, ["function positions(uint256 tokenId) view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)"], provider);
  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const tip = ethers.parseEther("0.000001");

  console.log("=== TAHAP 1: ADD_LP pake Bundler baru ===");
  const tkC = new ethers.Contract(TK, ["function approve(address spender, uint256 amount) returns (bool)"], signer);
  const wethC = new ethers.Contract(WETH, ["function approve(address spender, uint256 amount) returns (bool)"], signer);
  await (await tkC.approve(BUNDLER_V4, ethers.parseEther("0.01"))).wait();
  await (await wethC.approve(BUNDLER_V4, ethers.parseEther("0.01"))).wait();
  const addData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, -600, 600]);
  const addActions = [
    { actionType: ACTIONS.PULL, adapter: ethers.ZeroAddress, tokenA: TK, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: ethers.parseEther("0.005"), amountB: 0n, deadline, data: "0x" },
    { actionType: ACTIONS.PULL, adapter: ethers.ZeroAddress, tokenA: WETH, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: ethers.parseEther("0.005"), amountB: 0n, deadline, data: "0x" },
    { actionType: ACTIONS.ADD_LIQUIDITY, adapter: ADAPTERS.UniswapV3, tokenA: TK, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("0.005"), amountB: ethers.parseEther("0.005"), deadline, data: addData },
  ];
  try {
    const tx = await bundler.executeActionsWithTip(addActions, true, ethers.ZeroAddress, tip, { value: tip });
    const receipt = await tx.wait();
    console.log("ADD_LP SUKSES", tx.hash, "status", receipt?.status);
  } catch (e: any) {
    console.log("ADD_LP GAGAL", e.message.slice(0, 500));
    return;
  }

  const tokenId = await adapter.lastMintedTokenId();
  console.log("New TokenId:", tokenId.toString());
  const pos = await pm.positions(tokenId);
  console.log("Liquidity:", pos.liquidity.toString());
  if (pos.liquidity == 0n) {
    console.log("Liquidity 0, stop");
    return;
  }

  console.log("=== TAHAP 2: REMOVE_LP ===");
  const actions = [
    {
      actionType: ACTIONS.REMOVE_LIQUIDITY,
      adapter: ADAPTERS.UniswapV3,
      tokenA: TK,
      tokenB: WETH,
      to: signer.address,
      amountA: tokenId,
      amountB: pos.liquidity,
      deadline,
      data: "0x",
    },
  ];
  console.log("Testing REMOVE_LP, tokenId:", tokenId.toString(), "liquidity:", pos.liquidity.toString());
  try {
    const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, tip, { value: tip });
    const receipt = await tx.wait();
    console.log("REMOVE_LP SUKSES", tx.hash, "status", receipt?.status);
  } catch (e: any) {
    console.log("REMOVE_LP GAGAL", e.message.slice(0, 600));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
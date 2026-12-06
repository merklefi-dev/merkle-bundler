import { network } from "hardhat";
import { findRoute } from "../sdk/findRoute.js";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Bundle 18 v3 - Find Route Test, samain Bundle 12, wallet:", signer.address);

  const BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  const amountIn = ethers.parseEther("10");
  console.log("Finding Route for 10 MRKL -> WETH...");
  const route = await findRoute(signer.provider, MRKL, WETH, amountIn);
  console.log("Find Route Result:", route.dex, "amountOut:", ethers.formatEther(route.amountOut), "adapter:", route.adapter, "fee:", route.fee);

  const ERC20_ABI = ["function approve(address spender, uint256 amount) external returns (bool)", "function allowance(address owner, address spender) external view returns (uint256)"];
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  const allowance = await mrkl.allowance(signer.address, BUNDLER);
  console.log("Allowance to Bundler:", ethers.formatEther(allowance), "MRKL");
  if (allowance < ethers.parseEther("100000")) {
    const approveTx = await mrkl.approve(BUNDLER, ethers.parseEther("1000000"));
    await approveTx.wait();
    console.log("Approve done");
  }

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [route.fee]);

  const actions = [
    {
      actionType: 6,
      adapter: ethers.ZeroAddress,
      tokenA: MRKL,
      tokenB: ethers.ZeroAddress,
      to: signer.address,
      amountA: ethers.parseEther("200"),
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
    {
      actionType: 1,
      adapter: route.adapter,
      tokenA: MRKL,
      tokenB: WETH,
      to: signer.address,
      amountA: amountIn,
      amountB: 0,
      deadline: deadline,
      data: swapData,
    },
  ];

  const provider = signer.provider;
  const feeData = await provider.getFeeData();
  const gasPrice = feeData.gasPrice ?? 0n;
  const estimatedGasLimit = 600000n;
  const estimatedGasFee = estimatedGasLimit * gasPrice;
  const tip = await bundler.previewDynamicTip(actions.length, estimatedGasFee);
  console.log("Action count:", actions.length);
  console.log("Dynamic TIP from contract:", ethers.formatEther(tip), "ETH");

  const valueToSend = tip;
  console.log("Executing Bundle 18 v3, value=", valueToSend.toString());
  const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, tip, { value: valueToSend, gasLimit: 800000 });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt?.status);
  console.log("Bundle 18 v3 done - DEX yang menang:", route.dex);
}

main().catch((e) => { console.error(e); process.exit(1); });

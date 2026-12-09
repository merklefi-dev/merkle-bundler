import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const BUNDLER_V5 = "0xa164F11dC883Cb740303CC744C297B9fEB3dF978";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";
  const ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";

  const erc20Abi = [
    "function balanceOf(address) view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function allowance(address owner, address spender) view returns (uint256)",
  ];
  const wethC = new ethers.Contract(WETH, erc20Abi, signer);
  const usdcC = new ethers.Contract(USDC, erc20Abi, signer);
  const nvdaC = new ethers.Contract(NVDAx, erc20Abi, signer);

  const bundlerAbi = [
    "function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable",
    "function getTipConfig() view returns (uint256 minTip, uint256 baseTip, uint256 perActionTip, uint256 gasShareBps)",
    "function previewDynamicTip(uint256 actionCount, uint256 estimatedGasFee) view returns (uint256)",
  ];
  const bundler = new ethers.Contract(BUNDLER_V5, bundlerAbi, signer);

  const treasuryBefore = await connection.ethers.provider.getBalance(TREASURY);
  const wethBefore = await wethC.balanceOf(signer.address);
  const usdcBefore = await usdcC.balanceOf(signer.address);
  const nvdaBefore = await nvdaC.balanceOf(signer.address);

  console.log("\n=== BEFORE ===");
  console.log("Treasury:", ethers.formatEther(treasuryBefore), "ETH");
  console.log("WETH:", ethers.formatEther(wethBefore));
  console.log("USDC:", ethers.formatUnits(usdcBefore, 6));
  console.log("NVDAx:", ethers.formatUnits(nvdaBefore, 6));

  const amountWETH = ethers.parseEther("0.01");
  const amountUSDCSecond = ethers.parseUnits("7.33", 6);

  const allowWETH = await wethC.allowance(signer.address, BUNDLER_V5);
  if (allowWETH < amountWETH) {
    const txA = await wethC.approve(BUNDLER_V5, ethers.MaxUint256);
    await txA.wait();
    console.log("\nApprove WETH OK:", txA.hash);
  }

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const coder = ethers.AbiCoder.defaultAbiCoder();
  const swapData = coder.encode(["uint24"], [3000]);
  const zeroAddr = "0x0000000000000000000000000000000000000000";

  const actions = [
    { actionType: 6, adapter: zeroAddr, tokenA: WETH, tokenB: zeroAddr, to: zeroAddr, amountA: amountWETH, amountB: 0n, deadline, data: "0x" },
    { actionType: 1, adapter: ADAPTER, tokenA: WETH, tokenB: USDC, to: zeroAddr, amountA: amountWETH, amountB: 0n, deadline, data: swapData },
    { actionType: 1, adapter: ADAPTER, tokenA: USDC, tokenB: NVDAx, to: zeroAddr, amountA: amountUSDCSecond, amountB: 0n, deadline, data: swapData },
  ];

  // TIP logic: baseTip + actionCount * perActionTip
  const cfg = await bundler.getTipConfig();
  const baseTip = cfg[1];
  const perActionTip = cfg[2];
  console.log("\nTipConfig minTip:", ethers.formatEther(cfg[0]), "baseTip:", ethers.formatEther(baseTip), "perActionTip:", ethers.formatEther(perActionTip), "gasShareBps:", cfg[3].toString());
  console.log("perActionTip should be 0.0000001, baseTip + 3 actions = ", ethers.formatEther(baseTip + BigInt(actions.length) * perActionTip));

  let TIP = baseTip + BigInt(actions.length) * perActionTip;
  try {
    const preview = await bundler.previewDynamicTip(actions.length, 0);
    console.log("previewDynamicTip:", ethers.formatEther(preview));
    if (preview > TIP) TIP = preview;
  } catch {}
  // Buffer kecil biar gak kurang gara-gara gasShare
  TIP = TIP + ethers.parseEther("0.0000002");
  console.log("TIP sent:", ethers.formatEther(TIP), "ETH for", actions.length, "actions");

  console.log("\n=== EXECUTING V5: PULL + SWAP WETH->USDC + SWAP USDC->NVDAx ===");
  const tx = await bundler.executeActions(actions, false, zeroAddr, { value: TIP });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt.status, "Gas:", receipt.gasUsed.toString());

  const treasuryAfter = await connection.ethers.provider.getBalance(TREASURY);
  const wethAfter = await wethC.balanceOf(signer.address);
  const usdcAfter = await usdcC.balanceOf(signer.address);
  const nvdaAfter = await nvdaC.balanceOf(signer.address);

  console.log("\n=== AFTER ===");
  console.log("Treasury:", ethers.formatEther(treasuryAfter), "ETH");
  console.log("Delta Treasury (TIP):", ethers.formatEther(treasuryAfter - treasuryBefore), "ETH");
  console.log("WETH Delta:", ethers.formatEther(wethAfter - wethBefore), "- harusnya -0.01");
  console.log("USDC Delta:", ethers.formatUnits(usdcAfter - usdcBefore, 6));
  console.log("NVDAx Delta:", ethers.formatUnits(nvdaAfter - nvdaBefore, 6), "- harusnya +~0.048");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
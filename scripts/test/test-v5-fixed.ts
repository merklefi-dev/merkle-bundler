import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();

  const BUNDLER_V5 = "0xa164F11dC883Cb740303CC744C297B9fEB3dF978";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";

  const erc20Abi = [
    "function balanceOf(address) view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function allowance(address owner, address spender) view returns (uint256)",
  ];
  const wethC = new ethers.Contract(WETH, erc20Abi, signer);
  const nvdaC = new ethers.Contract(NVDAx, erc20Abi, signer);

  const bundlerAbi = [
    "function getAdapters() view returns (address[])",
    "function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable",
  ];
  const bundler = new ethers.Contract(BUNDLER_V5, bundlerAbi, signer);

  const adapters = await bundler.getAdapters();
  console.log("Adapters di V5 Fixed:", adapters);
  const ADAPTER = adapters[0];

  const treasuryBefore = await connection.ethers.provider.getBalance(TREASURY);
  console.log("Treasury before:", ethers.formatEther(treasuryBefore));

  const requiredTip = ethers.parseEther("0.0000012");
  console.log("Required TIP for 2 actions: 0.000001 + 0.0000001 x 2 =", ethers.formatEther(requiredTip));

  const amountWETH = ethers.parseEther("0.01");
  const amountUSDCSecond = ethers.parseUnits("7.33", 6);

  const allowWETH = await wethC.allowance(signer.address, BUNDLER_V5);
  if (allowWETH < amountWETH) {
    const txA = await wethC.approve(BUNDLER_V5, ethers.MaxUint256);
    await txA.wait();
    console.log("Approve V5 Fixed OK:", txA.hash);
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

  console.log("Executing V5 Fixed...");
  const tx = await bundler.executeActions(actions, false, zeroAddr, { value: requiredTip });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt.status, "Gas:", receipt.gasUsed.toString());

  const treasuryAfter = await connection.ethers.provider.getBalance(TREASURY);
  console.log("Treasury after:", ethers.formatEther(treasuryAfter));
  console.log("Delta:", ethers.formatEther(treasuryAfter - treasuryBefore), "- harusnya 0.0000012");
  console.log("NVDAx after:", ethers.formatUnits(await nvdaC.balanceOf(signer.address), 6));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


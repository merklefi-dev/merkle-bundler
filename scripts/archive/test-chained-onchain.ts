import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const BUNDLER_V4 = "0x897384f83db3931227a4f58B1846F565F0518C56";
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
  ];
  const bundler = new ethers.Contract(BUNDLER_V4, bundlerAbi, signer);

  const amountWETH = ethers.parseEther("0.01");
  const amountUSDCSecond = ethers.parseUnits("7.33", 6);

  console.log("Balance before:");
  console.log("WETH:", ethers.formatEther(await wethC.balanceOf(signer.address)));
  console.log("USDC:", ethers.formatUnits(await usdcC.balanceOf(signer.address), 6));
  console.log("NVDAx:", ethers.formatUnits(await nvdaC.balanceOf(signer.address), 6));

  console.log("\nApproving WETH ke Bundler...");
  const allowWETH = await wethC.allowance(signer.address, BUNDLER_V4);
  if (allowWETH < amountWETH) {
    const tx1 = await wethC.approve(BUNDLER_V4, ethers.MaxUint256);
    await tx1.wait();
    console.log("Approve WETH OK:", tx1.hash);
  } else {
    console.log("WETH approval sufficient, skip");
  }

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const coder = ethers.AbiCoder.defaultAbiCoder();
  const swapData = coder.encode(["uint24"], [3000]);
  const zeroAddr = "0x0000000000000000000000000000000000000000";

  const actions = [
    {
      actionType: 6, adapter: zeroAddr, tokenA: WETH, tokenB: zeroAddr,
      to: zeroAddr, amountA: amountWETH, amountB: 0n, deadline, data: "0x",
    },
    {
      actionType: 1, adapter: ADAPTER, tokenA: WETH, tokenB: USDC,
      to: zeroAddr, amountA: amountWETH, amountB: 0n, deadline, data: swapData,
    },
    {
      actionType: 1, adapter: ADAPTER, tokenA: USDC, tokenB: NVDAx,
      to: zeroAddr, amountA: amountUSDCSecond, amountB: 0n, deadline, data: swapData,
    },
  ];

  console.log("\nExecuting PULL + 2 SWAP in 1 bundle, Atomic OFF...");
  const tx = await bundler.executeActions(actions, false, zeroAddr, { value: ethers.parseEther("0.000001") });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt.status, "Gas:", receipt.gasUsed.toString());

  console.log("\nBalance after:");
  console.log("WETH:", ethers.formatEther(await wethC.balanceOf(signer.address)));
  console.log("USDC:", ethers.formatUnits(await usdcC.balanceOf(signer.address), 6));
  console.log("NVDAx:", ethers.formatUnits(await nvdaC.balanceOf(signer.address), 6));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();

  const BUNDLER_V4 = "0x897384f83db3931227a4f58B1846F565F0518C56";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";

  const bundlerAbi = [
    "function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable",
  ];
  const bundler = new ethers.Contract(BUNDLER_V4, bundlerAbi, signer);

  const before = await connection.ethers.provider.getBalance(TREASURY);
  console.log("Treasury before:", ethers.formatEther(before), "ETH");

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const coder = ethers.AbiCoder.defaultAbiCoder();
  const swapData = coder.encode(["uint24"], [3000]);
  const zeroAddr = "0x0000000000000000000000000000000000000000";
  const amountWETH = ethers.parseEther("0.001");

  const actions = [
    { actionType: 6, adapter: zeroAddr, tokenA: WETH, tokenB: zeroAddr, to: zeroAddr, amountA: amountWETH, amountB: 0n, deadline, data: "0x" },
    { actionType: 1, adapter: ADAPTER, tokenA: WETH, tokenB: USDC, to: zeroAddr, amountA: amountWETH, amountB: 0n, deadline, data: swapData },
  ];

  console.log("Executing 1 bundle...");
  const tx = await bundler.executeActions(actions, false, zeroAddr, { value: ethers.parseEther("0.000001") });
  const receipt = await tx.wait();
  console.log("Tx:", tx.hash, "Status:", receipt.status);

  const after = await connection.ethers.provider.getBalance(TREASURY);
  console.log("Treasury after:", ethers.formatEther(after), "ETH");
  console.log("Delta:", ethers.formatEther(after - before), "ETH");
  console.log("Harusnya: 0.000001 ETH");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


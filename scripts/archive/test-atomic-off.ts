import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const BUNDLER = "0x897384f83db3931227a4f58B1846F565F0518C56";
  const bundler = await ethers.getContractAt("MerkleBundlerV4", BUNDLER);

  const weth = await bundler.weth();
  const adapters = await bundler.getAdapters();
  const adapter = adapters[0];

  const recipient = signer.address;
  const sendAmount1 = ethers.parseEther("0.0001");
  const sendAmount2 = ethers.parseEther("0.0001");
  const hugeSwapAmount = ethers.parseEther("999");
  const totalSend = sendAmount1 + sendAmount2;

  const actions = [
    {
      actionType: 0,
      adapter: ethers.ZeroAddress,
      tokenA: ethers.ZeroAddress,
      tokenB: ethers.ZeroAddress,
      to: recipient,
      amountA: sendAmount1,
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
    {
      actionType: 1,
      adapter: adapter,
      tokenA: weth,
      tokenB: ethers.ZeroAddress,
      to: recipient,
      amountA: hugeSwapAmount,
      amountB: 0,
      deadline: Math.floor(Date.now() / 1000) + 3600,
      data: "0x",
    },
    {
      actionType: 0,
      adapter: ethers.ZeroAddress,
      tokenA: ethers.ZeroAddress,
      tokenB: ethers.ZeroAddress,
      to: recipient,
      amountA: sendAmount2,
      amountB: 0,
      deadline: 0,
      data: "0x",
    },
  ];

  const atomic = false;
  const referrer = ethers.ZeroAddress;
  const tip = await bundler.minTip();

  console.log("Testing Atomic OFF: SEND success + SWAP fail + SEND success -> should SUCCEED, SWAP skipped");

  try {
    const tx = await bundler.executeActions(actions, atomic, referrer, {
      value: totalSend + tip,
    });
    console.log("Tx sent:", tx.hash);
    const receipt = await tx.wait();
    console.log("Tx status:", receipt?.status);
    if (receipt?.status === 1) {
      console.log("PASS: Atomic OFF works, bundle succeeded even though SWAP failed, SENDs executed");
    } else {
      console.log("FAIL: Tx reverted, Atomic OFF should not revert");
    }
  } catch (e: any) {
    console.log("FAIL: Atomic OFF reverted, should not revert");
    console.log("Error:", (e?.message || "").slice(0, 500));
    if (e?.data) console.log("Error data:", e.data);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


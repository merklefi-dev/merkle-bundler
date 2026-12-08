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
  const sendAmount = ethers.parseEther("0.0001");
  const hugeSwapAmount = ethers.parseEther("999");

  const actions = [
    {
      actionType: 0,
      adapter: ethers.ZeroAddress,
      tokenA: ethers.ZeroAddress,
      tokenB: ethers.ZeroAddress,
      to: recipient,
      amountA: sendAmount,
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
  ];

  const atomic = true;
  const referrer = ethers.ZeroAddress;
  const tip = await bundler.minTip();

  console.log("Testing Atomic ON with staticCall to get revert reason");

  try {
    await bundler.executeActions.staticCall(actions, atomic, referrer, {
      value: sendAmount + tip,
    });
    console.log("FAIL: staticCall did not revert");
  } catch (e: any) {
    console.log("Full error object:");
    console.log("Error name:", e?.name);
    console.log("Error shortMessage:", e?.shortMessage);
    console.log("Error message:", (e?.message || "").slice(0, 1000));
    if (e?.data) console.log("Error data:", e.data);
    if (e?.error) console.log("Inner error:", e.error);
    const full = JSON.stringify(e, Object.getOwnPropertyNames(e), 2);
    console.log("Full JSON:", full.slice(0, 2000));
    if (full.includes("ActionFailedInAtomicBundle") || (e?.message || "").includes("ActionFailedInAtomicBundle")) {
      console.log("PASS: Atomic ON works, reverted with ActionFailedInAtomicBundle");
    } else {
      console.log("Check above, need to see which error this is");
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


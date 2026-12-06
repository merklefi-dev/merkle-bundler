import { network } from "hardhat";
import * as fs from "fs";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER = ethers.getAddress("0xDd1e61c0b3044C6C1e8b258e28973F52b7Ba91dd");
  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter ?? adapterSaved.address);

  const WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const TARGET = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeBundle((uint8 action, address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256 minA, uint256 minB, uint256 deadline, bytes data)[] actions) external payable returns (uint256)",
      "function adapters(uint256) view returns (address)",
      "function getAdapters() view returns (address[])",
    ],
    signer
  );

  console.log("New adapter (deployed-adapter.json):", ADAPTER);
  try {
    const list = await bundler.getAdapters();
    console.log("Bundler adapters list:", list);
  } catch (e: any) {
    console.log("getAdapters() gak ada, coba adapters(i) manual:");
    for (let i = 0; i < 5; i++) {
      try {
        const a = await bundler.adapters(i);
        console.log(`  adapters[${i}] =`, a, a.toLowerCase() === ADAPTER.toLowerCase() ? "<- NEW" : "");
      } catch {
        console.log(`  adapters[${i}] = (habis)`);
        break;
      }
    }
  }

  const deadline = Math.floor(Date.now() / 1000) + 1800;
  const fee = 3000;

  const erc20 = new ethers.Contract(
    MRKL,
    ["function approve(address spender, uint256 amount) returns (bool)", "function balanceOf(address) view returns (uint256)"],
    signer
  );
  const weth = new ethers.Contract(
    WETH,
    ["function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  await (await erc20.approve(BUNDLER, ethers.parseEther("100"))).wait();
  await (await weth.approve(BUNDLER, ethers.parseEther("1"))).wait();

  async function tryOne(name: string, actions: any[]) {
    console.log(`\n--- ${name} ---`);
    try {
      await bundler.executeBundle.staticCall(actions, { value: ethers.parseEther("0.000005") });
      console.log(`${name}: STATICCALL PASSED`);
    } catch (e: any) {
      console.log(`${name}: STATICCALL FAILED:`, (e.message || String(e)).slice(0, 600));
      if (e.data) console.log("  data:", e.data);
    }
  }

  // 1. SEND doang - kalo ini aja gagal, masalahnya bukan adapter, tapi struct / Bundler-nya
  await tryOne("SEND only", [
    { action: 3, tokenA: MRKL, tokenB: ethers.ZeroAddress, amountA: ethers.parseEther("1"), amountB: 0n, minA: 0n, minB: 0n, deadline, data: ethers.AbiCoder.defaultAbiCoder().encode(["address"], [TARGET]) },
  ]);

  // 2. SWAP doang - kalo SEND lolos tapi ini gagal, berarti Bundler pake adapter lama
  await tryOne("SWAP only", [
    { action: 1, tokenA: MRKL, tokenB: WETH, amountA: ethers.parseEther("0.1"), amountB: 0n, minA: 0n, minB: 0n, deadline, data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [fee]) },
  ]);

  // 3. ADD_LP doang
  await tryOne("ADD_LP only", [
    { action: 2, tokenA: WETH, tokenB: MRKL, amountA: ethers.parseEther("0.001"), amountB: ethers.parseEther("0.1"), minA: 0n, minB: 0n, deadline, data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [fee, -69960, -68040]) },
  ]);

  console.log("\nDone");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
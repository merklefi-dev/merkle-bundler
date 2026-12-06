import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER = "0xD595BA6a220aA5614379e8442E17e3857D7901BD";
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const bundler = await ethers.getContractAt("MerkleBundlerV3", BUNDLER);

  const maxOnChain = await bundler.MAX_USER_ACTIONS();
  console.log("MAX_USER_ACTIONS on-chain:", maxOnChain.toString());

  try {
    const tip = await bundler.previewDynamicTip.staticCall(6, ethers.parseEther("0.00002"));
    console.log("previewDynamicTip(6) returned:", ethers.formatEther(tip), "HARUSNYA REVERT");
  } catch (e: any) {
    console.log("previewDynamicTip(6) REVERT, raw:", e.message.slice(0, 500));
    const data = e.data || e.info?.error?.data;
    if (data) {
      try {
        const decoded = bundler.interface.parseError(data);
        console.log("Decoded:", decoded?.name, decoded?.args);
      } catch {
        console.log("Raw data:", data);
      }
    }
  }

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [10000]);
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, 68800, 69200]);

  const actions = [
    { actionType: 6, adapter: ethers.ZeroAddress, tokenA: MRKL, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("200"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 4, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("0.02"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 1, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("10"), amountB: 0, deadline: deadline, data: swapData },
    { actionType: 2, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("50"), amountB: ethers.parseEther("0.005"), deadline: deadline, data: lpData },
    { actionType: 0, adapter: ethers.ZeroAddress, tokenA: MRKL, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 0, adapter: ethers.ZeroAddress, tokenA: MRKL, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 5, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("0.001"), amountB: 0, deadline: 0, data: "0x" },
  ];

  try {
    await bundler.executeActionsWithTip.staticCall(actions, true, ethers.ZeroAddress, ethers.parseEther("0.000002"), { value: ethers.parseEther("0.022") });
    console.log("staticCall execute: gak revert, WADUH");
  } catch (e: any) {
    console.log("staticCall execute REVERT, message:", e.message.slice(0, 500));
    const data = e.data || e.info?.error?.data;
    if (data) {
      try {
        const decoded = bundler.interface.parseError(data);
        console.log("Decoded execute:", decoded?.name, decoded?.args);
      } catch {
        console.log("Raw execute data:", data);
      }
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
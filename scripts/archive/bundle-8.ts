// Bundle 8 - 5 actions - Test Dynamic TIP vs Real Gas Fee
// Struktur SAMA PERSIS kayak Bundle 7, cuma TIP-nya dynamic
// Run: npx hardhat run scripts/bundle-8.ts --network arbitrumSepolia
import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Bundle 8 with wallet:", signer.address);

  const BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
  const bundler = Bundler.attach(BUNDLER);

  const ERC20_ABI = ["function approve(address spender, uint256 amount) external returns (bool)", "function allowance(address owner, address spender) external view returns (uint256)"];
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  const allowance = await mrkl.allowance(signer.address, BUNDLER);
  if (allowance < ethers.parseEther("100")) {
    const approveTx = await mrkl.approve(BUNDLER, ethers.parseEther("1000"));
    await approveTx.wait();
  }

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const feeData10000 = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [10000]);

  // 5 actions, sama kayak Bundle 7
  const actions = [
    { actionType: 6, adapter: ethers.ZeroAddress, tokenA: MRKL, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("10"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 1, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline, data: feeData10000 },
    { actionType: 1, adapter: ADAPTER, tokenA: MRKL, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline, data: feeData10000 },
    { actionType: 0, adapter: ethers.ZeroAddress, tokenA: MRKL, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("1"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 4, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("0.01"), amountB: 0, deadline: 0, data: "0x" },
  ];

  // Hitung TIP dynamic, pake rumus final kita
  // minTip 0.000001, BASE 0.000001, perAction 0.0000001, gasShare 10%
  const provider = signer.provider;
  const feeData = await provider.getFeeData();
  const gasPrice = feeData.gasPrice ?? 0n;
  const estimatedGasLimit = 550000n;
  const estimatedGasFee = estimatedGasLimit * gasPrice;
  const BASE_TIP = ethers.parseEther("0.000001");
  const PER_ACTION_TIP = ethers.parseEther("0.0000001");
  const MIN_TIP = ethers.parseEther("0.000001");
  const gasShare = (estimatedGasFee * 1000n) / 10000n;
  let tip = BASE_TIP + gasShare + PER_ACTION_TIP * BigInt(actions.length);
  if (tip < MIN_TIP) {
    tip = MIN_TIP;
  }

  console.log("Action count:", actions.length);
  console.log("Gas Price:", ethers.formatUnits(gasPrice, "gwei"), "gwei");
  console.log("Estimated Gas Fee:", ethers.formatEther(estimatedGasFee), "ETH");
  console.log("Dynamic TIP:", ethers.formatEther(tip), "ETH");
  console.log("Estimated Total:", ethers.formatEther(estimatedGasFee + tip), "ETH");

  // value = 0.01 + TIP dynamic (di Bundle 7, value = 0.01 + 0.000005)
  const valueToSend = ethers.parseEther("0.01") + tip;
  console.log("Executing Bundle 8, value=", valueToSend.toString());
  const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, tip, { value: valueToSend });
  console.log("Tx:", tx.hash);
  const receipt = await tx.wait();
  console.log("Status:", receipt?.status);

  // Gas fee REAL dari receipt
  const realGasUsed = receipt?.gasUsed ?? 0n;
  const realGasPrice = receipt?.gasPrice ?? gasPrice;
  const realGasFee = realGasUsed * realGasPrice;

  console.log("--- REAL RESULT ---");
  console.log("Real Gas Used:", realGasUsed.toString());
  console.log("Real Gas Price:", ethers.formatUnits(realGasPrice, "gwei"), "gwei");
  console.log("Real Gas Fee:", ethers.formatEther(realGasFee), "ETH");
  console.log("Real TIP paid:", ethers.formatEther(tip), "ETH");
  console.log("Real Total:", ethers.formatEther(realGasFee + tip), "ETH");
  console.log("TIP / Gas:", Number((tip * 10000n) / realGasFee) / 100, "%");
  console.log("Bundle 8 done");
}

main().catch((e) => { console.error(e); process.exit(1); });
import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Unwrap all WETH to ETH for wallet:", signer.address);

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const OLD_BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";

  const WETH_ABI = [
    "function balanceOf(address) external view returns (uint256)",
    "function withdraw(uint256 amount) external",
    "function deposit() external payable"
  ];
  const weth = new ethers.Contract(WETH, WETH_ABI, signer);

  const ethBefore = await signer.provider.getBalance(signer.address);
  const wethWallet = await weth.balanceOf(signer.address);
  const wethBundler = await weth.balanceOf(BUNDLER);
  const wethOldBundler = await weth.balanceOf(OLD_BUNDLER);
  const ethBundler = await signer.provider.getBalance(BUNDLER);
  const ethOldBundler = await signer.provider.getBalance(OLD_BUNDLER);

  console.log("--- SEBELUM ---");
  console.log("Wallet ETH:", ethers.formatEther(ethBefore));
  console.log("Wallet WETH:", ethers.formatEther(wethWallet));
  console.log("Bundler baru WETH:", ethers.formatEther(wethBundler));
  console.log("Bundler baru ETH:", ethers.formatEther(ethBundler));
  console.log("Bundler lama WETH:", ethers.formatEther(wethOldBundler));
  console.log("Bundler lama ETH:", ethers.formatEther(ethOldBundler));

  if (wethWallet > 0n) {
    console.log("Unwrapping wallet WETH:", ethers.formatEther(wethWallet));
    const tx1 = await weth.withdraw(wethWallet);
    console.log("Withdraw tx:", tx1.hash);
    const r1 = await tx1.wait();
    console.log("Withdraw Status:", r1?.status);
  } else {
    console.log("Wallet WETH sudah 0, skip");
  }

  if (wethBundler > 0n) {
    console.log("Unwrapping Bundler baru WETH via bundle:", ethers.formatEther(wethBundler));
    const Bundler = await ethers.getContractFactory("MerkleBundlerV2");
    const bundler = Bundler.attach(BUNDLER);
    const provider = signer.provider;
    const feeData = await provider.getFeeData();
    const gasPrice = feeData.gasPrice ?? 0n;
    const tip = await bundler.previewDynamicTip(1, 300000n * gasPrice);
    console.log("TIP for unwrap bundler:", ethers.formatEther(tip));
    const actions = [
      {
        actionType: 5,
        adapter: ethers.ZeroAddress,
        tokenA: ethers.ZeroAddress,
        tokenB: ethers.ZeroAddress,
        to: signer.address,
        amountA: wethBundler,
        amountB: 0,
        deadline: 0,
        data: "0x",
      },
    ];
    const tx2 = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, tip, { value: tip, gasLimit: 500000 });
    console.log("Unwrap Bundler tx:", tx2.hash);
    const r2 = await tx2.wait();
    console.log("Unwrap Bundler Status:", r2?.status);
  } else {
    console.log("Bundler baru WETH sudah 0, skip");
  }

  const ethAfter = await signer.provider.getBalance(signer.address);
  const wethWalletAfter = await weth.balanceOf(signer.address);
  const wethBundlerAfter = await weth.balanceOf(BUNDLER);

  console.log("--- SESUDAH ---");
  console.log("Wallet ETH:", ethers.formatEther(ethAfter));
  console.log("Wallet WETH:", ethers.formatEther(wethWalletAfter));
  console.log("Bundler baru WETH:", ethers.formatEther(wethBundlerAfter));
  console.log("ETH nambah:", ethers.formatEther(ethAfter - ethBefore));
  console.log("Unwrap all done - saldo lu sekarang ETH semua (kecuali yang masih ke-lock jadi LP di pool)");
}

main().catch((e) => { console.error(e); process.exit(1); });
import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Wallet:", signer.address);

  const MRKL = "0x9228f6a004e6262c1c6a750257e389a35f578f86";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const BUNDLER = "0x650C827E9bf04a911A3570D9E2F75a9276E8E42a";
  const OLD_BUNDLER = "0x6Cc43bE818ac230131F9128eB0095A448d754884";

  const ERC20_ABI = ["function balanceOf(address) external view returns (uint256)"];
  const mrkl = new ethers.Contract(MRKL, ERC20_ABI, signer);
  const weth = new ethers.Contract(WETH, ERC20_ABI, signer);

  const ethBal = await signer.provider.getBalance(signer.address);
  const mrklBal = await mrkl.balanceOf(signer.address);
  const wethBal = await weth.balanceOf(signer.address);
  const bundlerEth = await signer.provider.getBalance(BUNDLER);
  const bundlerWeth = await weth.balanceOf(BUNDLER);
  const bundlerMrkl = await mrkl.balanceOf(BUNDLER);
  const oldBundlerEth = await signer.provider.getBalance(OLD_BUNDLER);
  const oldBundlerWeth = await weth.balanceOf(OLD_BUNDLER);
  const oldBundlerMrkl = await mrkl.balanceOf(OLD_BUNDLER);

  console.log("--- WALLET LU ---");
  console.log("ETH:", ethers.formatEther(ethBal));
  console.log("MRKL:", ethers.formatEther(mrklBal));
  console.log("WETH:", ethers.formatEther(wethBal));
  console.log("--- BUNDLER BARU (0x650C...) ---");
  console.log("ETH:", ethers.formatEther(bundlerEth));
  console.log("MRKL:", ethers.formatEther(bundlerMrkl));
  console.log("WETH:", ethers.formatEther(bundlerWeth));
  console.log("--- BUNDLER LAMA (0x6Cc4...) ---");
  console.log("ETH:", ethers.formatEther(oldBundlerEth));
  console.log("MRKL:", ethers.formatEther(oldBundlerMrkl));
  console.log("WETH:", ethers.formatEther(oldBundlerWeth));
  console.log("Total ETH lu (wallet + bundler baru + bundler lama):", ethers.formatEther(ethBal + bundlerEth + oldBundlerEth));
}

main().catch((e) => { console.error(e); process.exit(1); });
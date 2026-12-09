import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "";
const BUNDLER = "0xac684F956ED2b95Fb0555f4F1fC650fAa3fE6AB3";
const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";

const ACTION_PULL = 6;
const ACTION_DEPOSIT_VAULT = 8;
const ACTION_WITHDRAW_VAULT = 9;
const ALL = ethers.MaxUint256;

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  console.log("Tester:", wallet.address);

  const vaultArtifact = JSON.parse(fs.readFileSync("artifacts/contracts/MockVault.sol/MockVault.json", "utf8"));
  const vaultFactory = new ethers.ContractFactory(vaultArtifact.abi, vaultArtifact.bytecode, wallet);
  const vault = await vaultFactory.deploy(USDC);
  await vault.waitForDeployment();
  const vaultAddr = await vault.getAddress();
  console.log("MockVault:", vaultAddr);

  const bundlerArtifact = JSON.parse(fs.readFileSync("artifacts/contracts/MerkleBundlerV6.sol/MerkleBundlerV6.json", "utf8"));
  const bundler = new ethers.Contract(BUNDLER, bundlerArtifact.abi, wallet);
  const usdc = new ethers.Contract(USDC, ["function approve(address spender, uint256 amount) returns (bool)", "function balanceOf(address) view returns (uint256)"], wallet);
  const shares = new ethers.Contract(vaultAddr, ["function approve(address spender, uint256 amount) returns (bool)", "function balanceOf(address) view returns (uint256)"], wallet);

  const depositAmount = ethers.parseUnits("1", 6);

  const approveTx = await usdc.approve(BUNDLER, depositAmount);
  await approveTx.wait();
  console.log("Approved USDC to Bundler");

  const tip = ethers.parseEther("0.0000011");
  const actions = [
    { actionType: ACTION_PULL, adapter: ethers.ZeroAddress, tokenA: USDC, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: depositAmount, amountB: 0, deadline: 0, data: "0x" },
    { actionType: ACTION_DEPOSIT_VAULT, adapter: ethers.ZeroAddress, tokenA: vaultAddr, tokenB: USDC, to: ethers.ZeroAddress, amountA: depositAmount, amountB: 0, deadline: 0, data: "0x" },
  ];
  const tx1 = await bundler.executeActions(actions, true, ethers.ZeroAddress, { value: tip });
  const rc1 = await tx1.wait();
  console.log("DEPOSIT tx:", rc1.hash);
  console.log("Shares after deposit:", (await shares.balanceOf(wallet.address)).toString());

  const sharesBal = await shares.balanceOf(wallet.address);
  const approve2 = await shares.approve(BUNDLER, sharesBal);
  await approve2.wait();

  const actions2 = [
    { actionType: ACTION_PULL, adapter: ethers.ZeroAddress, tokenA: vaultAddr, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: sharesBal, amountB: 0, deadline: 0, data: "0x" },
    { actionType: ACTION_WITHDRAW_VAULT, adapter: ethers.ZeroAddress, tokenA: vaultAddr, tokenB: USDC, to: ethers.ZeroAddress, amountA: ALL, amountB: 0, deadline: 0, data: "0x" },
  ];
  const tx2 = await bundler.executeActions(actions2, true, ethers.ZeroAddress, { value: tip });
  const rc2 = await tx2.wait();
  console.log("WITHDRAW tx:", rc2.hash);
  console.log("Shares after withdraw:", (await shares.balanceOf(wallet.address)).toString());
  console.log("USDC after withdraw:", (await usdc.balanceOf(wallet.address)).toString());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
import { ethers } from "ethers";
import { readFileSync } from "fs";
const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
const ONE = 1000000n;
const erc20 = (a, s = signer) => new ethers.Contract(a, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function transfer(address,uint256) returns (bool)",
], s);
const morpho = "0x9D53d5E3bd5E8d4Cbfa6DB1ca238AEA02E651010";
await rpc.send("hardhat_impersonateAccount", [morpho]);
await rpc.send("hardhat_setBalance", [morpho, "0xDE0B6B3A7640000"]);
await (await erc20(USDG, new ethers.JsonRpcSigner(rpc, morpho)).transfer(me, 1000n * ONE)).wait();
const art = JSON.parse(readFileSync("./artifacts/contracts/BatchSender.sol/BatchSender.json", "utf8"));
const batch = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(TREASURY);
await batch.waitForDeployment();
const bAddr = await batch.getAddress();
await (await erc20(USDG).approve(bAddr, ethers.MaxUint256)).wait();
const treasuryBefore = await rpc.getBalance(TREASURY);
let tx = await batch.batchSend(USDG, [ethers.Wallet.createRandom().address], [10n * ONE],
  { value: ethers.parseEther("0.1") });
await tx.wait();
const treasuryGot = (await rpc.getBalance(TREASURY)) - treasuryBefore;
console.log("overpay 0.1, treasury got", ethers.formatEther(treasuryGot));
const ethAmt = ethers.parseEther("0.1");
tx = await batch.sweep(USDG, [ethers.ZeroAddress], [ethAmt],
  { value: 5000000000000n + ethAmt });
const rc = await tx.wait();
const stuck = await rpc.getBalance(bAddr);
console.log("sweep to rejecting contract, stuck in batch", ethers.formatEther(stuck));
console.log(treasuryGot === 5000000000000n && stuck === 0n ? "REFUND PASS" : "REFUND FAIL");

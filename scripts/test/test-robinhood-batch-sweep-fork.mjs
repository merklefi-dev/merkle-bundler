import { ethers } from "ethers";
import { readFileSync } from "fs";
const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
const dest = await (await rpc.getSigner(1)).getAddress();
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const WETH = "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73";
const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
const ONE = 1000000n;
const erc20 = (a, s = signer) => new ethers.Contract(a, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function transfer(address,uint256) returns (bool)",
  "function deposit() payable",
], s);
const morpho = "0x9D53d5E3bd5E8d4Cbfa6DB1ca238AEA02E651010";
await rpc.send("hardhat_impersonateAccount", [morpho]);
await rpc.send("hardhat_setBalance", [morpho, "0xDE0B6B3A7640000"]);
await (await erc20(USDG, new ethers.JsonRpcSigner(rpc, morpho)).transfer(me, 5000n * ONE)).wait();
const art = JSON.parse(readFileSync("./artifacts/contracts/BatchSender.sol/BatchSender.json", "utf8"));
const batch = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(TREASURY);
await batch.waitForDeployment();
const bAddr = await batch.getAddress();
const feeR = await batch.feePerRecipient();
const feeT = await batch.feePerToken();
console.log("feePerRecipient", ethers.formatEther(feeR), "feePerToken", ethers.formatEther(feeT));
await (await erc20(USDG).approve(bAddr, ethers.MaxUint256)).wait();
await (await erc20(WETH).approve(bAddr, ethers.MaxUint256)).wait();
await (await erc20(WETH).deposit({ value: ethers.parseEther("1") })).wait();
const recipients = Array.from({ length: 50 }, () => ethers.Wallet.createRandom().address);
const amounts = recipients.map(() => 10n * ONE);
let tx = await batch.batchSend(USDG, recipients, amounts, { value: feeR * 50n });
let rc = await tx.wait();
const got = await erc20(USDG).balanceOf(recipients[49]);
console.log("batchSend 50 gas", rc.gasUsed.toString(), "per recipient", (rc.gasUsed / 50n).toString(), "last got", ethers.formatUnits(got, 6));
const ethAmt = ethers.parseEther("0.1");
tx = await batch.sweep(dest, [USDG, WETH, ethers.ZeroAddress],
  [100n * ONE, ethers.parseEther("0.5"), ethAmt],
  { value: feeT * 3n + ethAmt });
rc = await tx.wait();
console.log("sweep gas", rc.gasUsed.toString());
console.log("dest USDG", ethers.formatUnits(await erc20(USDG).balanceOf(dest), 6),
  "WETH", ethers.formatEther(await erc20(WETH).balanceOf(dest)));
console.log(got === 10n * ONE && (await erc20(USDG).balanceOf(dest)) === 100n * ONE ? "BATCH SWEEP PASS" : "BATCH SWEEP FAIL");

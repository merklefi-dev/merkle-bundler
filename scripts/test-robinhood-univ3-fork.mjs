import { ethers } from "ethers";
import { readFileSync } from "fs";
const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
const WETH = "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73";
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const art = JSON.parse(readFileSync("./artifacts/contracts/adapters/UniswapV3Adapter.sol/UniswapV3Adapter.json", "utf8"));
const adapter = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(
  "0x1f7d7550b1b028f7571e69a784071f0205fd2efa",
  "0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3",
  "0xcaf681a66d020601342297493863e78c959e5cb2");
await adapter.waitForDeployment();
const adapterAddr = await adapter.getAddress();
console.log("adapter", adapterAddr);
const weth = new ethers.Contract(WETH, [
  "function deposit() payable",
  "function approve(address,uint256) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
], signer);
const usdg = new ethers.Contract(USDG, ["function balanceOf(address) view returns (uint256)"], signer);
await (await weth.deposit({ value: ethers.parseEther("1") })).wait();
await (await weth.approve(adapterAddr, ethers.MaxUint256)).wait();
const data = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [100]);
const before = await usdg.balanceOf(me);
const tx = await adapter.swap(WETH, USDG, ethers.parseEther("1"), 0, 0, data);
await tx.wait();
console.log("swap out USDG", ethers.formatUnits((await usdg.balanceOf(me)) - before, 6));
console.log("UNI V3 ROBINHOOD PASS");

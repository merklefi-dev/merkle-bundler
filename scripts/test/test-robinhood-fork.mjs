import { ethers } from "ethers";
import { readFileSync } from "fs";

const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
console.log("chain", Number((await rpc.getNetwork()).chainId), "me", me);
const WETH = "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73";
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const Z = ethers.ZeroAddress;

async function deploy(name, args) {
  const art = JSON.parse(readFileSync(`./artifacts/contracts/adapters/${name}.sol/${name}.json`, "utf8"));
  const c = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(...args);
  await c.waitForDeployment();
  console.log(name, await c.getAddress());
  return c;
}

const uni = await deploy("UniswapV3Adapter", [
  "0x1f7d7550B1b028f7571E69A784071F0205FD2EfA",
  "0x73991a25c818bf1f1128deaab1492d45638de0d3",
  "0xCaf681a66D020601342297493863E78C959E5cb2",
]);
const aero = await deploy("AeroAdapter", ["0xc63d7338c178e805c544b8f897066bd3bbcbe136"]);

const erc20 = (a) => new ethers.Contract(a, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function deposit() payable",
], signer);

await (await erc20(WETH).deposit({ value: ethers.parseEther("0.1") })).wait();
console.log("WETH", ethers.formatEther(await erc20(WETH).balanceOf(me)));

const arbSys = JSON.parse(readFileSync("./artifacts/contracts/mocks/ArbSysMock.sol/ArbSysMock.json", "utf8"));
await rpc.send("hardhat_setCode", ["0x0000000000000000000000000000000000000064", arbSys.deployedBytecode]);
console.log("ArbSys mock planted at 0x64");
const deadline = Math.floor(Date.now() / 1000) + 3600;
for (const [dex, adapter] of [["UniswapV3", uni], ["Aero", aero]]) {
  const snap = await rpc.send("evm_snapshot", []);
  try {
    const amountIn = ethers.parseEther("0.01");
    const quote = await adapter.getQuote(WETH, USDG, amountIn);
    console.log(dex, "quote 0.01 WETH ->", ethers.formatUnits(quote, 6), "USDG");
    await (await erc20(WETH).approve(await adapter.getAddress(), amountIn)).wait();
    const before = await erc20(USDG).balanceOf(me);
    const tx = await adapter.swap(WETH, USDG, amountIn, 0, deadline, "0x");
    const rc = await tx.wait();
    const got = (await erc20(USDG).balanceOf(me)) - before;
    console.log(dex, "swap OK got", ethers.formatUnits(got, 6), "USDG gas", rc.gasUsed.toString());
  } catch (e) {
    console.log(dex, "FAIL", e.shortMessage || e.message);
  }
  await rpc.send("evm_revert", [snap]);
}

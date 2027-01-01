import { ethers } from "ethers";
import { readFileSync } from "fs";
const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
const WETH = "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73";
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const Z = ethers.ZeroAddress;
const erc20 = (a) => new ethers.Contract(a, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function deposit() payable"
], signer);
async function deploy(name, args) {
  const art = JSON.parse(readFileSync(`./artifacts/contracts/adapters/${name}.sol/${name}.json`, "utf8"));
  const c = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(...args);
  await c.waitForDeployment();
  return c;
}
const arbSys = JSON.parse(readFileSync("./artifacts/contracts/mocks/ArbSysMock.sol/ArbSysMock.json", "utf8"));
await rpc.send("hardhat_setCode", ["0x0000000000000000000000000000000000000064", arbSys.deployedBytecode]);
const mockProvider = JSON.parse(readFileSync("./artifacts/contracts/mocks/MockMetricPriceProvider.sol/MockMetricPriceProvider.json", "utf8"));
await rpc.send("hardhat_setCode", ["0x50184Eac9492408850469b7106104dAe86B77fD8", mockProvider.deployedBytecode]);
await (await erc20(WETH).deposit({ value: ethers.parseEther("2") })).wait();

const dexes = [
  ["UniswapV3", () => deploy("UniswapV3Adapter", ["0x1f7d7550B1b028f7571E69A784071F0205FD2EfA", "0x73991a25c818bf1f1128deaab1492d45638de0d3", "0xCaf681a66D020601342297493863E78C959E5cb2"])],
  ["Aero", () => deploy("AeroAdapter", ["0xc63d7338c178e805c544b8f897066bd3bbcbe136", "0x4857DB576eE0e45F10525eC59527BfD10beeC60b"])],
  ["Ramses", () => deploy("RamsesAdapter", ["0xe0c4ceb92d08ca985bb70fe0a22feb121a9854a8"])],
  ["Metric", () => deploy("MetricAdapter", ["0xfbE0C77E5Ac02bAd241fd430307478Eb91A8A92B", "0x3A2fAa92eeC77A0Cc435760A710D7cE13F000D7c"])],
  ["Giga", () => deploy("GigaAdapter", ["0xEce6eCd61177336ea6Fb9b17937AC439D85EE20B", "0x57a148316B58C6a20d748a8581Cd416ed7dBE82D", "0x57a148316B58C6a20d748a8581Cd416ed7dBE82D"])],
  ["Alandale", () => deploy("AlandaleAdapter", ["0x16494A80E08Bcb9285D87b67149d7b01774D82F8", Z, Z])],
  ["Fables", () => deploy("FablesAdapter", ["0x8366a39CC670B4001A1121B8F6A443A643e40951", "0xf3334192d15450cdd385c8b70e03f9a6bd9e673b", WETH, "0x58daec3116aae6d93017baaea7749052e8a04fa7"])],
  ["Up", () => deploy("UpAdapter", ["0x1ac9db4a2608ba45d6127b1737949b51bb54b7f3", "0x07F44c47743A2f36414A82b9F558ECFCf0EEdCEf"])],
];
const deadline = Math.floor(Date.now() / 1000) + 3600;
for (const [name, make] of dexes) {
  const snap = await rpc.send("evm_snapshot", []);
  try {
    const a = await make();
    const addr = await a.getAddress();
    await (await erc20(WETH).approve(addr, ethers.MaxUint256)).wait();
    await (await erc20(USDG).approve(addr, ethers.MaxUint256)).wait();
    if (name === "Metric") await (await a.registerPool("0x702fa9B2Fe92dcA514857F99b904CC1c6e2F698A", WETH, USDG)).wait();
    if (name === "Fables") await (await a.registerPool(WETH, USDG, "0x06a889870C8f83640D6816319f72e2aA579b6080", 10, true)).wait();
    const data = "0x";
    for (const size of ["0.001", "0.01", "0.1"]) {
      const amountIn = ethers.parseEther(size);
      const quote = await a.getQuote.staticCall(WETH, USDG, amountIn);
      const before = await erc20(USDG).balanceOf(me);
      const rc = await (await a.swap(WETH, USDG, amountIn, 0, deadline, data, { gasLimit: 800000 })).wait();
      const got = (await erc20(USDG).balanceOf(me)) - before;
      const diffBps = quote > 0n ? Number((got - quote) * 10000n / quote) : 0;
      console.log(`${name} ${size} WETH->USDG quote ${ethers.formatUnits(quote, 6)} got ${ethers.formatUnits(got, 6)} diff ${diffBps}bps gas ${rc.gasUsed}`);
    }
    const backIn = ethers.parseUnits("16", 6);
    const quoteBack = await a.getQuote.staticCall(USDG, WETH, backIn);
    const beforeW = await erc20(WETH).balanceOf(me);
    const rc2 = await (await a.swap(USDG, WETH, backIn, 0, deadline, data, { gasLimit: 800000 })).wait();
    const gotW = (await erc20(WETH).balanceOf(me)) - beforeW;
    console.log(`${name} 16 USDG->WETH quote ${ethers.formatEther(quoteBack)} got ${ethers.formatEther(gotW)} gas ${rc2.gasUsed}`);
    console.log(`${name} PASS`);
  } catch (e) {
    console.log(`${name} FAIL`, e.shortMessage || e.message);
  }
  await rpc.send("evm_revert", [snap]);
}

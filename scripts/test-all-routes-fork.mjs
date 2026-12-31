import { ethers } from "ethers";
import { readFileSync } from "fs";

const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
const WETH = "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1";
const USDC = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";
const USDT = "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9";
const Z = ethers.ZeroAddress;

async function deploy(name, args) {
  const art = JSON.parse(readFileSync(`./artifacts/contracts/adapters/${name}.sol/${name}.json`, "utf8"));
  const c = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(...args);
  await c.waitForDeployment();
  return c;
}

const adapters = [
  ["UniswapV3", await deploy("UniswapV3Adapter", ["0x1F98431c8aD98523631AE4a59f267346ea31F984", Z, Z])],
  ["UniswapV4", await deploy("UniswapV4Adapter", ["0x360e68faccca8ca495c1b759fd9eee466db9fb32", "0x76fd297e2d437cd7f76d50f01afe6160f86e9990", "0xd88F38F930b7952f2DB2432Cb002E7abbF3dD869"])],
  ["CamelotV3", await deploy("CamelotV3Adapter", ["0x1a3c9B1d2F0529D97f2afC5136Cc23e58f1FD35B", Z])],
  ["CamelotV2", await deploy("CamelotV2Adapter", ["0xc873fEcbd354f5A56E00E710B90EF4201db2448d"])],
  ["PancakeV3", await deploy("PancakeV3Adapter", ["0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865", "0x46A15B0b27311cedF172AB29E4f4766fbE7F4364", Z, WETH])],
  ["SushiV3", await deploy("SushiV3Adapter", ["0x1af415a1EbA07a4986a52B6f2e7dE7003D82231e", "0xf0cbce1942a68beb3d1b73f0dd86c8dcc363ef49"])],
  ["Fluid", await deploy("FluidAdapter", ["0x91716c4eda1fb55e84bf8b4c7085f84285c19085"])],
  ["Curve", await deploy("CurveAdapter", ["0x13526206545e2DC7CcfBaF28dC88F440ce7AD3e0"])],
];
const pools = {
  Fluid: "0x3c0441b42195f4ad6aa9a0978e06096ea616cda7",
  Curve: "0x49b720F1Aab26260BEAec93A7BeB5BF2925b2A8F",
};

const erc20 = (a) => new ethers.Contract(a, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function deposit() payable",
], signer);

await (await erc20(WETH).deposit({ value: ethers.parseEther("0.5") })).wait();
// fund USDC for Fluid/Curve via UniswapV3
const uni = adapters[0][1];
await (await erc20(WETH).approve(await uni.getAddress(), ethers.parseEther("0.1"))).wait();
await (await uni.swap(WETH, USDC, ethers.parseEther("0.1"), 0, 0, "0x")).wait();
console.log("USDC funded", ethers.formatUnits(await erc20(USDC).balanceOf(me), 6));

const deadline = Math.floor(Date.now() / 1000) + 3600;
for (const [dex, adapter] of adapters) {
  const isPool = dex in pools;
  const tokenIn = isPool ? USDC : WETH;
  const tokenOut = isPool ? USDT : USDC;
  const amountIn = isPool ? ethers.parseUnits("100", 6) : ethers.parseEther("0.01");
  const data = isPool ? ethers.AbiCoder.defaultAbiCoder().encode(["address"], [pools[dex]]) : "0x";
  const snap = await rpc.send("evm_snapshot", []);
  try {
    const quote = isPool
      ? await adapter.getQuotePool.staticCall(pools[dex], tokenIn, tokenOut, amountIn)
      : await adapter.getQuote(tokenIn, tokenOut, amountIn);
    await (await erc20(tokenIn).approve(await adapter.getAddress(), amountIn)).wait();
    const before = await erc20(tokenOut).balanceOf(me);
    await (await adapter.swap(tokenIn, tokenOut, amountIn, 0, deadline, data)).wait();
    const got = (await erc20(tokenOut).balanceOf(me)) - before;
    const diff = quote > 0n ? Number((quote - got) * 10000n / quote) / 100 : 0;
    console.log(dex.padEnd(10), "quote", ethers.formatUnits(quote, 6), "got", ethers.formatUnits(got, 6), "diff%", diff);
  } catch (e) {
    console.log(dex.padEnd(10), "FAIL", (e.shortMessage || e.message).slice(0, 120));
  }
  await rpc.send("evm_revert", [snap]);
}

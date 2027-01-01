import { ethers } from "ethers";

const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
const USDC = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";
const ONE = 1000000n;

const erc20 = (a) => new ethers.Contract(a, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
], signer);
const usdc = erc20(USDC);

// fund 1000 USDC via storage slot 9 (FiatToken balances)
const slot = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256"], [me, 9]));
await rpc.send("hardhat_setStorageAt", [USDC, slot, ethers.zeroPadValue(ethers.toBeHex(1000n * ONE), 32)]);
console.log("me", me, "USDC", ethers.formatUnits(await usdc.balanceOf(me), 6));

async function test(name, spender, fn) {
  try {
    await (await usdc.approve(spender, ethers.MaxUint256)).wait();
    const tx = await fn();
    const rc = await tx.wait();
    console.log("OK  ", name, "gas", rc.gasUsed.toString());
  } catch (e) {
    console.log("FAIL", name, "-", e.shortMessage || e.message);
  }
}

// Morpho market USDC/WETH
const MORPHO = "0x6c247b1f6182318877311737bac0844baa518f5e";
const MARKET_ID = "0xca83d02be579485cc10945c9597a6" + "141e772f1cf0e0aa28d09a327b6cbd8642c";
const morpho = new ethers.Contract(MORPHO, [
  "function idToMarketParams(bytes32) view returns (address,address,address,address,uint256)",
  "function supply((address,address,address,address,uint256),uint256,uint256,address,bytes) returns (uint256,uint256)",
], signer);
const params = await morpho.idToMarketParams(MARKET_ID);
await test("Morpho supply", MORPHO, () => morpho.supply([...params], ONE, 0, me, "0x"));

// Aave V3
const AAVE = "0x794a61358D6845594F94dc1DB02A252b5b4814aD";
const aave = new ethers.Contract(AAVE, ["function supply(address,uint256,address,uint16)"], signer);
await test("Aave supply", AAVE, () => aave.supply(USDC, ONE, me, 0));

// Compound cUSDCv3
const COMET = "0x9c4ec768c28520B50860ea7a15bd7213a9fF58bf";
const comet = new ethers.Contract(COMET, ["function supply(address,uint256)"], signer);
await test("Compound supply", COMET, () => comet.supply(USDC, ONE));

// Euler eUSDC-2
const EULER = "0x6aFB8d3F6D4A34e9cB2f217317f4dc8e05Aa673b";
const euler = new ethers.Contract(EULER, ["function deposit(uint256,address) returns (uint256)"], signer);
await test("Euler deposit", EULER, () => euler.deposit(ONE, me));

// Silo: first config, USDC side
const cfg = new ethers.Contract("0x6A00c0A19b51F55C1fa8B21fE956aA1B339073CC", [
  "function getSilos() view returns (address,address)",
  "function getConfig(address) view returns (tuple(uint256 daoFee,uint256 deployerFee,address silo,address token,address protectedShareToken,address collateralShareToken,address debtShareToken,address solvencyOracle,address maxLtvOracle,address interestRateModel,uint256 maxLtv,uint256 lt,uint256 liquidationTargetLtv,uint256 liquidationFee,uint256 flashloanFee,address hookReceiver,bool callBeforeQuote))",
], rpc);
const [s0, s1] = await cfg.getSilos();
for (const s of [s0, s1]) {
  const c = await cfg.getConfig(s);
  if (c.token.toLowerCase() !== USDC.toLowerCase()) continue;
  const silo = new ethers.Contract(s, ["function deposit(uint256,address) returns (uint256)"], signer);
  await test("Silo deposit " + s.slice(0, 10), s, () => silo.deposit(ONE, me));
}

// Vaults ERC4626
for (const [name, addr] of [
  ["Morpho Gauntlet USDC Core vault", "0x7e97fa6893871A2751B5fE961978DCCb2c201E65"],
  ["Euler Earn USDC vault", "0xe4783824593a50Bfe9dc873204CEc171ebC62dE0"],
]) {
  const v = new ethers.Contract(addr, ["function deposit(uint256,address) returns (uint256)"], signer);
  await test(name, addr, () => v.deposit(ONE, me));
}

console.log("USDC left", ethers.formatUnits(await usdc.balanceOf(me), 6));

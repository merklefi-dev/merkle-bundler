import { ethers } from "ethers";
import { readFileSync } from "fs";
const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
const ZERO = ethers.ZeroAddress;
const ALL = ethers.MaxUint256;
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const VAULT = "0xBeEff033F34C046626B8D0A041844C5d1A5409dd";
const MORPHO = "0x9D53d5E3bd5E8d4Cbfa6DB1ca238AEA02E651010";
const STEAK = "0x44ABc1d6cCFF2696d98890B92E2157AF242179c2";
const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
const ONE = 1000000n;
const erc20 = (a, s = signer) => new ethers.Contract(a, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function transfer(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
], s);
const usdg = erc20(USDG);
await rpc.send("hardhat_impersonateAccount", [MORPHO]);
await rpc.send("hardhat_setBalance", [MORPHO, "0xDE0B6B3A7640000"]);
const ms = new ethers.JsonRpcSigner(rpc, MORPHO);
await (await erc20(USDG, ms).transfer(me, 10000n * ONE)).wait();
const deploy = async (path, args) => {
  const art = JSON.parse(readFileSync(path, "utf8"));
  const c = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(...args);
  await c.waitForDeployment(); return c;
};
const bundler = await deploy("./artifacts/contracts/MerkleBundler.sol/MerkleBundler.json", [USDG, TREASURY, 0]);
const adapter = await deploy("./artifacts/contracts/adapters/MorphoAdapter.sol/MorphoAdapter.json", [MORPHO, TREASURY]);
const bAddr = await bundler.getAddress(), aAddr = await adapter.getAddress();
await (await bundler.addAdapter(aAddr, "Morpho")).wait();
await (await adapter.setAuthorizedCaller(bAddr)).wait();
const steak = new ethers.Contract(STEAK, ["function marketIds(uint256) view returns (bytes32)"], signer);
const morpho = new ethers.Contract(MORPHO, [
  "function idToMarketParams(bytes32) view returns (address,address,address,address,uint256)",
  "function position(bytes32,address) view returns (uint256,uint128,uint128)",
  "function setAuthorization(address,bool)",
], signer);
const marketId = await steak.marketIds(4);
const params = [...await morpho.idToMarketParams(marketId)];
const SPY = params[1];
const spy = erc20(SPY);
const cDec = await spy.decimals();
await (await erc20(SPY, ms).transfer(me, 10n ** BigInt(cDec))).wait();
const data = ethers.AbiCoder.defaultAbiCoder().encode(["tuple(address,address,address,address,uint256)"], [params]);
const act = (actionType, adapter, tokenA, tokenB, amountA, d = "0x") =>
  ({ actionType, adapter, tokenA, tokenB, to: ZERO, amountA, amountB: 0n, deadline: 0n, data: d });
await (await usdg.approve(bAddr, ALL)).wait();
await (await spy.approve(bAddr, ALL)).wait();
await (await erc20(VAULT).approve(bAddr, ALL)).wait();
await (await morpho.setAuthorization(aAddr, true)).wait();
let tx = await bundler.executeActions([
  act(6, ZERO, USDG, ZERO, 2000n * ONE),
  act(6, ZERO, SPY, ZERO, 10n ** BigInt(cDec)),
  act(8, ZERO, VAULT, USDG, 1000n * ONE),
  act(11, aAddr, USDG, ZERO, 1000n * ONE, data),
  act(12, aAddr, SPY, ZERO, 10n ** BigInt(cDec), data),
], true, ZERO, 0, { value: ethers.parseEther("0.001") });
await tx.wait();
const shares = await erc20(VAULT).balanceOf(me);
let pos = await morpho.position(marketId, me);
console.log("setup shares", ethers.formatUnits(shares, 18), "supplyShares", pos[0].toString(), "collateral", ethers.formatUnits(pos[2], cDec));
const usdgBefore = await usdg.balanceOf(me);
const spyBefore = await spy.balanceOf(me);
tx = await bundler.executeActions([
  act(6, ZERO, VAULT, ZERO, shares),
  act(9, ZERO, VAULT, ZERO, shares),
  act(15, aAddr, USDG, ZERO, ALL, data),
  act(16, aAddr, SPY, ZERO, ALL, data),
], true, ZERO, 0, { value: ethers.parseEther("0.001") });
const rc = await tx.wait();
pos = await morpho.position(marketId, me);
console.log("withdraw bundle gas", rc.gasUsed.toString());
console.log("USDG back", ethers.formatUnits((await usdg.balanceOf(me)) - usdgBefore, 6));
console.log("SPY back", ethers.formatUnits((await spy.balanceOf(me)) - spyBefore, cDec));
console.log("position supply", pos[0].toString(), "collateral", pos[2].toString(), "vault shares left", (await erc20(VAULT).balanceOf(me)).toString());
console.log(pos[0] === 0n && pos[2] === 0n ? "WITHDRAW PASS" : "WITHDRAW FAIL");

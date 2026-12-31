import { ethers } from "ethers";
import { readFileSync } from "fs";

const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();

const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const VAULT = "0xBeEff033F34C046626B8D0A041844C5d1A5409dd";
const MORPHO = "0x9D53d5E3bd5E8d4Cbfa6DB1ca238AEA02E651010";
const STEAK_ADAPTER = "0x44ABc1d6cCFF2696d98890B92E2157AF242179c2";
const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
const ONE = 1000000n;

const erc20 = (a, s = signer) => new ethers.Contract(a, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function transfer(address,uint256) returns (bool)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
], s);
const usdg = erc20(USDG);

await rpc.send("hardhat_impersonateAccount", [MORPHO]);
await rpc.send("hardhat_setBalance", [MORPHO, "0xDE0B6B3A7640000"]);
const morphoSigner = new ethers.JsonRpcSigner(rpc, MORPHO);
await (await erc20(USDG, morphoSigner).transfer(me, 10000n * ONE)).wait();
console.log("funded USDG", ethers.formatUnits(await usdg.balanceOf(me), 6));

const vault = new ethers.Contract(VAULT, [
  "function deposit(uint256,address) returns (uint256)",
  "function redeem(uint256,address,address) returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function previewDeposit(uint256) view returns (uint256)",
], signer);

await (await usdg.approve(VAULT, ethers.MaxUint256)).wait();
console.log("previewDeposit 1000 USDG ->", ethers.formatUnits(await vault.previewDeposit(1000n * ONE), 18), "shares");
await (await vault.deposit(1000n * ONE, me)).wait();
const shares = await vault.balanceOf(me);
console.log("OK vault deposit, shares", ethers.formatUnits(shares, 18));
await (await vault.redeem(shares / 2n, me, me)).wait();
console.log("OK vault redeem half, USDG now", ethers.formatUnits(await usdg.balanceOf(me), 6));

const art = JSON.parse(readFileSync("./artifacts/contracts/adapters/MorphoAdapter.sol/MorphoAdapter.json", "utf8"));
const adapter = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(MORPHO, TREASURY);
await adapter.waitForDeployment();
const adapterAddr = await adapter.getAddress();
console.log("MorphoAdapter deployed", adapterAddr);

const steak = new ethers.Contract(STEAK_ADAPTER, ["function marketIds(uint256) view returns (bytes32)"], signer);
const morpho = new ethers.Contract(MORPHO, [
  "function idToMarketParams(bytes32) view returns (address,address,address,address,uint256)",
  "function position(bytes32,address) view returns (uint256,uint128,uint128)",
  "function setAuthorization(address,bool)",
], signer);
const marketId = await steak.marketIds(4);
const params = [...await morpho.idToMarketParams(marketId)];
const collateral = erc20(params[1]);
console.log("market collateral", await collateral.symbol(), params[1]);

const data = ethers.AbiCoder.defaultAbiCoder().encode(
  ["tuple(address,address,address,address,uint256)"], [params]);

await (await usdg.approve(adapterAddr, ethers.MaxUint256)).wait();
await (await adapter.supply(data, 1000n * ONE, me)).wait();
let pos = await morpho.position(marketId, me);
console.log("OK adapter supply, supplyShares", pos[0].toString());

const cDec = await collateral.decimals();
await (await erc20(params[1], morphoSigner).transfer(me, 10n ** BigInt(cDec))).wait();
console.log("funded collateral", ethers.formatUnits(await collateral.balanceOf(me), cDec), await collateral.symbol());
await (await collateral.approve(adapterAddr, ethers.MaxUint256)).wait();
await (await adapter.supplyCollateral(data, 10n ** BigInt(cDec), me)).wait();
pos = await morpho.position(marketId, me);
console.log("OK adapter supplyCollateral, collateral", ethers.formatUnits(pos[2], cDec));

await (await morpho.setAuthorization(adapterAddr, true)).wait();
const before = await usdg.balanceOf(me);
await (await adapter.borrow(data, 10n * ONE, me)).wait();
console.log("OK adapter borrow 10 USDG, delta", ethers.formatUnits((await usdg.balanceOf(me)) - before, 6));

await (await adapter.repay(data, ethers.MaxUint256, me)).wait();
pos = await morpho.position(marketId, me);
console.log("OK adapter repay max, borrowShares", pos[1].toString());
console.log("ALL PASS");

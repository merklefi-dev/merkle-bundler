import { ethers } from "ethers";
import { readFileSync } from "fs";

const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
const ZERO = ethers.ZeroAddress;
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
], s);
const usdg = erc20(USDG);

await rpc.send("hardhat_impersonateAccount", [MORPHO]);
await rpc.send("hardhat_setBalance", [MORPHO, "0xDE0B6B3A7640000"]);
const morphoSigner = new ethers.JsonRpcSigner(rpc, MORPHO);
await (await erc20(USDG, morphoSigner).transfer(me, 10000n * ONE)).wait();

const deploy = async (path, args) => {
  const art = JSON.parse(readFileSync(path, "utf8"));
  const c = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(...args);
  await c.waitForDeployment();
  return c;
};
const bundler = await deploy("./artifacts/contracts/MerkleBundler.sol/MerkleBundler.json", [USDG, TREASURY, 0]);
const adapter = await deploy("./artifacts/contracts/adapters/MorphoAdapter.sol/MorphoAdapter.json", [MORPHO, TREASURY]);
const bundlerAddr = await bundler.getAddress();
const adapterAddr = await adapter.getAddress();
await (await bundler.addAdapter(adapterAddr, "Morpho")).wait(); await (await adapter.setAuthorizedCaller(bundlerAddr)).wait();
console.log("bundler", bundlerAddr, "adapter", adapterAddr);

const steak = new ethers.Contract(STEAK_ADAPTER, ["function marketIds(uint256) view returns (bytes32)"], signer);
const morpho = new ethers.Contract(MORPHO, [
  "function idToMarketParams(bytes32) view returns (address,address,address,address,uint256)",
  "function position(bytes32,address) view returns (uint256,uint128,uint128)",
], signer);
const marketId = await steak.marketIds(4);
const params = [...await morpho.idToMarketParams(marketId)];
const data = ethers.AbiCoder.defaultAbiCoder().encode(["tuple(address,address,address,address,uint256)"], [params]);

const act = (actionType, adapter, tokenA, tokenB, amountA, d = "0x") =>
  ({ actionType, adapter, tokenA, tokenB, to: ZERO, amountA, amountB: 0n, deadline: 0n, data: d });

await (await usdg.approve(bundlerAddr, ethers.MaxUint256)).wait();
const actions = [
  act(6, ZERO, USDG, ZERO, 2000n * ONE),
  act(8, ZERO, VAULT, USDG, 1000n * ONE),
  act(11, adapterAddr, USDG, ZERO, 1000n * ONE, data),
];
const tx = await bundler.executeActions(actions, true, ZERO, 0, { value: ethers.parseEther("0.001") });
const rc = await tx.wait();
console.log("bundle tx", rc.hash, "gas", rc.gasUsed.toString());

const vault = erc20(VAULT);
console.log("vault shares", ethers.formatUnits(await vault.balanceOf(me), 18));
const pos = await morpho.position(marketId, me);
console.log("morpho supplyShares", pos[0].toString());
console.log("USDG left", ethers.formatUnits(await usdg.balanceOf(me), 6));
console.log(pos[0] > 0n && (await vault.balanceOf(me)) > 0n ? "BUNDLE PASS" : "BUNDLE FAIL");

import { ethers } from "ethers";
import { readFileSync } from "fs";
const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
const signer = await rpc.getSigner(0);
const me = await signer.getAddress();
const ZERO = ethers.ZeroAddress;
const NEW_TOKEN = "0x0000000000000000000000000000000000000001";
const ALL = ethers.MaxUint256;
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const UNI_FACTORY = "0x1f7d7550B1b028f7571E69A784071F0205FD2EfA";
const UNI_PM = "0x73991a25c818bf1f1128deaab1492d45638de0d3";
const UNI_ROUTER = "0xCaf681a66D020601342297493863E78C959E5cb2";
const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
const ONE = 1000000n;
const erc20 = (a, s = signer) => new ethers.Contract(a, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function transfer(address,uint256) returns (bool)",
  "function symbol() view returns (string)",
], s);
const usdg = erc20(USDG);
await rpc.send("hardhat_impersonateAccount", [TREASURY]);
await rpc.send("hardhat_setBalance", [TREASURY, "0xDE0B6B3A7640000"]);
const ts = new ethers.JsonRpcSigner(rpc, TREASURY);
const deploy = async (path, args) => {
  const art = JSON.parse(readFileSync(path, "utf8"));
  const c = await new ethers.ContractFactory(art.abi, art.bytecode, signer).deploy(...args);
  await c.waitForDeployment(); return c;
};
const factory = await deploy("./artifacts/contracts/MerkleTokenFactory.sol/MerkleTokenFactory.json", [TREASURY]);
const bundler = await deploy("./artifacts/contracts/MerkleBundler.sol/MerkleBundler.json", [USDG, TREASURY, 0]);
const adapter = await deploy("./artifacts/contracts/adapters/UniswapV3Adapter.sol/UniswapV3Adapter.json", [UNI_FACTORY, UNI_PM, UNI_ROUTER]);
const bAddr = await bundler.getAddress(), aAddr = await adapter.getAddress();
await (await bundler.setTokenFactory(await factory.getAddress())).wait();
await (await bundler.addAdapter(aAddr, "UniswapV3")).wait();
const morpho = "0x9D53d5E3bd5E8d4Cbfa6DB1ca238AEA02E651010";
await rpc.send("hardhat_impersonateAccount", [morpho]);
await rpc.send("hardhat_setBalance", [morpho, "0xDE0B6B3A7640000"]);
await (await erc20(USDG, new ethers.JsonRpcSigner(rpc, morpho)).transfer(me, 2000n * ONE)).wait();
await (await usdg.approve(bAddr, ALL)).wait();
const coder = ethers.AbiCoder.defaultAbiCoder();
const tokenData = coder.encode(["string","string","uint256","uint8","bool","string"],
  ["Merkle Test", "MTEST", 1000000n, 18, false, ""]);
const poolData = coder.encode(["uint24","uint160"], [3000, 0]);
const lpData = coder.encode(["uint24","int24","int24"], [3000, -887220, 887220]);
const act = (actionType, adapter, tokenA, tokenB, amountA, amountB = 0n, d = "0x") =>
  ({ actionType, adapter, tokenA, tokenB, to: ZERO, amountA, amountB, deadline: BigInt(Math.floor(Date.now()/1000) + 3600), data: d });
const tx = await bundler.executeActions([
  act(6, ZERO, USDG, ZERO, 1000n * ONE),
  act(10, ZERO, ZERO, ZERO, 0n, 0n, tokenData),
  act(7, aAddr, NEW_TOKEN, USDG, ethers.parseEther("100000"), 1000n * ONE, poolData),
  act(2, aAddr, NEW_TOKEN, USDG, ethers.parseEther("100000"), 1000n * ONE, lpData),
], true, ZERO, 0, { value: ethers.parseEther("0.011") });
const rc = await tx.wait();
const token = await factory.getAllTokens().then(t => t[t.length - 1]);
const uniFactory = new ethers.Contract(UNI_FACTORY, ["function getPool(address,address,uint24) view returns (address)"], signer);
const pool = await uniFactory.getPool(token, USDG, 3000);
const pm = new ethers.Contract(UNI_PM, ["function balanceOf(address) view returns (uint256)"], signer);
console.log("gas", rc.gasUsed.toString());
console.log("token", token, await erc20(token).symbol());
console.log("pool", pool);
console.log("my token balance", ethers.formatEther(await erc20(token).balanceOf(me)));
console.log("my LP NFTs", (await pm.balanceOf(me)).toString());
console.log(pool !== ZERO && (await pm.balanceOf(me)) > 0n ? "TOKEN FACTORY PASS" : "TOKEN FACTORY FAIL");

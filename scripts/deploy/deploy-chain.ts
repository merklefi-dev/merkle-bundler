import { ethers } from "ethers";
import * as dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
const ENTRY_POINT = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";

const CHAINS: Record<string, { rpc: string; chainId: number; weth: string | null }> = {
  robinhood: { rpc: "https://robinhood-sepolia-rpc.publicnode.com", chainId: 46630, weth: null },
  base: { rpc: "https://sepolia.base.org", chainId: 84532, weth: "0x4200000000000000000000000000000000000006" },
};

function artifact(name: string) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, "../../artifacts/contracts", name + ".sol", name + ".json"), "utf8"));
}

async function deploy(signer: any, name: string, args: any[]) {
  const a = artifact(name);
  const c: any = await new ethers.ContractFactory(a.abi, a.bytecode, signer).deploy(...args);
  await c.waitForDeployment();
  const addr = await c.getAddress();
  console.log(name + ":", addr);
  return c;
}

async function main() {
  const key = process.env.CHAIN || "robinhood";
  const cfg = CHAINS[key];
  if (!cfg) throw new Error("CHAIN must be robinhood or base");
  const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true });
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  console.log("Chain:", key, cfg.chainId);
  console.log("Deploying with:", signer.address);
  console.log("Balance:", ethers.formatEther(await provider.getBalance(signer.address)), "ETH");
  const epCode = await provider.getCode(ENTRY_POINT);
  console.log("EntryPoint v0.7 code length:", epCode.length);

  let weth = cfg.weth;
  if (!weth) {
    const w = await deploy(signer, "MerkleWETH", []);
    weth = await w.getAddress();
  } else {
    console.log("WETH canonical:", weth);
  }

  const usdg = await deploy(signer, "MerkleToken", ["Mock USDG", "USDG", 1000000, 6, signer.address, true, ""]);
  const oracle = await deploy(signer, "MerkleMockOracle", [3000n * 100000000n]);
  const factory = await deploy(signer, "MerkleTokenFactory", [TREASURY]);
  const bundler = await deploy(signer, "MerkleBundler", [weth, TREASURY, ethers.parseEther("0.000005")]);
  await (await bundler.setTokenFactory(await factory.getAddress())).wait();
  console.log("TokenFactory set on bundler");

  const paymaster = await deploy(signer, "MerklePaymaster", [ENTRY_POINT, await usdg.getAddress(), await oracle.getAddress(), TREASURY, await bundler.getAddress()]);
  await (await paymaster.deposit({ value: ethers.parseEther("0.005") })).wait();
  await (await signer.sendTransaction({ to: await paymaster.getAddress(), value: ethers.parseEther("0.002") })).wait();
  console.log("Paymaster funded");
  console.log("DONE", key);
  console.log("WETH =", weth);
  console.log("USDG =", await usdg.getAddress());
  console.log("ORACLE =", await oracle.getAddress());
  console.log("FACTORY =", await factory.getAddress());
  console.log("BUNDLER =", await bundler.getAddress());
  console.log("PAYMASTER =", await paymaster.getAddress());
}
main().catch((e) => { console.error(e); process.exit(1); });
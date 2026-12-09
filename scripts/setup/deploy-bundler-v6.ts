import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "";
const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
const MIN_TIP = ethers.parseEther("0.000001");

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  console.log("Deployer:", wallet.address);
  const artifact = JSON.parse(
    fs.readFileSync("artifacts/contracts/MerkleBundlerV6.sol/MerkleBundlerV6.json", "utf8")
  );
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const bundler = await factory.deploy(WETH, TREASURY, MIN_TIP);
  await bundler.waitForDeployment();
  const address = await bundler.getAddress();
  console.log("MerkleBundlerV6:", address);
  const adapters = [
    ["UniswapV3", "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23"],
    ["CamelotV3", "0xc067521A7C60f9379475959FB20E4c7b55FA2F06"],
    ["CamelotV2", "0xBe65710Afb2461A63A45749a78b4623F1d0B1918"],
    ["PancakeV3", "0xAbcC685Ef8DfadAF296120df56f680C6c6a39062"],
    ["SushiV3", "0x16672cAA148BAf917c8ccF2A403A18049CF87193"],
  ] as const;
  for (const [name, addr] of adapters) {
    const tx = await bundler.addAdapter(addr, name);
    await tx.wait();
    console.log(`Adapter added: ${name} ${addr}`);
  }
  console.log("DONE V6:", address);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
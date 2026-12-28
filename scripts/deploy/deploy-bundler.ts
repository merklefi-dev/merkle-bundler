import { ethers } from "ethers";
import * as dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc");
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  console.log("Deploying with:", await signer.getAddress());

  const artifact = JSON.parse(fs.readFileSync(path.join(__dirname, "../../artifacts/contracts/MerkleBundler.sol/MerkleBundler.json"), "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const bundler: any = await factory.deploy(
    "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a",
    "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426",
    ethers.parseEther("0.000005")
  );
  await bundler.waitForDeployment();
  const addr = await bundler.getAddress();
  console.log("MerkleBundler deployed:", addr);

  await (await bundler.setTokenFactory("0xC2F679445aa4d950959455B36a490872A4Dbd0d7")).wait();
  const adapters = [
    { addr: "0x2C0C6bb359E89B14C1b514820914AB2BE73b06a1", name: "UniswapV3" },
    { addr: "0xc74f2B33D9B1A8E00c3178FFe2AbbE88f617cD30", name: "CamelotV3" },
    { addr: "0xBe65710Afb2461A63A45749a78b4623F1d0B1918", name: "CamelotV2" },
    { addr: "0xAbcC685Ef8DfadAF296120df56f680C6c6a39062", name: "PancakeV3" },
    { addr: "0x16672cAA148BAf917c8ccF2A403A18049CF87193", name: "SushiV3" },
    { addr: "0xc2cEE5864d7D4a989ED59c3031E0c1703814132D", name: "Morpho" },
  ];
  for (const a of adapters) {
    console.log("Adding adapter:", a.name);
    await (await bundler.addAdapter(a.addr, a.name)).wait();
  }
  const morphoAdapter: any = new ethers.Contract("0xc2cEE5864d7D4a989ED59c3031E0c1703814132D", ["function setAuthorizedCaller(address)"], signer);
  await (await morphoAdapter.setAuthorizedCaller(addr)).wait();
  console.log("Morpho authorizedCaller set");
  console.log("DONE");
  console.log("BUNDLER =", addr);
}
main().catch((e) => { console.error(e); process.exit(1); });



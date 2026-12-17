import { ethers } from "ethers";
import * as dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadArtifact(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, rel), "utf8"));
}

async function main() {
  const rpc = process.env.RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc";
  const provider = new ethers.JsonRpcProvider(rpc);
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  console.log("Deploying with:", await signer.getAddress());

  const camelotArtifact = loadArtifact("../../artifacts/contracts/adapters/CamelotV3AdapterV2.sol/CamelotV3AdapterV2.json");
  const camelotFactory = new ethers.ContractFactory(camelotArtifact.abi, camelotArtifact.bytecode, signer);
  const camelot = await camelotFactory.deploy(
    "0x171B925C51565F5D2a7d8C494ba3188D304EFD93",
    "0xe49ef2F48539EA7498605CC1B3a242042cb5FC83",
    "0x79EA6cB3889fe1FC7490A1C69C7861761d882D4A"
  );
  await camelot.waitForDeployment();
  const camelotAddress = await camelot.getAddress();
  console.log("CamelotV3AdapterV2 deployed:", camelotAddress);

  const weth = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const treasury = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const tokenFactory = "0xC2F679445aa4d950959455B36a490872A4Dbd0d7";
  const minTip = ethers.parseEther("0.000005");

  const artifact = loadArtifact("../../artifacts/contracts/MerkleBundlerV8.sol/MerkleBundlerV8.json");
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const bundler = await factory.deploy(weth, treasury, minTip);
  const deployTx = bundler.deploymentTransaction();
  await bundler.waitForDeployment();
  const bundlerAddress = await bundler.getAddress();
  console.log("MerkleBundlerV8 deployed:", bundlerAddress);
  if (deployTx) {
    const receipt = await deployTx.wait();
    console.log("Deploy block:", receipt?.blockNumber);
  }

  console.log("Setting token factory...");
  const tx1 = await bundler.setTokenFactory(tokenFactory);
  await tx1.wait();

  const adapters = [
    { addr: "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23", name: "UniswapV3" },
    { addr: camelotAddress, name: "CamelotV3" },
    { addr: "0xBe65710Afb2461A63A45749a78b4623F1d0B1918", name: "CamelotV2" },
    { addr: "0xAbcC685Ef8DfadAF296120df56f680C6c6a39062", name: "PancakeV3" },
    { addr: "0x16672cAA148BAf917c8ccF2A403A18049CF87193", name: "SushiV3" },
  ];

  for (const a of adapters) {
    console.log("Adding adapter:", a.name, a.addr);
    const tx = await bundler.addAdapter(a.addr, a.name);
    await tx.wait();
  }

  console.log("DONE");
  console.log("BUNDLER_V8 =", bundlerAddress);
  console.log("CAMELOT_V3_ADAPTER_V2 =", camelotAddress);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

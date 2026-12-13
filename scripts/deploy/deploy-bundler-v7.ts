import { ethers } from "ethers";
import * as dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const rpc = process.env.RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc";
  const provider = new ethers.JsonRpcProvider(rpc);
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  console.log("Deploying with:", await signer.getAddress());

  const weth = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const treasury = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const tokenFactory = "0xC2F679445aa4d950959455B36a490872A4Dbd0d7";
  const minTip = ethers.parseEther("0.000005");

  const artifactPath = path.join(__dirname, "../../artifacts/contracts/MerkleBundlerV7.sol/MerkleBundlerV7.json");
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const bundler = await factory.deploy(weth, treasury, minTip);
  await bundler.waitForDeployment();
  const bundlerAddress = await bundler.getAddress();
  console.log("MerkleBundlerV7 deployed:", bundlerAddress);

  console.log("Setting token factory...");
  const tx1 = await bundler.setTokenFactory(tokenFactory);
  await tx1.wait();
  console.log("Token factory set:", tokenFactory);

  const adapters = [
    { addr: "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23", name: "UniswapV3" },
    { addr: "0xc067521A7C60f9379475959FB20E4c7b55FA2F06", name: "CamelotV3" },
    { addr: "0xBe65710Afb2461A63A45749a78b4623F1d0B1918", name: "CamelotV2" },
    { addr: "0xAbcC685Ef8DfadAF296120df56f680C6c6a39062", name: "PancakeV3" },
    { addr: "0x16672cAA148BAf917c8ccF2A403A18049CF87193", name: "SushiV3" },
  ];

  for (const a of adapters) {
    console.log("Adding adapter:", a.name);
    const tx = await bundler.addAdapter(a.addr, a.name);
    await tx.wait();
  }

  console.log("Done. Update BUNDLER_V7 in sdk/src/constants.ts to:", bundlerAddress);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
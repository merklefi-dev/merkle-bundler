import { ethers } from "ethers";
import * as dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
const LLTV = ethers.parseEther("0.86");
const PRICE = 3000n * 10n ** 36n;

function loadArtifact(name: string) {
  const artifactPath = path.join(
    __dirname,
    "../../artifacts/contracts/mocks/MorphoImports.sol/" + name + ".json"
  );
  return JSON.parse(fs.readFileSync(artifactPath, "utf8"));
}

async function deploy(name: string, signer: ethers.Wallet, args: unknown[] = []) {
  const artifact = loadArtifact(name);
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const contract = await factory.deploy(...args);
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log(name + " deployed:", address);
  return new ethers.Contract(address, artifact.abi, signer);
}

async function main() {
  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc");
  const signer = new ethers.Wallet(process.env.PRIVATE_KEY as string, provider);
  const owner = await signer.getAddress();
  console.log("Deploying Morpho test stack with:", owner);

  const morpho = await deploy("MorphoTest", signer, [owner]);
  const irm = await deploy("IrmMockTest", signer);
  const oracle = await deploy("OracleMockTest", signer);

  const irmAddress = await irm.getAddress();
  const oracleAddress = await oracle.getAddress();

  console.log("Setting oracle price...");
  await (await oracle.setPrice(PRICE)).wait();

  console.log("Enabling IRM...");
  await (await morpho.enableIrm(irmAddress)).wait();

  console.log("Enabling LLTV 86%...");
  await (await morpho.enableLltv(LLTV)).wait();

  const marketParams = {
    loanToken: USDC,
    collateralToken: WETH,
    oracle: oracleAddress,
    irm: irmAddress,
    lltv: LLTV,
  };

  console.log("Creating market USDC/WETH...");
  await (await morpho.createMarket(marketParams)).wait();

  const marketId = ethers.keccak256(
    ethers.AbiCoder.defaultAbiCoder().encode(
      ["address", "address", "address", "address", "uint256"],
      [USDC, WETH, oracleAddress, irmAddress, LLTV]
    )
  );

  console.log("");
  console.log("MORPHO_TEST =", await morpho.getAddress());
  console.log("IRM_MOCK =", irmAddress);
  console.log("ORACLE_MOCK =", oracleAddress);
  console.log("MARKET_ID =", marketId);
  console.log("Market created. Loan: USDC, Collateral: WETH, LLTV: 86%, Price: 3000");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
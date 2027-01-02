import fs from "fs";
import { ethers } from "ethers";

const env = fs.readFileSync(".env", "utf8");
const pk = env.match(/^PRIVATE_KEY=(.+)$/m)?.[1]?.trim();
if (!pk) throw new Error("PRIVATE_KEY not found in .env");
const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
const CHAINS = [
  { id: 46630, name: "?entity-Robinhood¦canonical_name=Robinhood? Testnet", rpc: "https://robinhood-sepolia-rpc.publicnode.com" },
  { id: 84532, name: "Base Sepolia", rpc: "https://base-sepolia-rpc.publicnode.com" },
];
const JOBS = [
  { key: "COIN_REGISTRY", file: "artifacts/contracts/MerkleCoinRegistry.sol/MerkleCoinRegistry.json", args: [TREASURY] },
  { key: "METADATA_REGISTRY", file: "artifacts/contracts/MerkleMetadataRegistry.sol/MerkleMetadataRegistry.json", args: [] },
  { key: "LP_LOCKER", file: "artifacts/contracts/MerkleLpLocker.sol/MerkleLpLocker.json", args: [] },
];

for (const chain of CHAINS) {
  const provider = new ethers.JsonRpcProvider(chain.rpc, chain.id, { staticNetwork: true });
  const wallet = new ethers.Wallet(pk, provider);
  console.log(chain.name, "deployer", wallet.address);
  const depPath = "deployments/" + chain.id + ".json";
  const dep = JSON.parse(fs.readFileSync(depPath, "utf8"));
  for (const job of JOBS) {
    if (dep.contracts[job.key]) { console.log(job.key, "already", dep.contracts[job.key]); continue; }
    const artifact = JSON.parse(fs.readFileSync(job.file, "utf8"));
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
    const contract = await factory.deploy(...job.args);
    await contract.waitForDeployment();
    const addr = await contract.getAddress();
    dep.contracts[job.key] = addr;
    console.log(job.key, addr);
  }
  fs.writeFileSync(depPath, JSON.stringify(dep, null, 2) + "\n");
}
console.log("done");

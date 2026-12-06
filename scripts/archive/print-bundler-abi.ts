import * as fs from "fs";
import * as path from "path";

async function main() {
  // Find MerkleBundler artifact
  const candidates = [
    "artifacts/contracts/MerkleBundler.sol/MerkleBundler.json",
    "artifacts/contracts/MerkleBundler/MerkleBundler.json",
  ];
  let artifactPath = "";
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      artifactPath = c;
      break;
    }
  }
  if (!artifactPath) {
    // Search recursively
    const search = (dir: string): string => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          const found = search(full);
          if (found) return found;
        } else if (e.name === "MerkleBundler.json") {
          return full;
        }
      }
      return "";
    };
    artifactPath = search("artifacts");
  }
  console.log("Artifact:", artifactPath);
  if (!artifactPath) {
    console.log("MerkleBundler.json not found, run npx hardhat compile first");
    return;
  }

  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  const abi = artifact.abi as any[];
  console.log("\n=== ALL FUNCTIONS IN MerkleBundler ===");
  for (const item of abi) {
    if (item.type === "function") {
      const inputs = (item.inputs || []).map((i: any) => `${i.type} ${i.name}`).join(", ");
      console.log(`function ${item.name}(${inputs})`);
    }
  }

  console.log("\n=== ADAPTER FUNCTIONS ONLY ===");
  for (const item of abi) {
    if (item.type === "function" && item.name.toLowerCase().includes("adapter")) {
      console.log(JSON.stringify(item, null, 2));
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
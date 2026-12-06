import { network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Check Bundler ABI, wallet:", signer.address);

  const bundlerSaved = JSON.parse(fs.readFileSync("deployed-bundler-v2.json", "utf8"));
  const BUNDLER = ethers.getAddress(bundlerSaved.bundlerV2);
  console.log("Bundler:", BUNDLER);

  // Cari artifact Bundler V2
  const candidates = [
    "artifacts/contracts/MerkleBundlerV2.sol/MerkleBundlerV2.json",
    "artifacts/contracts/bundler/MerkleBundlerV2.sol/MerkleBundlerV2.json",
    "artifacts/contracts/MerkleBundlerV2.sol/MerkleBundlerV2.json",
  ];
  let abi: any = null;
  let foundPath = "";
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      abi = JSON.parse(fs.readFileSync(p, "utf8")).abi;
      foundPath = p;
      break;
    }
  }
  if (!abi) {
    // Cari rekursif di artifacts
    const walk = (dir: string): string | null => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          const r = walk(full);
          if (r) return r;
        } else if (e.name === "MerkleBundlerV2.json") {
          return full;
        }
      }
      return null;
    };
    const found = walk("artifacts");
    if (found) {
      abi = JSON.parse(fs.readFileSync(found, "utf8")).abi;
      foundPath = found;
    }
  }
  console.log("Artifact found:", foundPath || "NOT FOUND");
  if (!abi) {
    console.log("Artifact gak ketemu, paste isi contracts/MerkleBundlerV2.sol bagian register-nya");
    return;
  }

  console.log("\n--- Semua fungsi Bundler ---");
  for (const f of abi) {
    if (f.type === "function") {
      console.log(`- ${f.name}(${f.inputs.map((i: any) => `${i.type} ${i.name}`).join(", ")})`);
    }
  }

  // Cek apakah adapter baru udah registered
  const adapterSaved = JSON.parse(fs.readFileSync("deployed-adapter.json", "utf8"));
  const ADAPTER = ethers.getAddress(adapterSaved.adapter);
  console.log("\nNew adapter:", ADAPTER);
  const bundler = new ethers.Contract(BUNDLER, abi, signer);
  const checkNames = ["isAdapterRegistered", "isRegistered", "isAllowedAdapter", "allowedAdapters", "adapters", "isAdapter", "approvedAdapters"];
  for (const name of checkNames) {
    try {
      const res = await bundler[name](ADAPTER);
      console.log(`Check ${name}(adapter) =`, res);
    } catch {}
  }
  // Cek owner
  try {
    console.log("Bundler owner:", await bundler.owner());
  } catch {}
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
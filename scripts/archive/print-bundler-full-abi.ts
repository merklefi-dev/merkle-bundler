import fs from "fs";
import path from "path";

async function main() {
  const fp = path.join(process.cwd(), "artifacts/contracts/MerkleBundler.sol/MerkleBundler.json");
  const json = JSON.parse(fs.readFileSync(fp, "utf8"));
  console.log("==== ALL BUNDLER FUNCTIONS ====");
  for (const item of json.abi) {
    if (item.type === "function") {
      const inputs = (item.inputs || []).map((i: any) => `${i.type} ${i.name}`).join(", ");
      console.log(`- ${item.name}(${inputs}) -> ${item.stateMutability}`);
    }
    if (item.type === "constructor") {
      console.log("CONSTRUCTOR:", JSON.stringify(item.inputs, null, 2));
    }
    if (item.type === "error") {
      console.log(`ERROR ${item.name}(${(item.inputs || []).map((i: any) => `${i.type} ${i.name}`).join(", ")})`);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
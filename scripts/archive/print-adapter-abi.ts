import fs from "fs";
import path from "path";

async function main() {
  const candidates = [
    "artifacts/contracts/adapters/UniswapV3Adapter.sol/UniswapV3Adapter.json",
    "artifacts/contracts/UniswapV3Adapter.sol/UniswapV3Adapter.json",
    "artifacts/contracts/adapters/UniswapV3Adapter/UniswapV3Adapter.json",
  ];

  for (const p of candidates) {
    const full = path.join(process.cwd(), p);
    if (fs.existsSync(full)) {
      const json = JSON.parse(fs.readFileSync(full, "utf8"));
      console.log("Found artifact:", p);
      console.log("==== ALL FUNCTIONS ====");
      for (const item of json.abi) {
        if (item.type === "function") {
          const inputs = (item.inputs || []).map((i: any) => `${i.type} ${i.name}`).join(", ");
          console.log(`- ${item.name}(${inputs})`);
          // Print struct details if any tuple
          for (const inp of item.inputs || []) {
            if (inp.type === "tuple" || inp.type.startsWith("tuple")) {
              console.log("  struct:", JSON.stringify(inp.components, null, 2));
            }
          }
        }
      }
      console.log("==== CONSTRUCTOR ====");
      for (const item of json.abi) {
        if (item.type === "constructor") {
          console.log(JSON.stringify(item.inputs, null, 2));
        }
      }
      return;
    }
  }

  console.log("Artifact not found. List artifacts folder:");
  const base = path.join(process.cwd(), "artifacts/contracts");
  const walk = (dir: string) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, f.name);
      if (f.isDirectory()) walk(fp);
      else if (f.name.includes("UniswapV3Adapter")) console.log(fp);
    }
  };
  if (fs.existsSync(base)) walk(base);
  else console.log("No artifacts/contracts folder - run: npx hardhat compile");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
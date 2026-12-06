import fs from "fs";
import path from "path";

async function main() {
  const fp = path.join(process.cwd(), "contracts/adapters/UniswapV3Adapter.sol");
  if (!fs.existsSync(fp)) {
    console.log("Not found:", fp);
    console.log("Check contracts/ folder name");
    return;
  }
  const src = fs.readFileSync(fp, "utf8");
  console.log("==== FILE:", fp, "====");

  // Print swap function
  const swapIdx = src.indexOf("function swap");
  if (swapIdx === -1) {
    console.log("function swap not found");
    return;
  }
  // Print 3000 chars from swap start
  console.log(src.slice(swapIdx, swapIdx + 4000));
  console.log("\n==== SEARCH abi.decode in whole file ====");
  const lines = src.split("\n");
  lines.forEach((line, i) => {
    if (line.includes("abi.decode") || line.includes("decode")) {
      console.log(`Line ${i + 1}: ${line.trim()}`);
    }
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
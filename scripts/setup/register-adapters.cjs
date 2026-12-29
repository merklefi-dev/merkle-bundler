const fs = require("fs");
const { ethers } = require("ethers");

const env = {};
for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}

const BUNDLER = "0xfe0E7ccDf4039d3082253a7Ee513a42db64bacDa";
const ADAPTERS = {
  UniswapV3: "0x28f006145Ff437807adf3Bc588c84B0007223598",
  CamelotV3: "0x01b5a1cD1c95a7A0c1A23d69F8d28Cb6262635A9",
  CamelotV2: "0xDAB6e916d56A1E10AC00F5b49bDABc127993fc86",
  PancakeV3: "0x24E1c59afF0AC3648bDE1e6d5a780B4ad660631B",
  SushiV3: "0x16672cAA148BAf917c8ccF2A403A18049CF87193",
};

async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const wallet = new ethers.Wallet(env.PRIVATE_KEY, provider);
  const bundler = new ethers.Contract(BUNDLER, [
    "function isAdapter(address) view returns (bool)",
    "function addAdapter(address adapter, string name)",
  ], wallet);

  for (const [name, addr] of Object.entries(ADAPTERS)) {
    if (await bundler.isAdapter(addr)) { console.log(name, "already registered"); continue; }
    const tx = await bundler.addAdapter(addr, name);
    console.log(name, tx.hash);
    await tx.wait();
    console.log(name, "registered", await bundler.isAdapter(addr));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

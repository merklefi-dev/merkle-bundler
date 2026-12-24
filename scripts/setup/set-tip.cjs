const fs = require("fs");
const { ethers } = require("ethers");

const env = {};
for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}

const BUNDLER = "0x651dC64435a64F9e9E59A9a2aFA140C4A2B05565";
const PAYMASTER = "0xdb1ed3c50f52D4248Df2839AD6a33fE97Fa43735";
const BASE_TIP = ethers.parseEther("0.000005");
const PER_ACTION_TIP = ethers.parseEther("0.0000005");

const bundlerAbi = [
  "function getTipConfig() view returns (uint256,uint256,uint256,uint256)",
  "function previewDynamicTip(uint256,uint256) view returns (uint256)",
  "function setMinTip(uint256)",
  "function setBaseTip(uint256)",
  "function setPerActionTip(uint256)",
];
const paymasterAbi = [
  "function baseTip() view returns (uint256)",
  "function perActionTip() view returns (uint256)",
  "function setBaseTip(uint256)",
  "function setPerActionTip(uint256)",
];

async function send(label, current, target, fn) {
  if (current === target) { console.log(label, "already", ethers.formatEther(target)); return; }
  const tx = await fn(target);
  console.log(label, tx.hash);
  await tx.wait();
}

async function main() {
  const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const wallet = new ethers.Wallet(env.PRIVATE_KEY, provider);
  const bundler = new ethers.Contract(BUNDLER, bundlerAbi, wallet);
  const paymaster = new ethers.Contract(PAYMASTER, paymasterAbi, wallet);

  const before = await bundler.getTipConfig();
  console.log("BEFORE bundler min/base/perAction/gasShareBps:",
    ethers.formatEther(before[0]), ethers.formatEther(before[1]),
    ethers.formatEther(before[2]), before[3].toString());
  console.log("BEFORE paymaster base/perAction:",
    ethers.formatEther(await paymaster.baseTip()),
    ethers.formatEther(await paymaster.perActionTip()));

  await send("bundler.setMinTip", before[0], BASE_TIP, (v) => bundler.setMinTip(v));
  await send("bundler.setBaseTip", before[1], BASE_TIP, (v) => bundler.setBaseTip(v));
  await send("bundler.setPerActionTip", before[2], PER_ACTION_TIP, (v) => bundler.setPerActionTip(v));
  await send("paymaster.setBaseTip", await paymaster.baseTip(), BASE_TIP, (v) => paymaster.setBaseTip(v));
  await send("paymaster.setPerActionTip", await paymaster.perActionTip(), PER_ACTION_TIP, (v) => paymaster.setPerActionTip(v));

  const after = await bundler.getTipConfig();
  console.log("AFTER bundler min/base/perAction/gasShareBps:",
    ethers.formatEther(after[0]), ethers.formatEther(after[1]),
    ethers.formatEther(after[2]), after[3].toString());
  console.log("AFTER paymaster base/perAction:",
    ethers.formatEther(await paymaster.baseTip()),
    ethers.formatEther(await paymaster.perActionTip()));
  console.log("preview tip 2 actions:", ethers.formatEther(await bundler.previewDynamicTip(2, 0)));
  console.log("preview tip 5 actions:", ethers.formatEther(await bundler.previewDynamicTip(5, 0)));
}

main().catch((e) => { console.error(e); process.exit(1); });

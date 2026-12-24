const { ethers } = require("ethers");
const abi = [
  "function markupBps() view returns (uint256)",
  "function gasShareBps() view returns (uint256)",
  "function baseTip() view returns (uint256)",
];
(async () => {
  const p = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
  const pm = new ethers.Contract("0xdb1ed3c50f52D4248Df2839AD6a33fE97Fa43735", abi, p);
  console.log("markupBps  ", (await pm.markupBps()).toString());
  console.log("gasShareBps", (await pm.gasShareBps()).toString());
  console.log("baseTip    ", ethers.formatEther(await pm.baseTip()));
})().catch((e) => console.error(e.shortMessage || e.message));

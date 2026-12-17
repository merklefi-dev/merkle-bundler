const RPC = "https://arbitrum-sepolia-rpc.publicnode.com";
const ADDR = "0x35906D5aC4Dd02D748dcef54E80CF33db7D8EC50";
const TOPIC = "0xf72ceaf197139f7e4bacbdc7d71ec34" + "b94968ff6d62b9173d90636aeb150cc53";
const FROM = 338339479;
const TO = 338356603;
async function rpc(method, params) {
  const r = await fetch(RPC, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}
let tx = 0, tokens = 0, actions = 0n, tip = 0n;
for (let start = FROM; start <= TO; start += 50000) {
  const end = Math.min(start + 49999, TO);
  const logs = await rpc("eth_getLogs", [{ address: ADDR, topics: [TOPIC], fromBlock: "0x" + start.toString(16), toBlock: "0x" + end.toString(16) }]);
  for (const log of logs) {
    const d = log.data.slice(2);
    tx++;
    actions += BigInt("0x" + d.slice(0, 64));
    tip += BigInt("0x" + d.slice(128, 192));
  }
  const all = await rpc("eth_getLogs", [{ address: ADDR, fromBlock: "0x" + start.toString(16), toBlock: "0x" + end.toString(16) }]);
  for (const log of all) {
    if (log.topics.length === 4) { tokens++; tip += 1000000000000000n; }
  }
}
console.log("delta tx", tx);
console.log("delta tokens", tokens);
console.log("delta actions", actions.toString());
console.log("delta tip wei", tip.toString());
console.log("new baseline tx", 1033 + tx);
console.log("new baseline tokens", 322 + tokens);
console.log("new baseline actions", (4047n + actions).toString());
console.log("new baseline tip wei", (328952643903840000n + tip).toString());

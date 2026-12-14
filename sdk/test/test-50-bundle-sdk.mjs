import "dotenv/config";
import { ethers } from "ethers";
import { BUNDLER_V7, WETH, USDC, ADAPTERS, ACTIONS } from "../dist/constants.js";
import { executeBundle } from "../dist/executeBundle.js";

const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const deadline = Math.floor(Date.now() / 1000) + 3600;
const VAULT_ADDR = "0xb7C1B7658dB42126fDaC9b67Dbee6BE9013C2419";
const RUN = Date.now().toString().slice(-6); // <-- INI KUNCINYA, UNIK PER RUN

function pull(token, amount) {
  return { actionType: ACTIONS.PULL, adapter: ethers.ZeroAddress, tokenA: token, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: amount, amountB: 0n, deadline: 0, data: "0x" };
}
function aggregatePulls(actions) {
  const pulls = actions.filter((a) => a.actionType === ACTIONS.PULL);
  const rest = actions.filter((a) => a.actionType !== ACTIONS.PULL);
  rest.sort((a, b) => (a.actionType === ACTIONS.ADD_LP ? -1 : 0) - (b.actionType === ACTIONS.ADD_LP ? -1 : 0));
  const totals = new Map();
  for (const p of pulls) totals.set(p.tokenA, (totals.get(p.tokenA) || 0n) + BigInt(p.amountA.toString()));
  const merged = [...totals.entries()].map(([token, amt]) => pull(token, amt));
  return [...merged, ...rest];
}
function shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]);
const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, -887220, 887220]);

const poolC = new ethers.Contract("0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43", ["function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)"], provider);
const slot0 = await poolC.slot0();
const createPoolData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [10000, slot0[0]]);

const NAMES = { 0: "SEND", 1: "SWAP", 2: "ADD_LP", 3: "REMOVE_LP", 4: "WRAP", 5: "UNWRAP", 7: "CREATE_POOL", 8: "DEPOSIT_VAULT", 9: "WITHDRAW_VAULT", 10: "CREATE_TOKEN" };

function buildForAction(kind, i) {
  const smallEth = ethers.parseEther("0.001");
  const smallUsdc = ethers.parseUnits("0.001", 18);
  const smallWeth = ethers.parseEther("0.001");
  const lpUsdc = ethers.parseUnits("3", 18); // FIX: 0.001 WETH ~ 3 USDC, bukan 0.001 USDC
  switch (kind) {
    case 0: return [{ actionType: 0, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: wallet.address, amountA: smallEth, amountB: 0n, deadline: 0, data: "0x" }];
    case 1: return [pull(WETH, smallWeth), { actionType: 1, adapter: ADAPTERS.UniswapV3, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: smallWeth, amountB: 0n, deadline, data: swapData }];
    case 2: return [pull(WETH, smallWeth), pull(USDC, lpUsdc), { actionType: 2, adapter: ADAPTERS.UniswapV3, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: smallWeth, amountB: lpUsdc, deadline, data: lpData }];
    case 3: return [{ actionType: 3, adapter: ADAPTERS.UniswapV3, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: 4304n, amountB: 0n, deadline, data: "0x" }];
    case 4: return [{ actionType: 4, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: smallEth, amountB: 0n, deadline: 0, data: "0x" }];
    case 5: return [
      { actionType: 4, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: smallEth, amountB: 0n, deadline: 0, data: "0x" },
      { actionType: 5, adapter: ethers.ZeroAddress, tokenA: WETH, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: smallEth, amountB: 0n, deadline: 0, data: "0x" },
    ];
    case 7: return [{ actionType: 7, adapter: ADAPTERS.UniswapV3, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: 0n, amountB: 0n, deadline: 0, data: createPoolData }];
    case 8: return [pull(USDC, smallUsdc), { actionType: 8, adapter: ethers.ZeroAddress, tokenA: VAULT_ADDR, tokenB: USDC, to: ethers.ZeroAddress, amountA: smallUsdc, amountB: 0n, deadline: 0, data: "0x" }];
    case 9: return [pull(VAULT_ADDR, 100000n), { actionType: 9, adapter: ethers.ZeroAddress, tokenA: VAULT_ADDR, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: 100000n, amountB: 0n, deadline: 0, data: "0x" }];
    case 10: {
      // FIX: nama unik per run, biar gak duplikat sama run sebelumnya
      const name = `Test${RUN}${i}`;
      const symbol = `T${RUN}${i}`.slice(0, 10);
      const data = ethers.AbiCoder.defaultAbiCoder().encode(["string", "string", "uint256", "uint8", "bool", "string"], [name, symbol, ethers.parseEther("1000"), 18, false, ""]);
      return [{ actionType: 10, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: 0n, amountB: 0n, deadline: 0, data }];
    }
    default: return [];
  }
}

let pass = 0, fail = 0;
for (let i = 1; i <= 50; i++) {
  const atomic = i % 2 === 1;
  let actions = [];
  if (i <= 11) {
    const forced = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 0][i - 1];
    actions = buildForAction(forced, i);
  } else {
    const targetCount = randInt(2, 5);
    const pool = shuffle([0, 1, 2, 4, 5, 8, 10]);
    const picked = [];
    let cur = 0;
    for (const k of pool) {
      if (picked.length >= targetCount) break;
      if (cur >= 5) break;
      const expanded = buildForAction(k, i).filter((a) => a.actionType !== ACTIONS.PULL).length;
      if (cur + expanded > 5) continue;
      if (k === 2 && picked.includes(3)) continue;
      picked.push(k);
      cur += expanded;
    }
    if (picked.length === 0) picked.push(0);
    for (const k of picked) actions.push(...buildForAction(k, i));
  }

  actions = aggregatePulls(actions);

  const userActions = actions.filter((a) => a.actionType !== ACTIONS.PULL);
  const names = userActions.map((a) => NAMES[a.actionType]).join("+");
  try {
    const tx = await executeBundle(wallet, actions, { atomic });
    pass++;
    console.log(`Bundle ${i}/50 [${atomic ? "ATOMIC" : "NON-ATOMIC"}] [${names}] PASS ${tx.hash.slice(0, 18)}...`);
  } catch (e) {
    fail++;
    console.log(`Bundle ${i}/50 [${atomic ? "ATOMIC" : "NON-ATOMIC"}] [${names}] FAIL -> ${(e.reason || e.message || "").slice(0, 200)}`);
  }
}
console.log(`DONE 50 via SDK DIRECT`);
console.log(`TOTAL: PASS ${pass}/50 FAIL ${fail}/50`);
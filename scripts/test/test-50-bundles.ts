import { ethers } from "ethers";
import * as dotenv from "dotenv";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RPC_URL = process.env.RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "";
const SMART_ACCOUNT = process.env.SMART_ACCOUNT || "0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2";
const BUNDLER_V8 = "0x4EaC5DA2c4831521d26b526fe80C51F041e574c4";
const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
const ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";
const VAULT = "0xb7C1B7658dB42126fDaC9b67Dbee6BE9013C2419";
const PAYMASTER_V3 = "0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d";
const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
const POOL_WETH_USDC_3000 = "0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43";
const BUNDLER_ABI = JSON.parse(fs.readFileSync(path.join(__dirname, "../../artifacts/contracts/MerkleBundlerV8.sol/MerkleBundlerV8.json"), "utf8")).abi;
const ERC20_ABI = ["function allowance(address,address) view returns (uint256)", "function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)", "function transfer(address,uint256) returns (bool)"];
const ENTRYPOINT_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function getNonce(address,uint192) view returns (uint256)",
  "function getUserOpHash((address,uint256,bytes,bytes,uint256,uint256,uint256,uint256,uint256,bytes,bytes)) view returns (bytes32)",
  "function handleOps((address,uint256,bytes,bytes,uint256,uint256,uint256,uint256,uint256,bytes,bytes)[],address) returns (bool)"
];
const POOL_ABI = ["function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)"];
const SMART_ACCOUNT_ABI = ["function execute(address,uint256,bytes) returns (bytes)", "function owner() view returns (address)"];
const SEND = 0;
const SWAP = 1;
const ADD_LP = 2;
const REMOVE_LP = 3;
const WRAP = 4;
const UNWRAP = 5;
const PULL = 6;
const CREATE_POOL = 7;
const DEPOSIT_VAULT = 8;
const WITHDRAW_VAULT = 9;
const CREATE_TOKEN = 10;
const ACTION_NAMES: Record<number, string> = { 0: "SEND", 1: "SWAP", 2: "ADD_LP", 3: "REMOVE_LP", 4: "WRAP", 5: "UNWRAP", 6: "PULL", 7: "CREATE_POOL", 8: "DEPOSIT_VAULT", 9: "WITHDRAW_VAULT", 10: "CREATE_TOKEN" };
function randInt(min: number, max: number) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function shuffle<T>(arr: T[]): T[] { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function pull(token: string, amount: bigint) {
  return { actionType: PULL, adapter: ethers.ZeroAddress, tokenA: token, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: amount, amountB: 0, deadline: 0, data: "0x" };
}
// CORRECT FORMAT per decodePaymasterData: [20 bytes paymaster][32 bytes actionCount][32 bytes estimatedGasFee] = 84 bytes
function packPaymasterAndData(paymaster: string, actionCount: number, estimatedGasFee: bigint) {
  return ethers.solidityPacked(["address", "uint256", "uint256"], [paymaster, actionCount, estimatedGasFee]);
}
function aggregatePulls(actions: any[]) {
  const pulls = actions.filter((a) => a.actionType === PULL);
  const rest = actions.filter((a) => a.actionType !== PULL);
  rest.sort((a, b) => (a.actionType === ADD_LP ? -1 : 0) - (b.actionType === ADD_LP ? -1 : 0));
  const totals = new Map<string, bigint>();
  for (const p of pulls) {
    const k = p.tokenA;
    totals.set(k, (totals.get(k) || BigInt(0)) + BigInt(p.amountA.toString()));
  }
  const merged = [...totals.entries()].map(([token, amt]) => pull(token, amt));
  return [...merged, ...rest];
}
async function main() {
  if (!PRIVATE_KEY) throw new Error("PRIVATE_KEY missing");
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  const bundler = new ethers.Contract(BUNDLER_V8, BUNDLER_ABI, wallet);
  const entrypoint = new ethers.Contract(ENTRYPOINT, ENTRYPOINT_ABI, wallet);
  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]);
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, -887220, 887220]);
  const poolC = new ethers.Contract(POOL_WETH_USDC_3000, POOL_ABI, provider);
  const slot0 = await poolC.slot0();
  const sqrtPriceX96 = slot0[0];
  console.log("Pool sqrtPriceX96 for CREATE_POOL:", sqrtPriceX96.toString());
  const createPoolData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [10000, sqrtPriceX96]);
  const pmBefore = await entrypoint.balanceOf(PAYMASTER_V3);
  console.log("Paymaster deposit before:", ethers.formatEther(pmBefore), "ETH");
  const saCode = await provider.getCode(SMART_ACCOUNT);
  if (saCode === "0x") throw new Error("SMART_ACCOUNT has no code on Sepolia");
  const sa = new ethers.Contract(SMART_ACCOUNT, SMART_ACCOUNT_ABI, wallet);
  try {
    const owner = await sa.owner();
    console.log("Smart Account:", SMART_ACCOUNT, "| Owner:", owner, "| Owner == wallet?", owner.toLowerCase() === wallet.address.toLowerCase());
  } catch { console.log("Smart Account:", SMART_ACCOUNT); }
  const saBalBefore = await provider.getBalance(SMART_ACCOUNT);
  console.log("Smart Account ETH before:", ethers.formatEther(saBalBefore));
  if (saBalBefore < ethers.parseEther("0.05")) {
    console.log("Funding Smart Account 0.05 ETH from EOA for TIP...");
    const tx = await wallet.sendTransaction({ to: SMART_ACCOUNT, value: ethers.parseEther("0.05") });
    await tx.wait();
    console.log("Smart Account ETH sekarang:", ethers.formatEther(await provider.getBalance(SMART_ACCOUNT)));
  }
  // Top up USDC to SA to cover Paymaster: needs ~7-8 USDC per UserOp, top up to 100 USDC
  const usdcEOA = new ethers.Contract(USDC, ERC20_ABI, wallet);
  const saUsdcBal = await usdcEOA.balanceOf(SMART_ACCOUNT);
  const eoaUsdcBal = await usdcEOA.balanceOf(wallet.address);
  console.log("SA USDC:", ethers.formatUnits(saUsdcBal, 18), "| EOA USDC:", ethers.formatUnits(eoaUsdcBal, 18));
  if (saUsdcBal < ethers.parseUnits("100", 18) && eoaUsdcBal > ethers.parseUnits("100", 18)) {
    const need = ethers.parseUnits("100", 18) - saUsdcBal;
    console.log("Top up SA USDC:", ethers.formatUnits(need, 18), "from EOA...");
    const tx = await usdcEOA.transfer(SMART_ACCOUNT, need);
    await tx.wait();
    console.log("SA USDC sekarang:", ethers.formatUnits(await usdcEOA.balanceOf(SMART_ACCOUNT), 18));
  }
  const erc20Iface = new ethers.Interface(ERC20_ABI);
  const saAllow = async (token: string, spender: string) => {
    const c = new ethers.Contract(token, ERC20_ABI, provider);
    return await c.allowance(SMART_ACCOUNT, spender);
  };
  for (const [token, spender, label] of [[WETH, BUNDLER_V8, "WETH->Bundler"], [USDC, BUNDLER_V8, "USDC->Bundler"], [USDC, PAYMASTER_V3, "USDC->Paymaster"], [VAULT, BUNDLER_V8, "VaultShares->Bundler"]] as const) {
    const allow = await saAllow(token, spender);
    if (allow < BigInt("1000000000")) {
      console.log("SA approve:", label);
      const data = erc20Iface.encodeFunctionData("approve", [spender, ethers.MaxUint256]);
      const tx = await sa.execute(token, 0, data, { gasLimit: 500000 });
      await tx.wait();
    } else {
      console.log("SA approve sufficient:", label);
    }
  }
  for (const [tok, amt, label] of [[WETH, ethers.parseEther("2"), "WETH"], [USDC, ethers.parseUnits("2000", 18), "USDC"], [VAULT, BigInt("100000000"), "VAULT shares"]] as const) {
    const c = new ethers.Contract(tok, ERC20_ABI, wallet);
    const allow = await c.allowance(wallet.address, BUNDLER_V8);
    if (allow < amt) {
      console.log("EOA Approve to Bundler:", label);
      const tx = await c.approve(BUNDLER_V8, ethers.MaxUint256);
      await tx.wait();
    } else {
      console.log("EOA approve sufficient:", label);
    }
  }
  const vaultC = new ethers.Contract(VAULT, ERC20_ABI, provider);
  let myShares: bigint = BigInt(0);
  try { myShares = await vaultC.balanceOf(wallet.address); } catch {}
  console.log("My vault shares (EOA):", myShares.toString());
  const adapterC = new ethers.Contract(ADAPTER, ["function positionManager() view returns (address)", "function lastMintedTokenId() view returns (uint256)"], provider);
  const pmAddr = await adapterC.positionManager();
  const pm = new ethers.Contract(pmAddr, [
    "function ownerOf(uint256) view returns (address)",
    "function approve(address,uint256)",
    "function getApproved(uint256) view returns (address)",
    "function positions(uint256) view returns (uint96,address,address,address,uint24,int24,int24,uint128,uint256,uint256,uint128,uint128)"
  ], wallet);
  let removeTokenId = 0n;
  let removeLiquidityAmt = 0n;
  const lastTid = await adapterC.lastMintedTokenId();
  for (let tid = lastTid; tid > 0n && tid > lastTid - 300n; tid--) {
    try {
      if ((await pm.ownerOf(tid)) !== wallet.address) continue;
      const pos = await pm.positions(tid);
      const pair = [pos[2].toLowerCase(), pos[3].toLowerCase()];
      if (!pair.includes(WETH.toLowerCase()) || !pair.includes(USDC.toLowerCase())) continue;
      if (pos[7] === 0n) continue;
      removeTokenId = tid;
      removeLiquidityAmt = pos[7];
      break;
    } catch { continue; }
  }
  if (removeTokenId === 0n) throw new Error("No wallet-owned WETH/USDC LP NFT with liquidity found for REMOVE_LP test");
  console.log("REMOVE_LP target tokenId:", removeTokenId.toString(), "liquidity:", removeLiquidityAmt.toString());
  if ((await pm.getApproved(removeTokenId)) !== BUNDLER_V8) {
    console.log("Approving LP NFT to bundler...");
    await (await pm.approve(BUNDLER_V8, removeTokenId)).wait();
  }
  const covered = new Set<number>();
  let pass = 0; let fail = 0;
  let atomicPass = 0; let atomicTotal = 0;
  let nonAtomicPass = 0; let nonAtomicTotal = 0;
  let pmPass = 0; let pmFail = 0;
  let directPass = 0; let directFail = 0;
  const actionCount: Record<number, number> = {};
  const buildForAction = (kind: number, i: number, forPaymaster: boolean): any[] => {
    const smallEth = ethers.parseEther("0.001");
    // USDC decimals 18, so 0.001 USDC = 1e15, not 1e6
    const smallUsdc = ethers.parseUnits("0.001", 18);
    const smallWeth = ethers.parseEther("0.001");
    const to = forPaymaster ? SMART_ACCOUNT : wallet.address;
    switch (kind) {
      case SEND:
        return [{ actionType: SEND, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to, amountA: smallEth, amountB: 0, deadline: 0, data: "0x" }];
      case SWAP:
        return [pull(WETH, smallWeth), { actionType: SWAP, adapter: ADAPTER, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: smallWeth, amountB: 0, deadline, data: swapData }];
      case ADD_LP:
        return [pull(WETH, smallWeth), pull(USDC, ethers.parseUnits("2.5", 18)), { actionType: ADD_LP, adapter: ADAPTER, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: smallWeth, amountB: ethers.parseUnits("2.5", 18), deadline, data: lpData }];
      case REMOVE_LP:
        return [{ actionType: REMOVE_LP, adapter: ADAPTER, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: removeTokenId, amountB: removeLiquidityAmt, deadline, data: "0x" }];
      case WRAP:
        return [{ actionType: WRAP, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: smallEth, amountB: 0, deadline: 0, data: "0x" }];
      case UNWRAP:
        return [{ actionType: WRAP, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: smallEth, amountB: 0, deadline: 0, data: "0x" }, { actionType: UNWRAP, adapter: ethers.ZeroAddress, tokenA: WETH, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: smallEth, amountB: 0, deadline: 0, data: "0x" }];
      case CREATE_POOL:
        return [{ actionType: CREATE_POOL, adapter: ADAPTER, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: 0, amountB: 0, deadline: 0, data: createPoolData }];
      case DEPOSIT_VAULT:
        return [pull(USDC, smallUsdc), { actionType: DEPOSIT_VAULT, adapter: ethers.ZeroAddress, tokenA: VAULT, tokenB: USDC, to: ethers.ZeroAddress, amountA: smallUsdc, amountB: 0, deadline: 0, data: "0x" }];
      case WITHDRAW_VAULT: {
        const shares = BigInt("100000");
        return [pull(VAULT, shares), { actionType: WITHDRAW_VAULT, adapter: ethers.ZeroAddress, tokenA: VAULT, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: shares, amountB: 0, deadline: 0, data: "0x" }];
      }
      case CREATE_TOKEN: {
        const data = ethers.AbiCoder.defaultAbiCoder().encode(["string", "string", "uint256", "uint8", "bool", "string"], [`Test${i}`, `TST${i}`, ethers.parseEther("1000"), 18, false, ""]);
        return [{ actionType: CREATE_TOKEN, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: 0, amountB: 0, deadline: 0, data }];
      }
      default:
        return [pull(USDC, smallUsdc), { actionType: SEND, adapter: ethers.ZeroAddress, tokenA: USDC, tokenB: ethers.ZeroAddress, to, amountA: smallUsdc, amountB: 0, deadline: 0, data: "0x" }];
    }
  };
  async function executeViaPaymaster(actions: any[], atomic: boolean, userCount: number, createCount: number, extraEth: bigint) {
    const bundlerIface = new ethers.Interface(BUNDLER_ABI);
    const preview = await bundler.previewBundleCost(userCount, 0, createCount);
    const tip = preview[2];
    const totalValue = tip + extraEth;
    const innerCall = bundlerIface.encodeFunctionData("executeActions", [actions, atomic, ethers.ZeroAddress, 0]);
    const saIface = new ethers.Interface(SMART_ACCOUNT_ABI);
    const callData = saIface.encodeFunctionData("execute", [BUNDLER_V8, totalValue, innerCall]);
    const nonce = await entrypoint.getNonce(SMART_ACCOUNT, 0);
    // FIX: actionCount = userCount, estimatedGasFee = 0
    const paymasterAndData = packPaymasterAndData(PAYMASTER_V3, userCount, BigInt(0));
    // FIX GAS: Lower to fit maxCostEth in SA USDC 18.43
    // Before: (5M+1M+100k)*2 gwei = 0.0122 ETH -> ~35 USDC -> InsufficientUSDC
    // After: (2M+500k+50k)*1 gwei = 0.00255 ETH -> ~7.3 USDC -> passes
    const userOp: any[] = [
      SMART_ACCOUNT,
      nonce,
      "0x",
      callData,
      2000000,
      500000,
      50000,
      ethers.parseUnits("1", "gwei"),
      ethers.parseUnits("0.1", "gwei"),
      paymasterAndData,
      "0x",
    ];
    const userOpHash = await entrypoint.getUserOpHash(userOp);
    const sig = await wallet.signMessage(ethers.getBytes(userOpHash));
    userOp[10] = sig;
    const tx = await entrypoint.handleOps([userOp], wallet.address, { gasLimit: 3000000 });
    const receipt = await tx.wait();
    return { tx, receipt };
  }
  for (let i = 1; i <= 50; i++) {
    const atomic = i % 2 === 1;
    const isPaymasterBundle = i % 5 === 0;
    let actions: any[] = [];
    if (i <= 11) {
      const forced = [SEND, SWAP, ADD_LP, REMOVE_LP, WRAP, UNWRAP, CREATE_POOL, DEPOSIT_VAULT, WITHDRAW_VAULT, CREATE_TOKEN, SEND][i - 1];
      actions = buildForAction(forced, i, isPaymasterBundle);
    } else {
      const targetCount = randInt(2, 5);
      const pool = shuffle([SEND, SWAP, ADD_LP, WRAP, UNWRAP, DEPOSIT_VAULT, CREATE_TOKEN]);
      const picked: number[] = [];
      let curUserCount = 0;
      for (const k of pool) {
        if (picked.length >= targetCount) break;
        if (curUserCount >= 5) break;
        const expanded = buildForAction(k, i, isPaymasterBundle).filter((a) => a.actionType !== PULL).length;
        if (curUserCount + expanded > 5) continue;
        if (k === ADD_LP && picked.includes(REMOVE_LP)) continue;
        picked.push(k);
        curUserCount += expanded;
      }
      if (picked.length === 0) picked.push(SEND);
      for (const k of picked) {
        actions.push(...buildForAction(k, i, isPaymasterBundle));
      }
    }
    actions = aggregatePulls(actions);
    const userActions = actions.filter((a) => a.actionType !== PULL);
    const createCount = actions.filter((a) => a.actionType === CREATE_TOKEN).length;
    const userCount = userActions.length;
    let extraEth = BigInt(0);
    for (const a of userActions) {
      if (a.actionType === SEND && a.tokenA === ethers.ZeroAddress) extraEth += BigInt(a.amountA.toString());
      if (a.actionType === WRAP) extraEth += BigInt(a.amountA.toString());
    }
    for (const a of userActions) { covered.add(a.actionType); actionCount[a.actionType] = (actionCount[a.actionType] || 0) + 1; }
    if (atomic) atomicTotal++; else nonAtomicTotal++;
    const tag = isPaymasterBundle ? "PAYMASTER" : "DIRECT";
    const names = userActions.map((a) => ACTION_NAMES[a.actionType]).join("+");
    try {
      if (isPaymasterBundle) {
        const pmBalBefore = await entrypoint.balanceOf(PAYMASTER_V3);
        const saBalBeforeTx = await provider.getBalance(SMART_ACCOUNT);
        const { tx, receipt } = await executeViaPaymaster(actions, atomic, userCount, createCount, extraEth);
        const pmBalAfter = await entrypoint.balanceOf(PAYMASTER_V3);
        const spent = pmBalBefore - pmBalAfter;
        if (receipt?.status === 1) {
          pass++; pmPass++;
          if (atomic) atomicPass++; else nonAtomicPass++;
          console.log(`Bundle ${i}/50 [${atomic ? "atomic" : "non-atomic"} ${userCount}act ${names}] [PAYMASTER] PASS ${tx.hash.slice(0, 18)}... | Paymaster spent: ${ethers.formatEther(spent)} ETH | Deposit: ${ethers.formatEther(pmBalAfter)} ETH | SA ETH: ${ethers.formatEther(saBalBeforeTx)} -> ${ethers.formatEther(await provider.getBalance(SMART_ACCOUNT))}`);
        } else {
          fail++; pmFail++;
          console.log(`Bundle ${i}/50 [${atomic ? "atomic" : "non-atomic"} ${names}] [PAYMASTER] FAIL status=0 ${tx.hash}`);
        }
      } else {
        const preview = await bundler.previewBundleCost(userCount, 0, createCount);
        const total = preview[2] + extraEth;
        const tx = await bundler.executeActions(actions, atomic, ethers.ZeroAddress, 0, { value: total, gasLimit: 5000000 });
        const receipt = await tx.wait();
        if (receipt?.status === 1) {
          pass++; directPass++;
          if (atomic) atomicPass++; else nonAtomicPass++;
          console.log(`Bundle ${i}/50 [${atomic ? "atomic" : "non-atomic"} ${userCount}act ${names} extraEth=${ethers.formatEther(extraEth)}] [DIRECT] PASS ${tx.hash.slice(0, 18)}...`);
        } else {
          fail++; directFail++;
          console.log(`Bundle ${i}/50 [${atomic ? "atomic" : "non-atomic"} ${userCount}act ${names}] [DIRECT] FAIL status=0 ${tx.hash}`);
        }
      }
    } catch (e: any) {
      fail++;
      if (isPaymasterBundle) pmFail++; else directFail++;
      console.log(`Bundle ${i}/50 [${atomic ? "atomic" : "non-atomic"} ${names}] [${tag}] FAIL ->`, (e?.reason || e?.message || "").slice(0, 280));
    }
    if (i % 5 === 0) {
      const pmBal = await entrypoint.balanceOf(PAYMASTER_V3);
      console.log(`--- Checkpoint ${i}/50 | Paymaster deposit: ${ethers.formatEther(pmBal)} ETH | PASS: ${pass} FAIL: ${fail} | Direct: ${directPass}/${directPass + directFail} Paymaster: ${pmPass}/${pmPass + pmFail} | Covered: ${[...covered].map((k) => ACTION_NAMES[k]).join(",")} ---`);
    }
  }
  const pmAfter = await entrypoint.balanceOf(PAYMASTER_V3);
  console.log(`\nDONE 50 bundles: PASS ${pass}/50 FAIL ${fail}/50`);
  console.log(`Atomic: ${atomicPass}/${atomicTotal} | Non-atomic: ${nonAtomicPass}/${nonAtomicTotal}`);
  console.log(`Direct: ${directPass} PASS / ${directFail} FAIL | Paymaster: ${pmPass} PASS / ${pmFail} FAIL`);
  console.log(`Paymaster deposit: before ${ethers.formatEther(pmBefore)} ETH -> after ${ethers.formatEther(pmAfter)} ETH | Used: ${ethers.formatEther(pmBefore - pmAfter)} ETH`);
  console.log(`Smart Account ETH after: ${ethers.formatEther(await provider.getBalance(SMART_ACCOUNT))}`);
  console.log(`Coverage:`);
  for (let k = 0; k <= 10; k++) {
    if (k === 6) continue;
    console.log(`  ${ACTION_NAMES[k]}: ${actionCount[k] || 0}x ${covered.has(k) ? "COVERED" : "MISSING"}`);
  }
  const missing = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10].filter((k) => !covered.has(k));
  if (missing.length === 0) console.log("ALL ACTIONS COVERED");
  else console.log("MISSING:", missing.map((k) => ACTION_NAMES[k]).join(", "));
}
main().catch((e) => { console.error(e); process.exit(1); });
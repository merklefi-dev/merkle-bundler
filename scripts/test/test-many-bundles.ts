import "dotenv/config";
import { ethers } from "ethers";
import * as fs from "fs";

const RPC = "https://sepolia-rollup.arbitrum.io/rpc";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "";
const BUNDLER = "0xac684F956ED2b95Fb0555f4F1fC650fAa3fE6AB3";
const PAYMASTER = "0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf";
const SMART_ACCOUNT = "0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2";
const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
const MOCK_VAULT = "0xd1a103f49e9748e1b29FA0F92557ECEDC5243aEc";
const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";
const SPYx = "0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313";
const TSLAx = "0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea";
const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
const ADAPTER_UNISWAP = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";

const SEND = 0, SWAP = 1, ADD_LP = 2, REMOVE_LP = 3, WRAP = 4, UNWRAP = 5, PULL = 6, CREATE_POOL = 7, DEPOSIT_VAULT = 8, WITHDRAW_VAULT = 9;
const NAMES: Record<number, string> = { 0: "SEND", 1: "SWAP", 2: "ADD_LP", 3: "REMOVE_LP", 4: "WRAP", 5: "UNWRAP", 6: "PULL", 7: "CREATE_POOL", 8: "DEPOSIT_VAULT", 9: "WITHDRAW_VAULT" };
const ALL = ethers.MaxUint256;
const TIP = ethers.parseEther("0.0000015");
function rand(min: number, max: number) { return Math.floor(Math.random() * (max - min + 1)) + min; }

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  console.log("Tester:", wallet.address);
  const artifact = JSON.parse(fs.readFileSync("artifacts/contracts/MerkleBundlerV6.sol/MerkleBundlerV6.json", "utf8"));
  const bundler = new ethers.Contract(BUNDLER, artifact.abi, wallet);
  const bundlerIface = new ethers.Interface(artifact.abi);
  const pull = (token: string, amount: bigint) => ({ actionType: PULL, adapter: ethers.ZeroAddress, tokenA: token, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: amount, amountB: 0, deadline: 0, data: "0x" });
  const dl = () => Math.floor(Date.now() / 1000) + 600;
  const lpData = () => ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24"], [3000, 0]);
  const SQRT_1_1 = 79228162514264337593543950336n;
  const poolData = (fee: number) => ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [fee, SQRT_1_1]);

  const mk = (to: string, type: number): { pulls: any[]; act: any } => {
    switch (type) {
      case SEND: return { pulls: [pull(USDC, ethers.parseUnits("0.1", 6))], act: { actionType: SEND, adapter: ethers.ZeroAddress, tokenA: USDC, tokenB: ethers.ZeroAddress, to, amountA: ethers.parseUnits("0.1", 6), amountB: 0, deadline: 0, data: "0x" } };
      case SWAP: return { pulls: [pull(USDC, ethers.parseUnits("0.2", 6))], act: { actionType: SWAP, adapter: ADAPTER_UNISWAP, tokenA: USDC, tokenB: NVDAx, to: ethers.ZeroAddress, amountA: ethers.parseUnits("0.2", 6), amountB: 0, deadline: dl(), data: "0x" } };
      case ADD_LP: return { pulls: [pull(WETH, ethers.parseEther("0.05")), pull(USDC, ethers.parseUnits("75", 6))], act: { actionType: ADD_LP, adapter: ADAPTER_UNISWAP, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: ethers.parseEther("0.05"), amountB: ethers.parseUnits("75", 6), deadline: dl(), data: lpData() } };
      case REMOVE_LP: return { pulls: [], act: { actionType: REMOVE_LP, adapter: ADAPTER_UNISWAP, tokenA: WETH, tokenB: USDC, to: ethers.ZeroAddress, amountA: ethers.parseUnits("0.001", 18), amountB: 0, deadline: dl(), data: lpData() } };
      case WRAP: return { pulls: [], act: { actionType: WRAP, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: ethers.parseEther("0.0001"), amountB: 0, deadline: 0, data: "0x" } };
      case UNWRAP: return { pulls: [], act: { actionType: UNWRAP, adapter: ethers.ZeroAddress, tokenA: WETH, tokenB: ethers.ZeroAddress, to: ethers.ZeroAddress, amountA: ALL, amountB: 0, deadline: 0, data: "0x" } };
      case CREATE_POOL: return { pulls: [], act: { actionType: CREATE_POOL, adapter: ADAPTER_UNISWAP, tokenA: TSLAx, tokenB: USDC, to: ethers.ZeroAddress, amountA: 0, amountB: 0, deadline: 0, data: poolData(500) } };
      case DEPOSIT_VAULT: return { pulls: [pull(USDC, ethers.parseUnits("0.1", 6))], act: { actionType: DEPOSIT_VAULT, adapter: ethers.ZeroAddress, tokenA: USDC, tokenB: MOCK_VAULT, to: ethers.ZeroAddress, amountA: ethers.parseUnits("0.1", 6), amountB: 0, deadline: 0, data: "0x" } };
      case WITHDRAW_VAULT: return { pulls: [], act: { actionType: WITHDRAW_VAULT, adapter: ethers.ZeroAddress, tokenA: MOCK_VAULT, tokenB: USDC, to: ethers.ZeroAddress, amountA: ethers.parseUnits("0.05", 18), amountB: 0, deadline: 0, data: "0x" } };
      default: return { pulls: [], act: { actionType: SEND, adapter: ethers.ZeroAddress, tokenA: USDC, tokenB: ethers.ZeroAddress, to, amountA: 1, amountB: 0, deadline: 0, data: "0x" } };
    }
  };

  const entrypoint = new ethers.Contract(ENTRYPOINT, [
    "function getNonce(address,uint192) view returns (uint256)",
    "function getUserOpHash(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature)) view returns (bytes32)",
    "function handleOps(tuple(address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature)[], address)"
  ], wallet);
  const smartAccount = new ethers.Contract(SMART_ACCOUNT, ["function execute(address,uint256,bytes) returns (bytes)"], wallet);

  for (let b = 1; b <= 15; b++) {
    const isPaymaster = b >= 11;
    const to = isPaymaster ? SMART_ACCOUNT : wallet.address;
    let types: number[] = [];
    if (b === 1) types = [SEND, SWAP];
    else if (b === 2) types = [ADD_LP, SEND];
    else if (b === 3) types = [REMOVE_LP, SWAP];
    else if (b === 4) types = [WRAP, UNWRAP];
    else if (b === 5) types = [CREATE_POOL];
    else if (b === 6) types = [DEPOSIT_VAULT, WITHDRAW_VAULT];
    else if (b === 7) types = [DEPOSIT_VAULT, SWAP];
    else if (b === 8) types = [WITHDRAW_VAULT, SEND];
    else if (b === 9) types = [ADD_LP, DEPOSIT_VAULT];
    else if (b === 10) types = [SWAP, SEND, WRAP];
    else {
      const c = rand(2, 5);
      while (types.length < c) { const t = rand(0, 5); if (!types.includes(t)) types.push(t); }
      if (!types.includes(DEPOSIT_VAULT) && b === 13) types.push(DEPOSIT_VAULT);
    }
    const actions: any[] = [];
    for (const t of types) { const m = mk(to, t); actions.push(...m.pulls); actions.push(m.act); }
    console.log(`\nBundle ${b} [${isPaymaster ? "PAYMASTER" : "EOA"}, ${types.length} actions]: ${types.map(t => NAMES[t]).join(" + ")}`);
    try {
      if (!isPaymaster) {
        const tx = await bundler.executeActions(actions, false, ethers.ZeroAddress, { value: TIP });
        const rc = await tx.wait();
        console.log(`Bundle ${b} OK tx: ${rc.hash}`);
      } else {
        const callData = bundlerIface.encodeFunctionData("executeActions", [actions, false, ethers.ZeroAddress]);
        const saCallData = smartAccount.interface.encodeFunctionData("execute", [BUNDLER, TIP, callData]);
        const nonce = await entrypoint.getNonce(SMART_ACCOUNT, 0);
        const userOp: any = {
          sender: SMART_ACCOUNT,
          nonce,
          initCode: "0x",
          callData: saCallData,
          callGasLimit: 300000,
          verificationGasLimit: 300000,
          preVerificationGas: 50000,
          maxFeePerGas: ethers.parseUnits("2", "gwei"),
          maxPriorityFeePerGas: ethers.parseUnits("1", "gwei"),
          paymasterAndData: PAYMASTER,
          signature: "0x"
        };
        const hash = await entrypoint.getUserOpHash(userOp);
        userOp.signature = await wallet.signMessage(ethers.getBytes(hash));
        const tx = await entrypoint.handleOps([userOp], wallet.address, { gasLimit: 1000000 });
        const rc = await tx.wait();
        console.log(`Bundle ${b} OK Paymaster tx: ${rc.hash}`);
      }
    } catch (e: any) { console.log(`Bundle ${b} FAIL: ${e.message?.slice(0, 300)}`); }
  }
  console.log("\nDONE 15 BUNDLES FIXED");
}
main().catch((e) => { console.error(e); process.exit(1); });

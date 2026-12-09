import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  const user = await signer.getAddress();
  console.log("Signer:", user);

  const BUNDLER = "0xa164F11dC883Cb740303CC744C297B9fEB3dF978";
  const ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";
  const FACTORY = "0xC2F679445aa4d950959455B36a490872A4Dbd0d7";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const SPYx = "0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313";
  const ZERO = "0x0000000000000000000000000000000000000000";

  const SEND = 0;
  const SWAP = 1;
  const ADD_LP = 2;
  const REMOVE_LP = 3;
  const WRAP = 4;
  const UNWRAP = 5;
  const PULL = 6;
  const CREATE_POOL = 7;

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const empty = "0x";

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable",
      "function getTipConfig() view returns (uint256 minTip, uint256 baseTip, uint256 perActionTip, uint256 gasShareBps)",
      "function previewDynamicTip(uint256 actionCount, uint256 estimatedGasFee) view returns (uint256)",
    ],
    signer
  );

  const weth = new ethers.Contract(WETH, ["function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)"], signer);
  const usdc = new ethers.Contract(USDC, ["function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)"], signer);
  const adapter = new ethers.Contract(ADAPTER, ["function lastMintedTokenId() view returns (uint256)"], signer);

  const factory = new ethers.Contract(
    FACTORY,
    [
      "function createToken(string name, string symbol, uint256 initialSupply) payable returns (address)",
      "function creationFee() view returns (uint256)",
      "function tokenFee() view returns (uint256)",
    ],
    signer
  );

  const cfg = await bundler.getTipConfig();
  const baseTip = cfg[1];
  const perActionTip = cfg[2];
  console.log("TipConfig baseTip:", ethers.formatEther(baseTip), "perActionTip:", ethers.formatEther(perActionTip));

  function calcTip(n: number) {
    return baseTip + BigInt(n) * perActionTip + ethers.parseEther("0.0000002");
  }

  function act(actionType: number, adapterAddr: string, tokenA: string, tokenB: string, to: string, amountA: bigint, amountB: bigint, data: string) {
    return { actionType, adapter: adapterAddr, tokenA, tokenB, to, amountA, amountB, deadline, data };
  }

  async function run(name: string, actions: any[], extraValue: bigint) {
    const tip = calcTip(actions.length);
    try {
      const tx = await bundler.executeActions(actions, false, ZERO, { value: tip + extraValue });
      const rc = await tx.wait();
      console.log(name, "Tx:", tx.hash, "status:", rc?.status, "TIP:", ethers.formatEther(tip));
      return tx.hash;
    } catch (e: any) {
      console.log(name, "FAILED:", e?.shortMessage || e?.message?.slice(0, 300));
      return "";
    }
  }

  console.log("Approving...");
  let tx = await weth.approve(BUNDLER, ethers.MaxUint256);
  await tx.wait();
  tx = await usdc.approve(BUNDLER, ethers.MaxUint256);
  await tx.wait();
  console.log("Approved");

  // 1. UNWRAP - WRAP dulu 0.001, baru UNWRAP 0.0005, TIP udah bener sekarang
  console.log("\n=== 1. UNWRAP ===");
  await run("WRAP for UNWRAP", [act(WRAP, ZERO, ZERO, ZERO, ZERO, ethers.parseEther("0.001"), 0n, empty)], ethers.parseEther("0.001"));
  await run("UNWRAP", [act(UNWRAP, ZERO, ZERO, ZERO, ZERO, ethers.parseEther("0.0005"), 0n, empty)], 0n);

  // 2. CREATE_POOL SPYx-USDC
  console.log("\n=== 2. CREATE_POOL SPYx-USDC ===");
  {
    const poolData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [3000, 2n ** 96n]);
    await run("CREATE_POOL", [act(CREATE_POOL, ADAPTER, SPYx, USDC, ZERO, 0n, 0n, poolData)], 0n);
  }

  // 3. ADD_LP WETH-USDC
  console.log("\n=== 3. ADD_LP ===");
  let minted = 0n;
  {
    const amountWeth = ethers.parseEther("0.0005");
    const amountUsdc = 500n;
    const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, -887220, 887220]);
    await run("ADD_LP", [
      act(WRAP, ZERO, ZERO, ZERO, ZERO, amountWeth, 0n, empty),
      act(PULL, ZERO, USDC, ZERO, ZERO, amountUsdc, 0n, empty),
      act(ADD_LP, ADAPTER, WETH, USDC, ZERO, amountWeth, amountUsdc, lpData),
    ], amountWeth);
    try {
      minted = await adapter.lastMintedTokenId();
      console.log("Minted TokenId:", minted.toString());
    } catch {}
  }

  // 4. REMOVE_LP
  console.log("\n=== 4. REMOVE_LP ===");
  if (minted !== 0n) {
    await run("REMOVE_LP", [act(REMOVE_LP, ADAPTER, WETH, USDC, ZERO, minted, ethers.MaxUint256, empty)], 0n);
  } else {
    console.log("SKIP REMOVE_LP: no TokenId from ADD_LP");
  }

  // 5. CREATE COIN via TokenFactory (bukan action Bundler, langsung Factory)
  console.log("\n=== 5. CREATE COIN via TokenFactory ===");
  try {
    let fee = ethers.parseEther("0.001");
    try {
      fee = await factory.creationFee();
    } catch {
      try {
        fee = await factory.tokenFee();
      } catch {}
    }
    console.log("Factory fee:", ethers.formatEther(fee));
    const tx2 = await factory.createToken("Merkle Test Coin", "MTC", ethers.parseEther("1000000"), { value: fee });
    const rc = await tx2.wait();
    console.log("CREATE_TOKEN Tx:", tx2.hash, "status:", rc?.status);
  } catch (e: any) {
    console.log("CREATE_TOKEN FAILED:", e?.shortMessage || e?.message?.slice(0, 500));
    console.log("Note: cek nama fungsi Factory di contracts/TokenFactory - bisa jadi createToken(name,symbol,supply,decimals) atau beda param");
  }

  console.log("\nDone. Copy Tx hashes above to DEPLOYMENTS.md");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
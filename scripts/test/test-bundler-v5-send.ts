import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  const user = await signer.getAddress();
  console.log("Signer:", user);

  const BUNDLER = "0xa164F11dC883Cb740303CC744C297B9fEB3dF978";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
  const ZERO = "0x0000000000000000000000000000000000000000";

  const SEND = 0;
  const PULL = 6;

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const empty = "0x";

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeActions((uint8 actionType, address adapter, address tokenA, address tokenB, address to, uint256 amountA, uint256 amountB, uint256 deadline, bytes data)[] actions, bool atomic, address referrer) payable",
      "function getTipConfig() view returns (uint256 minTip, uint256 baseTip, uint256 perActionTip, uint256 gasShareBps)",
    ],
    signer
  );

  const usdc = new ethers.Contract(USDC, ["function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)"], signer);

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

  console.log("Approving USDC...");
  let tx = await usdc.approve(BUNDLER, ethers.MaxUint256);
  await tx.wait();
  console.log("Approved");

  const amountSend = 100n; // 0.0001 USDC (6 decimals) - kecil aja buat test
  const treasuryBefore = await usdc.balanceOf(TREASURY);
  const userBefore = await usdc.balanceOf(user);
  console.log("\n=== BEFORE ===");
  console.log("User USDC:", ethers.formatUnits(userBefore, 6));
  console.log("Treasury USDC:", ethers.formatUnits(treasuryBefore, 6));

  // SEND = PULL dulu baru SEND, biar Bundler punya saldo buat dikirim
  // 2 actions: PULL USDC + SEND USDC ke Treasury
  const actions = [
    act(PULL, ZERO, USDC, ZERO, ZERO, amountSend, 0n, empty),
    act(SEND, ZERO, USDC, ZERO, TREASURY, amountSend, 0n, empty),
  ];

  const tip = calcTip(actions.length);
  console.log("\nTIP:", ethers.formatEther(tip), "for", actions.length, "actions");

  console.log("\n=== EXECUTING V5: PULL + SEND USDC -> Treasury ===");
  const tx2 = await bundler.executeActions(actions, false, ZERO, { value: tip });
  console.log("SEND Tx:", tx2.hash);
  const rc = await tx2.wait();
  console.log("Status:", rc?.status, "Gas:", rc?.gasUsed.toString());

  const treasuryAfter = await usdc.balanceOf(TREASURY);
  const userAfter = await usdc.balanceOf(user);
  console.log("\n=== AFTER ===");
  console.log("User USDC:", ethers.formatUnits(userAfter, 6));
  console.log("Treasury USDC:", ethers.formatUnits(treasuryAfter, 6));
  console.log("Treasury Delta:", ethers.formatUnits(treasuryAfter - treasuryBefore, 6), "- harusnya +0.0001");
  console.log("User Delta:", ethers.formatUnits(userAfter - userBefore, 6), "- harusnya -0.0001");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const user = await signer.getAddress();
  console.log("Signer:", user);

  const BUNDLER = "0xa164F11dC883Cb740303CC744C297B9fEB3dF978";
  const ADAPTER = "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23";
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

  const TIP = ethers.parseEther("0.000001");
  const deadline = Math.floor(Date.now() / 1000) + 3600;

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function executeActions((uint8,address,address,address,address,uint256,uint256,uint256,bytes)[],bool,address) payable returns (bool[])",
      "function minTip() view returns (uint256)"
    ],
    signer
  );

  const weth = new ethers.Contract(
    WETH,
    [
      "function approve(address,uint256) returns (bool)",
      "function balanceOf(address) view returns (uint256)"
    ],
    signer
  );

  const usdc = new ethers.Contract(
    USDC,
    [
      "function approve(address,uint256) returns (bool)",
      "function balanceOf(address) view returns (uint256)"
    ],
    signer
  );

  const adapter = new ethers.Contract(
    ADAPTER,
    ["function lastMintedTokenId() view returns (uint256)"],
    signer
  );

  const empty = "0x";
  const referrer = ZERO;

  function act(actionType: number, adapterAddr: string, tokenA: string, tokenB: string, to: string, amountA: bigint, amountB: bigint, data: string) {
    return [actionType, adapterAddr, tokenA, tokenB, to, amountA, amountB, deadline, data];
  }

  console.log("Approving Bundler for WETH and USDC...");
  let tx = await weth.approve(BUNDLER, ethers.MaxUint256);
  await tx.wait();
  tx = await usdc.approve(BUNDLER, ethers.MaxUint256);
  await tx.wait();
  console.log("Approved");
  console.log("User WETH:", ethers.formatEther(await weth.balanceOf(user)));
  console.log("User USDC:", ethers.formatEther(await usdc.balanceOf(user)));

  console.log("\n=== 1. WRAP ===");
  {
    const wrapAmount = ethers.parseEther("0.001");
    const actions = [act(WRAP, ZERO, ZERO, ZERO, ZERO, wrapAmount, 0n, empty)];
    const tx2 = await bundler.executeActions(actions, false, referrer, { value: TIP + wrapAmount });
    const rc = await tx2.wait();
    console.log("WRAP Tx:", tx2.hash, "status:", rc?.status);
  }

  console.log("\n=== 2. UNWRAP (use WETH already in Bundler, no PULL) ===");
  {
    const unwrapAmount = ethers.parseEther("0.0005");
    const actions = [
      act(UNWRAP, ZERO, ZERO, ZERO, ZERO, unwrapAmount, 0n, empty)
    ];
    const tx2 = await bundler.executeActions(actions, false, referrer, { value: TIP });
    const rc = await tx2.wait();
    console.log("UNWRAP Tx:", tx2.hash, "status:", rc?.status);
  }

  console.log("\n=== 3. SEND (PULL USDC from user, user has USDC) ===");
  {
    const sendAmount = 1000n;
    const actions = [
      act(PULL, ZERO, USDC, ZERO, ZERO, sendAmount, 0n, empty),
      act(SEND, ZERO, USDC, ZERO, user, sendAmount, 0n, empty)
    ];
    const tx2 = await bundler.executeActions(actions, false, referrer, { value: TIP });
    const rc = await tx2.wait();
    console.log("SEND Tx:", tx2.hash, "status:", rc?.status);
  }

  console.log("\n=== 4. SWAP (use remaining WETH in Bundler, no PULL) ===");
  {
    const swapAmount = ethers.parseEther("0.0005");
    const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]);
    const actions = [
      act(SWAP, ADAPTER, WETH, USDC, ZERO, swapAmount, 0n, swapData)
    ];
    const tx2 = await bundler.executeActions(actions, false, referrer, { value: TIP });
    const rc = await tx2.wait();
    console.log("SWAP Tx:", tx2.hash, "status:", rc?.status);
  }

  console.log("\n=== 5. ADD_LP (PULL USDC only, WETH from previous SWAP leftover + need fresh WETH) ===");
  let mintedTokenId = 0n;
  {
    const amountWeth = ethers.parseEther("0.0005");
    const amountUsdc = 500n;
    const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [3000, -887220, 887220]);
    const actions = [
      act(WRAP, ZERO, ZERO, ZERO, ZERO, amountWeth, 0n, empty),
      act(PULL, ZERO, USDC, ZERO, ZERO, amountUsdc, 0n, empty),
      act(ADD_LP, ADAPTER, WETH, USDC, ZERO, amountWeth, amountUsdc, lpData)
    ];
    const tx2 = await bundler.executeActions(actions, false, referrer, { value: TIP + amountWeth });
    const rc = await tx2.wait();
    console.log("ADD_LP Tx:", tx2.hash, "status:", rc?.status);
    try {
      mintedTokenId = await adapter.lastMintedTokenId();
      console.log("Minted TokenId:", mintedTokenId.toString());
    } catch {
      console.log("Could not read lastMintedTokenId, check Arbiscan for NFT");
    }
  }

  console.log("\n=== 6. REMOVE_LP ===");
  {
    if (mintedTokenId === 0n) {
      console.log("SKIP REMOVE_LP: no TokenId, check ADD_LP result first");
    } else {
      const actions = [
        act(REMOVE_LP, ADAPTER, WETH, USDC, ZERO, mintedTokenId, ethers.MaxUint256, empty)
      ];
      const tx2 = await bundler.executeActions(actions, false, referrer, { value: TIP });
      const rc = await tx2.wait();
      console.log("REMOVE_LP Tx:", tx2.hash, "status:", rc?.status);
    }
  }

  console.log("\n=== 7. CREATE_POOL (SPYx-USDC, new pair) ===");
  {
    const sqrtPrice = 2n ** 96n;
    const poolData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [3000, sqrtPrice]);
    const actions = [
      act(CREATE_POOL, ADAPTER, SPYx, USDC, ZERO, 0n, 0n, poolData)
    ];
    const tx2 = await bundler.executeActions(actions, false, referrer, { value: TIP });
    const rc = await tx2.wait();
    console.log("CREATE_POOL Tx:", tx2.hash, "status:", rc?.status);
    console.log("Note: if pool already exists, this returns false but tx still succeeds");
  }

  console.log("\nDone. Copy all Tx hashes above to DEPLOYMENTS.md");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
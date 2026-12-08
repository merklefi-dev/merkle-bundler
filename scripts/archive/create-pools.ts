import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
  const NPM = "0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";

  const factoryAbi = [
    "function createPool(address tokenA, address tokenB, uint24 fee) returns (address pool)",
    "function getPool(address tokenA, address tokenB, uint24 fee) view returns (address pool)",
  ];
  const poolAbi = [
    "function initialize(uint160 sqrtPriceX96) external",
    "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
  ];
  const erc20Abi = [
    "function approve(address spender, uint256 amount) returns (bool)",
    "function balanceOf(address) view returns (uint256)",
  ];
  const npmAbi = [
    "function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)",
  ];

  const factory = new ethers.Contract(FACTORY, factoryAbi, signer);
  const npm = new ethers.Contract(NPM, npmAbi, signer);

  async function createPoolAndAddLiquidity(tokenA: string, tokenB: string, label: string, amountA: string, amountB: string, price: number) {
    console.log("\n=== " + label + " ===");
    const fee = 3000;
    let poolAddr = await factory.getPool(tokenA, tokenB, fee);
    if (poolAddr === "0x0000000000000000000000000000000000000000") {
      console.log("Creating pool...");
      const tx = await factory.createPool(tokenA, tokenB, fee);
      await tx.wait();
      poolAddr = await factory.getPool(tokenA, tokenB, fee);
      console.log("Pool created:", poolAddr);
    } else {
      console.log("Pool already exists:", poolAddr);
    }

    const pool = new ethers.Contract(poolAddr, poolAbi, signer);
    const slot0 = await pool.slot0().catch(() => null);
    if (!slot0 || slot0[0] === 0n) {
      const sqrtPriceX96 = BigInt(Math.floor(Math.sqrt(price) * 2 ** 96));
      console.log("Initializing price:", price, "sqrtPriceX96:", sqrtPriceX96.toString());
      const txInit = await pool.initialize(sqrtPriceX96);
      await txInit.wait();
      console.log("Pool initialized");
    } else {
      console.log("Pool already initialized");
    }

    const [token0, token1] = tokenA.toLowerCase() < tokenB.toLowerCase() ? [tokenA, tokenB] : [tokenB, tokenA];
    const [amt0, amt1] = token0 === tokenA ? [amountA, amountB] : [amountB, amountA];

    console.log("Approving", token0, amt0);
    const t0 = new ethers.Contract(token0, erc20Abi, signer);
    const t1 = new ethers.Contract(token1, erc20Abi, signer);
    await (await t0.approve(NPM, ethers.parseEther(amt0))).wait();
    await (await t1.approve(NPM, ethers.parseEther(amt1))).wait();

    const deadline = Math.floor(Date.now() / 1000) + 3600;
    console.log("Minting LP...");
    const txMint = await npm.mint({
      token0,
      token1,
      fee,
      tickLower: -887220,
      tickUpper: 887220,
      amount0Desired: ethers.parseEther(amt0),
      amount1Desired: ethers.parseEther(amt1),
      amount0Min: 0,
      amount1Min: 0,
      recipient: signer.address,
      deadline,
    });
    const receipt = await txMint.wait();
    console.log("LP minted:", receipt?.hash, "pool:", poolAddr);
  }

  await createPoolAndAddLiquidity(WETH, USDC, "WETH/USDC", "0.5", "750", 1500);
  await createPoolAndAddLiquidity(NVDAx, USDC, "NVDAx/USDC", "10", "1500", 150);

  console.log("\nDONE - 2 pools ready for swap test");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


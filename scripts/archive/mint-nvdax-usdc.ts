import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";
  const FACTORY = "0x248AB79Bbb9bC29bB72f7Cd42F17e054Fc40188e";
  const NPM = "0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65";

  const factoryAbi = [
    "function createPool(address tokenA, address tokenB, uint24 fee) returns (address pool)",
    "function getPool(address tokenA, address tokenB, uint24 fee) view returns (address pool)",
  ];
  const poolAbi = [
    "function initialize(uint160 sqrtPriceX96) external",
    "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)",
  ];
  const erc20Abi = [
    "function balanceOf(address) view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function allowance(address owner, address spender) view returns (uint256)",
  ];
  const npmAbi = [
    "function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)",
  ];

  const factory = new ethers.Contract(FACTORY, factoryAbi, signer);
  const npm = new ethers.Contract(NPM, npmAbi, signer);

  const fee = 3000;
  let poolAddr = await factory.getPool(NVDAx, USDC, fee);
  if (poolAddr === "0x0000000000000000000000000000000000000000") {
    console.log("Creating NVDAx/USDC pool...");
    await (await factory.createPool(NVDAx, USDC, fee)).wait();
    poolAddr = await factory.getPool(NVDAx, USDC, fee);
    console.log("Pool created:", poolAddr);
  } else {
    console.log("Pool exists:", poolAddr);
  }

  const pool = new ethers.Contract(poolAddr, poolAbi, signer);
  const slot0 = await pool.slot0().catch(() => null);
  if (!slot0 || slot0[0] === 0n) {
    const price = 150;
    const sqrtPriceX96 = BigInt(Math.floor(Math.sqrt(price) * 2 ** 96));
    console.log("Initializing price 1 NVDAx = 150 USDC...");
    await (await pool.initialize(sqrtPriceX96)).wait();
    console.log("Pool initialized");
  } else {
    console.log("Pool already initialized");
  }

  const token0 = NVDAx.toLowerCase() < USDC.toLowerCase() ? NVDAx : USDC;
  const token1 = NVDAx.toLowerCase() < USDC.toLowerCase() ? USDC : NVDAx;
  const amt0 = token0 === NVDAx ? "10" : "1500";
  const amt1 = token1 === NVDAx ? "10" : "1500";
  console.log("token0:", token0, amt0);
  console.log("token1:", token1, amt1);

  const c0 = new ethers.Contract(token0, erc20Abi, signer);
  const c1 = new ethers.Contract(token1, erc20Abi, signer);
  await (await c0.approve(NPM, ethers.parseEther(amt0))).wait();
  await (await c1.approve(NPM, ethers.parseEther(amt1))).wait();
  console.log("Approved both");

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  console.log("Minting LP NVDAx/USDC...");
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
  console.log("DONE - 2 pools ready");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


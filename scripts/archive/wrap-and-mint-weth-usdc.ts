import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await connection.ethers.getSigners();
  console.log("Signer:", signer.address);

  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const NPM = "0x6b2937Bde17889EDCf8fbD8dE31C3C2a70Bc4d65";
  const POOL = "0x91CaC4cbDacCDf6C7aB8D4836eea463e23331f43";

  const wethAbi = [
    "function balanceOf(address) view returns (uint256)",
    "function deposit() payable",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function allowance(address owner, address spender) view returns (uint256)",
  ];
  const erc20Abi = [
    "function balanceOf(address) view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function allowance(address owner, address spender) view returns (uint256)",
  ];
  const npmAbi = [
    "function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)",
  ];

  const weth = new ethers.Contract(WETH, wethAbi, signer);
  const usdc = new ethers.Contract(USDC, erc20Abi, signer);
  const npm = new ethers.Contract(NPM, npmAbi, signer);

  const ethBal = await connection.ethers.provider.getBalance(signer.address);
  const wethBal = await weth.balanceOf(signer.address);
  const usdcBal = await usdc.balanceOf(signer.address);
  console.log("ETH:", ethers.formatEther(ethBal));
  console.log("WETH:", ethers.formatEther(wethBal));
  console.log("USDC:", ethers.formatEther(usdcBal));

  if (wethBal < ethers.parseEther("0.5")) {
    console.log("Wrapping 0.6 ETH -> WETH...");
    const txWrap = await weth.deposit({ value: ethers.parseEther("0.6") });
    await txWrap.wait();
    console.log("WETH after wrap:", ethers.formatEther(await weth.balanceOf(signer.address)));
  }

  const token0 = WETH.toLowerCase() < USDC.toLowerCase() ? WETH : USDC;
  const token1 = WETH.toLowerCase() < USDC.toLowerCase() ? USDC : WETH;
  console.log("token0:", token0);
  console.log("token1:", token1);

  const amt0 = token0 === WETH ? "0.5" : "750";
  const amt1 = token1 === WETH ? "0.5" : "750";

  console.log("Approving token0", token0, amt0);
  const c0 = new ethers.Contract(token0, erc20Abi, signer);
  await (await c0.approve(NPM, ethers.parseEther(amt0))).wait();
  console.log("Allowance token0:", ethers.formatEther(await c0.allowance(signer.address, NPM)));

  console.log("Approving token1", token1, amt1);
  const c1 = new ethers.Contract(token1, erc20Abi, signer);
  await (await c1.approve(NPM, ethers.parseEther(amt1))).wait();
  console.log("Allowance token1:", ethers.formatEther(await c1.allowance(signer.address, NPM)));

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  console.log("Minting LP WETH/USDC...");
  const txMint = await npm.mint({
    token0,
    token1,
    fee: 3000,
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
  console.log("LP minted:", receipt?.hash, "pool:", POOL);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


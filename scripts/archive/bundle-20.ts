import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Bundle 20 - CREATE_POOL + ADD_LP + SWAP in 1 bundle, wallet:", signer.address);

  const FACTORY = "0xf7463C2A24ADFAD718Cd3E5833aCed3810917339";
  const BUNDLER = "0x239Ec236b9eDa515029e8aF5f38B550425D20C94";
  const ADAPTER = "0x8Dac8714446C5A897C64dD26f003fE1e2b91C09e";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const factory = await ethers.getContractAt("MerkleTokenFactory", FACTORY);
  const bundler = await ethers.getContractAt("MerkleBundlerV4", BUNDLER);

  console.log("1. Create coin...");
  const createTx = await factory.createToken("Bundle20 Coin", "B20", 1000000, 18, false, "ipfs://QmBundle20Logo", { value: ethers.parseEther("0.0025") });
  console.log("createToken tx:", createTx.hash);
  await createTx.wait();
  const tokens = await factory.getTokensByCreator(signer.address);
  const TOKEN = tokens[tokens.length - 1];
  console.log("New Token:", TOKEN);

  const token = await ethers.getContractAt("MerkleToken", TOKEN);
  const approveTx = await token.approve(BUNDLER, ethers.parseEther("1000000"));
  await approveTx.wait();
  console.log("Approved to V4");

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const sqrtPriceX96 = BigInt(Math.floor(Math.sqrt(100000) * 2 ** 96));
  const createPoolData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "uint160"], [10000, sqrtPriceX96]);
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, -887200, 887200]);
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [10000]);

  const actions = [
    { actionType: 6, adapter: ethers.ZeroAddress, tokenA: TOKEN, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("2000"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 4, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("0.005"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 7, adapter: ADAPTER, tokenA: TOKEN, tokenB: WETH, to: signer.address, amountA: 0, amountB: 0, deadline: 0, data: createPoolData },
    { actionType: 2, adapter: ADAPTER, tokenA: TOKEN, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("1000"), amountB: ethers.parseEther("0.005"), deadline: deadline, data: lpData },
    { actionType: 1, adapter: ADAPTER, tokenA: TOKEN, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("500"), amountB: 0, deadline: deadline, data: swapData },
  ];

  console.log("2. Bundle: PULL 2000 B20 + WRAP 0.005 ETH + CREATE_POOL + ADD_LP 1000 B20 + 0.005 WETH + SWAP 500 B20 -> WETH");
  console.log("User actions: WRAP + CREATE_POOL + ADD_LP + SWAP = 4, PULL gak dihitung, max 5, aman");

  try {
    const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, ethers.parseEther("0.000002"), { value: ethers.parseEther("0.007") });
    console.log("Bundle tx:", tx.hash);
    const receipt = await tx.wait();
    console.log("Status:", receipt?.status);
    if (receipt?.status === 1) console.log("BUNDLE 20 SUKSES! CREATE_POOL + ADD_LP + SWAP dalam 1 bundle, gas sekali!");
    else console.log("Status 0, bundle gagal");
  } catch (e: any) {
    console.log("REVERT:", e.message.slice(0, 600));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

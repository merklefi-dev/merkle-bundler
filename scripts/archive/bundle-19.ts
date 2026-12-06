import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Bundle 19 - Create Coin + Swap + Wrap + ADD_LP, wallet:", signer.address);

  const FACTORY = "0xf7463C2A24ADFAD718Cd3E5833aCed3810917339";
  const BUNDLER = "0xD595BA6a220aA5614379e8442E17e3857D7901BD";
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const factory = await ethers.getContractAt("MerkleTokenFactory", FACTORY);
  const bundler = await ethers.getContractAt("MerkleBundlerV3", BUNDLER);

  console.log("1. Create coin...");
  const createTx = await factory.createToken("Bundle19 Coin", "B19", 1000000, 18, false, "ipfs://QmBundle19Logo", { value: ethers.parseEther("0.0025") });
  console.log("createToken tx:", createTx.hash);
  await createTx.wait();
  const tokens = await factory.getTokensByCreator(signer.address);
  const TOKEN = tokens[tokens.length - 1];
  console.log("New Token:", TOKEN);

  const token = await ethers.getContractAt("MerkleToken", TOKEN);
  console.log("Mintable:", await token.mintable(), "Logo:", await token.logoURI());

  const approveTx = await token.approve(BUNDLER, ethers.parseEther("1000000"));
  await approveTx.wait();
  console.log("Approved to Bundler");

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const swapData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [10000]);
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, -887200, 887200]);

  const actions = [
    { actionType: 6, adapter: ethers.ZeroAddress, tokenA: TOKEN, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("2000"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 1, adapter: ADAPTER, tokenA: TOKEN, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("1000"), amountB: 0, deadline: deadline, data: swapData },
    { actionType: 4, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("0.005"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 2, adapter: ADAPTER, tokenA: TOKEN, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("1000"), amountB: ethers.parseEther("0.005"), deadline: deadline, data: lpData },
  ];

  console.log("2. Bundle: PULL 2000 B19 + SWAP 1000 B19 -> ETH + WRAP 0.005 ETH -> WETH + ADD_LP 1000 B19 + 0.005 WETH");
  console.log("Note: SWAP butuh pool B19-WETH dulu, kalo belum ada, SWAP-nya bakal revert. Kalo revert, kita bikin pool-nya dulu.");

  try {
    const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, ethers.parseEther("0.000002"), { value: ethers.parseEther("0.007") });
    console.log("Bundle tx:", tx.hash);
    const receipt = await tx.wait();
    console.log("Status:", receipt?.status);
    if (receipt?.status === 1) console.log("BUNDLE 19 SUKSES! Create + Swap + Wrap + ADD_LP jalan semua!");
    else console.log("Status 0, bundle gagal");
  } catch (e: any) {
    console.log("REVERT:", e.message.slice(0, 600));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("ADD_LP TMRKL, wallet:", signer.address);

  const BUNDLER = "0xD595BA6a220aA5614379e8442E17e3857D7901BD";
  const ADAPTER = "0x3958e50358beb67E88A305Cb83f8482d65608767";
  const TMRKL = "0xDc171E78b7AA3CAAa92E8e5C196A373ACD9aa955";
  const WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";

  const bundler = await ethers.getContractAt("MerkleBundlerV3", BUNDLER);

  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const lpData = ethers.AbiCoder.defaultAbiCoder().encode(["uint24", "int24", "int24"], [10000, -887200, 887200]);

  const actions = [
    { actionType: 6, adapter: ethers.ZeroAddress, tokenA: TMRKL, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("1000"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 4, adapter: ethers.ZeroAddress, tokenA: ethers.ZeroAddress, tokenB: ethers.ZeroAddress, to: signer.address, amountA: ethers.parseEther("0.01"), amountB: 0, deadline: 0, data: "0x" },
    { actionType: 2, adapter: ADAPTER, tokenA: TMRKL, tokenB: WETH, to: signer.address, amountA: ethers.parseEther("1000"), amountB: ethers.parseEther("0.01"), deadline: deadline, data: lpData },
  ];

  console.log("Actions: PULL TMRKL 1000 + WRAP 0.01 ETH + ADD_LP 1000 TMRKL + 0.01 WETH");

  try {
    const tx = await bundler.executeActionsWithTip(actions, true, ethers.ZeroAddress, ethers.parseEther("0.000002"), { value: ethers.parseEther("0.012") });
    console.log("Tx:", tx.hash);
    const receipt = await tx.wait();
    console.log("Status:", receipt?.status);
    if (receipt?.status === 1) console.log("ADD_LP TMRKL SUKSES! Token lu udah bisa di-swap!");
    else console.log("Status 0, ADD_LP gagal");
  } catch (e: any) {
    console.log("REVERT:", e.message.slice(0, 600));
    const data = e.data || e.info?.error?.data;
    if (data) {
      try {
        const decoded = bundler.interface.parseError(data);
        console.log("Decoded:", decoded?.name, decoded?.args);
      } catch {
        console.log("Raw data:", data);
      }
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
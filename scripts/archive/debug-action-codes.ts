import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  const BUNDLER = ethers.getAddress("0xDd1e61c0b3044C6C1e8b258e28973F52b7Ba91dd");
  const MRKL = ethers.getAddress("0x9228f6A004e6262C1c6A750257e389a35f578f86");
  const WETH = ethers.getAddress("0x980B62Da83eFf3D4576C647993b0c1D7faf17c73");
  const TARGET = ethers.getAddress("0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426");
  const bundler = new ethers.Contract(
    BUNDLER,
    ["function executeBundle((uint8 action, address tokenA, address tokenB, uint256 amountA, uint256 amountB, uint256 minA, uint256 minB, uint256 deadline, bytes data)[] actions) external payable returns (uint256)"],
    signer
  );
  const erc20 = new ethers.Contract(
    MRKL,
    ["function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );
  await (await erc20.approve(BUNDLER, ethers.parseEther("100"))).wait();
  const deadline = Math.floor(Date.now() / 1000) + 1800;
  console.log("Brute force SEND:");
  for (let code = 0; code <= 7; code++) {
    const actions = [
      {
        action: code,
        tokenA: MRKL,
        tokenB: ethers.ZeroAddress,
        amountA: ethers.parseEther("1"),
        amountB: 0n,
        minA: 0n,
        minB: 0n,
        deadline,
        data: ethers.AbiCoder.defaultAbiCoder().encode(["address"], [TARGET]),
      },
    ];
    try {
      await bundler.executeBundle.staticCall(actions, { value: ethers.parseEther("0.000005") });
      console.log("code " + code + ": PASSED SEND");
    } catch (e) {
      console.log("code " + code + ": FAILED");
    }
  }
  console.log("Brute force SWAP:");
  for (let code = 0; code <= 7; code++) {
    const actions = [
      {
        action: code,
        tokenA: MRKL,
        tokenB: WETH,
        amountA: ethers.parseEther("0.1"),
        amountB: 0n,
        minA: 0n,
        minB: 0n,
        deadline,
        data: ethers.AbiCoder.defaultAbiCoder().encode(["uint24"], [3000]),
      },
    ];
    try {
      await bundler.executeBundle.staticCall(actions, { value: ethers.parseEther("0.000005") });
      console.log("code " + code + ": PASSED SWAP");
    } catch (e) {
      console.log("code " + code + ": FAILED");
    }
  }
  console.log("Done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
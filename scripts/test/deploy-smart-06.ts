import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";

  const Factory = await ethers.getContractFactory("SimpleAccountFactory06");
  const factory = await Factory.deploy(ENTRYPOINT);
  await factory.waitForDeployment();
  const factoryAddr = await factory.getAddress();
  console.log("Factory06:", factoryAddr);

  const smartAddr = await factory["getAddress(address,uint256)"](signer.address, 2);
  console.log("Predicted Smart06:", smartAddr);

  const tx = await factory.createAccount(signer.address, 2);
  await tx.wait();
  console.log("Create tx:", tx.hash);
  console.log("Smart06:", smartAddr);

  const fundEth = await signer.sendTransaction({ to: smartAddr, value: ethers.parseEther("0.012") });
  await fundEth.wait();
  console.log("Fund ETH tx:", fundEth.hash);

  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const usdc = new ethers.Contract(USDC, ["function transfer(address to, uint256 amount) returns (bool)"], signer);
  const fundUsdc = await usdc.transfer(smartAddr, ethers.parseUnits("5", 18));
  await fundUsdc.wait();
  console.log("Fund USDC tx:", fundUsdc.hash);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
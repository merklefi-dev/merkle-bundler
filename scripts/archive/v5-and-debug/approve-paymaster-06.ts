import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();

  const SMART = "0xD5C84451A0566aF5551208595Fdb9f2465eeA8b2";
  const USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
  const PAYMASTER = "0xB605e7EEa81992eA5d15CFbEAcD3Df086566EbDf";

  const smart = new ethers.Contract(SMART, ["function execute(address dest, uint256 value, bytes calldata func)"], signer);
  const usdc = new ethers.Contract(USDC, ["function allowance(address owner, address spender) view returns (uint256)"], signer);

  console.log("Allowance before:", ethers.formatEther(await usdc.allowance(SMART, PAYMASTER)));

  const erc20Iface = new ethers.Interface(["function approve(address spender, uint256 amount) returns (bool)"]);
  const approveData = erc20Iface.encodeFunctionData("approve", [PAYMASTER, ethers.MaxUint256]);

  const tx = await smart.execute(USDC, 0, approveData);
  console.log("Approve tx:", tx.hash);
  await tx.wait();

  console.log("Allowance after:", ethers.formatEther(await usdc.allowance(SMART, PAYMASTER)));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
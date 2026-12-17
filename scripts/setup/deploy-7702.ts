import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [signer] = await ethers.getSigners();
  const ENTRYPOINT = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
  const PAYMASTER = "0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d";

  const Impl = await ethers.getContractFactory("Merkle7702Account");
  const impl = await Impl.deploy(ENTRYPOINT);
  await impl.waitForDeployment();
  const implAddr = await impl.getAddress();
  console.log("Merkle7702Account impl:", implAddr);

  const pm = new ethers.Contract(PAYMASTER, [
    "function isSponsored(address) view returns (bool)",
    "function setSponsored(address,bool) external",
  ], signer);
  if (!(await pm.isSponsored(signer.address))) {
    const tx = await pm.setSponsored(signer.address, true);
    await tx.wait();
    console.log("Sponsored EOA tx:", tx.hash);
  }

  const pk = process.env.PRIVATE_KEY || "";
  const wallet = new ethers.Wallet(pk, ethers.provider);
  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  const txNonce = await ethers.provider.getTransactionCount(signer.address);
  const authNonce = txNonce + 1;
  const authRlp = ethers.encodeRlp([
    ethers.toBeHex(chainId),
    implAddr,
    authNonce === 0 ? "0x" : ethers.toBeHex(authNonce),
  ]);
  const digest = ethers.keccak256(ethers.concat(["0x05", authRlp]));
  const sig = new ethers.SigningKey(pk).sign(digest);
  const fee = await ethers.provider.getFeeData();
  const tx = new ethers.Transaction();
  tx.type = 4;
  tx.chainId = chainId;
  tx.nonce = txNonce;
  tx.to = signer.address;
  tx.value = 0n;
  tx.data = "0x";
  tx.gasLimit = 100000n;
  tx.maxFeePerGas = fee.maxFeePerGas || fee.gasPrice;
  tx.maxPriorityFeePerGas = fee.maxPriorityFeePerGas || 0n;
  tx.authorizationList = [{
    chainId,
    address: implAddr,
    nonce: authNonce,
    signature: { r: sig.r, s: sig.s, yParity: sig.v - 27 },
  }];
  const signed = await wallet.signTransaction(tx);
  const sent = await ethers.provider.broadcastTransaction(signed);
  console.log("Authorize tx:", sent.hash);
  const receipt = await sent.wait();
  console.log("Status:", receipt?.status);
  console.log("Code now:", await ethers.provider.getCode(signer.address));
}

main().catch((e) => { console.error(e); process.exit(1); });

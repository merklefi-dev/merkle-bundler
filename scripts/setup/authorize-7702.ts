import { network } from "hardhat";

async function main() {
  const connection = await network.connect();
  const { ethers } = connection;
  const [owner] = await ethers.getSigners();
  const IMPL = "0x4a4731990e11e9422ca4fe1b4b1bcec721977b2d";
  const PAYMASTER = "0x2BfB020Bd0ccb12E4c73cAFdE951481b5beecc4d";
  const rawPk = process.env.TARGET_PK || ""; const pk = rawPk.startsWith("0x") ? rawPk : "0x" + rawPk;
  if (!pk) throw new Error("TARGET_PK empty");
  const target = new ethers.Wallet(pk, ethers.provider);
  console.log("Target:", target.address);
  console.log("Code before:", await ethers.provider.getCode(target.address));

  const pm = new ethers.Contract(PAYMASTER, [
    "function isSponsored(address) view returns (bool)",
    "function setSponsored(address,bool) external",
  ], owner);
  if (!(await pm.isSponsored(target.address))) {
    const tx = await pm.setSponsored(target.address, true);
    await tx.wait();
    console.log("Sponsored tx:", tx.hash);
  }

  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  const txNonce = await ethers.provider.getTransactionCount(target.address);
  const authNonce = txNonce + 1;
  const authRlp = ethers.encodeRlp([
    ethers.toBeHex(chainId),
    IMPL,
    authNonce === 0 ? "0x" : ethers.toBeHex(authNonce),
  ]);
  const digest = ethers.keccak256(ethers.concat(["0x05", authRlp]));
  const sig = new ethers.SigningKey(pk).sign(digest);
  const fee = await ethers.provider.getFeeData();
  const tx = new ethers.Transaction();
  tx.type = 4;
  tx.chainId = chainId;
  tx.nonce = txNonce;
  tx.to = target.address;
  tx.value = 0n;
  tx.data = "0x";
  tx.gasLimit = 100000n;
  tx.maxFeePerGas = (fee.maxFeePerGas || fee.gasPrice || 100000000n) * 2n;
  tx.maxPriorityFeePerGas = fee.maxPriorityFeePerGas || 0n;
  tx.authorizationList = [{
    chainId,
    address: IMPL,
    nonce: authNonce,
    signature: { r: sig.r, s: sig.s, yParity: sig.v - 27 },
  }];
  const signed = await target.signTransaction(tx);
  const sent = await ethers.provider.broadcastTransaction(signed);
  console.log("Authorize tx:", sent.hash);
  const receipt = await sent.wait();
  console.log("Status:", receipt?.status);
  console.log("Code now:", await ethers.provider.getCode(target.address));
}

main().catch((e) => { console.error(e); process.exit(1); });

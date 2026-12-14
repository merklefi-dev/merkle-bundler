import { ethers } from "ethers";
import { createBundle, ACTIONS } from "@merklefi/sdk";

const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
const signer = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);

const bundle = await createBundle(signer, [
  {
    actionType: ACTIONS.SEND,
    tokenA: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
    to: "0xRecipientAddress",
    amountA: ethers.parseUnits("10", 18),
  },
  {
    actionType: ACTIONS.SWAP,
    tokenA: "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a",
    tokenB: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
    amountA: ethers.parseEther("0.01"),
  },
], true);

console.log("Bundle tx:", bundle.hash);
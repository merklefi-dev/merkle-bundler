import { ethers } from "ethers";
import { executeBundle, ACTIONS } from "@merklefi/sdk";

const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
const signer = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);

const deadline = Math.floor(Date.now() / 1000) + 3600;

const result = await executeBundle(signer, [
  {
    actionType: ACTIONS.SEND,
    tokenA: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
    to: "0xRecipientAddress",
    amountA: ethers.parseUnits("10", 18),
    deadline,
  },
  {
    actionType: ACTIONS.SWAP,
    tokenA: "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a",
    tokenB: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
    amountA: ethers.parseEther("0.01"),
    deadline,
  },
], { atomic: true });

console.log("Bundle tx:", result.txHash);
console.log("Atomic:", result.atomic);
console.log("Success:", result.successes);
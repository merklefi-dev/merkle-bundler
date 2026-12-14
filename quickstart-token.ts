import { ethers } from "ethers";
import { createBundle, ACTIONS } from "@merklefi/sdk";

const bundle = await createBundle(signer, [
  {
    actionType: ACTIONS.CREATE_TOKEN,
    amountA: ethers.parseUnits("1000000", 18),
    data: "0x",
  },
  {
    actionType: ACTIONS.CREATE_POOL,
    tokenA: "0xYourNewToken",
    tokenB: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
  },
  {
    actionType: ACTIONS.ADD_LP,
    tokenA: "0xYourNewToken",
    tokenB: "0xe323ABa063199b4F7fa29c981De1e37557ac634F",
    amountA: ethers.parseUnits("1000", 18),
    amountB: ethers.parseUnits("1000", 18),
  },
], true);
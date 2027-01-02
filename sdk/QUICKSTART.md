# MerkleFi Quickstart

Get a bundle running in 5 minutes. No theory, just copy-paste.

Network: Arbitrum Sepolia, chain ID 421614. You need testnet ETH for gas and the bundle tip. Robinhood Chain Testnet (46630) and Base Sepolia (84532) also work: see the Chains section in BUNDLER-TUTORIAL.md.

## 1. Install SDK

    npm init -y
    npm install @merklefi/sdk ethers dotenv

## 2. Set your private key

Create a .env file next to your script:

    PRIVATE_KEY=0xyour_testnet_private_key

Use a testnet-only wallet. Never put a mainnet key in an example.

## 3. Run a bundle

Save this as quickstart.ts. It sends 10 USDC to yourself and swaps 0.01 WETH to USDC, both in one transaction. Token pulls and approvals are handled by the SDK.

    import "dotenv/config";
    import { ethers } from "ethers";
    import { executeBundle, ACTIONS, USDC, WETH } from "@merklefi/sdk";

    async function main() {
      const provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
      const signer = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
      const me = await signer.getAddress();
      const deadline = Math.floor(Date.now() / 1000) + 3600;

      const result = await executeBundle(signer, [
        { actionType: ACTIONS.SEND, tokenA: USDC, to: me, amountA: ethers.parseUnits("10", 18), deadline },
        { actionType: ACTIONS.SWAP, tokenA: WETH, tokenB: USDC, amountA: ethers.parseEther("0.01"), deadline },
      ], { atomic: true });

      console.log("Bundle tx:", result.txHash);
      console.log("Atomic:", result.atomic);
      console.log("Success:", result.successes);
    }

    main().catch((e) => { console.error(e); process.exit(1); });

    npx tsx quickstart.ts

## Notes

- Max 7 actions per bundle. Split larger flows into multiple bundles.
- Atomic true means all actions succeed or the whole bundle reverts. Atomic false lets successful actions stand.
- Every bundle pays a small tip: 0.000005 ETH base plus 0.0000005 ETH per action.
- Mock USDC on Arbitrum Sepolia has 18 decimals, mainnet USDC has 6. Read decimals from the token, do not hardcode.
- Full action reference: BUNDLER-TUTORIAL.md. Runnable examples: examples/.

"use client";

import { useState } from "react";

type Block = { h?: string; p?: string; list?: string[]; code?: string };
type Section = { id: string; group: string; title: string; blocks: Block[] };

const SECTIONS: Section[] = [
  { id: "what-is-merklefi", group: "Getting Started", title: "What is MerkleFi", blocks: [
    { p: "MerkleFi is an execution layer for on-chain transactions. Instead of sending one transaction per step, approving, swapping, sending, wrapping, each with its own signature and gas fee, you compose up to 7 actions into a single bundle and execute them in one transaction with one signature." },
    { p: "It covers the full lifecycle of a token and a user in one flow: create a token, provide liquidity by creating its pool and adding funds, distribute it to hundreds of wallets, let users trade it alongside crypto and tokenized stocks, and earn yield on it through external vaults." },
    { p: "MerkleFi is non-custodial. Your assets stay in your wallet, every bundle is signed by you, and the contracts only execute exactly the actions you approved in that bundle." },
    { h: "Who it is for", list: [
      "Retail traders who want multi-step trades without code, in one click.",
      "Token creators launching a coin, its pool, and first liquidity in a single transaction.",
      "Builders and searchers who want bundle primitives through the SDK.",
      "Stock traders who know tokenized stocks but do not want to deal with ETH gas.",
    ]},
    { h: "Networks", p: "MerkleFi is live on Arbitrum Sepolia testnet today, built for Arbitrum One and Robinhood Chain, with one bundle experience across every supported chain. Testnet tokens have no real value." },
  ]},
  { id: "mechanism", group: "Getting Started", title: "How It Works: The Mechanism", blocks: [
    { p: "Every bundle follows the same three steps: Preview, Simulate, Execute." },
    { h: "1. Preview", p: "You add actions in the Bundle Builder and configure each one. Token balances are read from your wallet automatically, routes and quotes update as you build, and each action card shows exactly what will happen: what leaves your wallet, what comes back, and where it goes." },
    { h: "2. Simulate", p: "Before anything is sent, the bundle is simulated against current chain state. Simulation validates every action in order, so a bundle that would fail is caught before it costs gas. If simulation fails, nothing is sent and no TIP is charged." },
    { h: "3. Execute", p: "You sign once. The MerkleBundler contract executes all actions in a single transaction, in the order you arranged them. Output from one action can feed the next, for example wrapping ETH, swapping it, and sending the result, all atomically." },
    { h: "Atomic vs non-atomic", p: "With Atomic on, every action succeeds together or nothing executes, no half-finished state. With Atomic off, actions that can succeed still land and only the failing ones are skipped. Use Atomic when later steps depend on earlier ones, like a token launch. Use non-atomic for independent actions, like sending to several recipients where one bad address should not block the rest." },
    { h: "Approvals", p: "When an action spends an ERC-20 token, the bundler needs an allowance. MerkleFi checks your existing allowance first and only asks for approval when it is missing, so repeat bundles usually need just the one execution signature." },
  ]},
  { id: "bundler", group: "Bundler", title: "Bundle Builder", blocks: [
    { p: "The Bundle Builder is the core of MerkleFi. Pick actions from the Add Action grid, configure each action card, arrange the order, then Preview, Simulate, and Execute. A bundle holds a maximum of 7 actions; for more, split into two bundles." },
    { h: "Building a bundle, step by step", list: [
      "Connect your wallet. Balances load automatically.",
      "Click an action in the Add Action grid to add its card to the bundle.",
      "Fill in the card: token, amount, recipient, route. Use the percentage buttons for 25%, 50%, 75%, or MAX of your balance.",
      "Repeat until your bundle is complete, up to 7 actions.",
      "Choose Atomic on or off, check the preview and estimated cost.",
      "Simulate to validate, then Execute and sign once.",
    ]},
    { h: "Order matters", p: "Actions execute top to bottom. Put Wrap before a swap that needs WETH, Create Token before Create Pool, and Create Pool before Add Liquidity. The builder warns you when a step depends on a token you do not hold yet." },
    { h: "Custom tokens", p: "Any ERC-20 can be imported by contract address from the token dropdown. Imported tokens are saved in your browser and usable across all actions and tools." },
  ]},
  { id: "bundler-actions", group: "Bundler", title: "Every Action in Detail", blocks: [
    { h: "Send", p: "Transfer ETH or any ERC-20 to a recipient address. Set the asset, the amount, and the recipient. Multiple Send actions in one bundle pay several people in one transaction." },
    { h: "Swap", p: "Trade one token for another. Auto mode scans all supported DEXes and picks the best output. Manual mode lets you pick the DEX and compare estimated output and slippage per route. Maximum slippage is yours to set: 0.1%, 0.3%, 0.5%, or 1%. Chained swaps route through intermediate tokens automatically, for example WETH to USDC to NVDAx in one action." },
    { h: "Wrap / Unwrap", p: "Convert ETH to WETH or back inside the bundle, so a wrap, swap, and send sequence is one transaction instead of three." },
    { h: "Create Token", p: "Deploy a new ERC-20 with name, symbol, decimals, and initial supply. A fixed 0.01 ETH fee goes to the treasury to prevent spam. Combine with Create Pool and Add Liquidity for a one-transaction launch." },
    { h: "Create Pool", p: "Create a liquidity pool for a token pair on a supported DEX. The pair, fee tier, and starting price are set from your amounts." },
    { h: "Add Liquidity", p: "Provide liquidity to a pool. Pick Token A, Token B, and the DEX; the pool, fee tier, and matching Amount B are detected automatically. Positions are full-range and the LP NFT is minted to your wallet." },
    { h: "Remove Liquidity", p: "Withdraw a liquidity position. Tokens return to your wallet and the LP NFT is returned after removal." },
    { h: "Deposit Vault / Withdraw Vault", p: "Deposit into, or withdraw from, external DEX vaults found by the Vault Finder, as part of the same bundle as your other actions. Vault routes launch with mainnet." },
  ]},
  { id: "routing", group: "Bundler", title: "Routing and Slippage", blocks: [
    { p: "Swaps and liquidity actions scan Uniswap V3, Camelot V3, Camelot V2, PancakeSwap V3, and SushiSwap V3. Every pool and fee tier (0.01%, 0.05%, 0.3%, 1%) is quoted, and routes are sorted by best output." },
    { p: "Slippage follows each pool fee, so a deep 0.01% pool quotes tighter than a thin 0.3% pool. Your maximum slippage setting is the hard limit: if the market moves beyond it before execution, the swap does not go through at a worse price." },
    { p: "MerkleFi is an upgrade to DEX infrastructure, not a competitor to it. You choose the route, or let Auto choose, and the bundle executes against the DEX you picked." },
  ]},
  { id: "batch-sender", group: "Batch Sender", title: "Batch Sender", blocks: [
    { p: "Batch Sender sends tokens to many addresses without manual one-by-one transfers. Built for airdrops, payroll, rewards, and distributions." },
    { h: "How to use it", list: [
      "Connect your wallet and pick the token to send.",
      "Paste recipient addresses, one per line, with amounts if they differ per recipient.",
      "Review the list and total. Invalid addresses are flagged before sending.",
      "Send. Recipients are processed in chunks of up to 1,000 addresses per transaction.",
    ]},
    { p: "Chunking keeps each transaction inside block gas limits, so a distribution to thousands of wallets becomes a handful of transactions instead of thousands. Each chunk is confirmed before the next, so you always know exactly how far the distribution got." },
    { h: "Pricing", p: "Batch Sender charges a protocol fee of 0.000005 ETH per recipient, with no free tier. Sending to 50 addresses costs 0.00025 ETH in protocol fee, sending to 1,000 costs 0.005 ETH, plus network gas per chunk. The fee is paid in ETH even when you are sending a token, and the full estimate, gas plus protocol fee, is shown before you confirm." },
    { p: "Batch Sender lives outside the bundle contract on purpose: distributions are their own flow, separate from the 7-action bundle limit." },
  ]},
  { id: "coin-creator", group: "Coin Creator & Manager", title: "Coin Creator", blocks: [
    { p: "Coin Creator is the Create Token action inside the bundler, so a launch is one bundle: Create Token is required, Create Pool and Add Liquidity are optional actions in the same transaction." },
    { h: "Launching a coin, step by step", list: [
      "Open Coin Creator. A Create Token card is added to your bundle automatically.",
      "Set name, symbol, decimals, and initial supply. The supply mints to your wallet.",
      "Optionally add Create Pool to open trading immediately.",
      "Optionally add Add Liquidity so the pool starts with depth.",
      "Simulate, then execute. Token, pool, and liquidity land atomically in one transaction.",
    ]},
    { p: "Because the launch is atomic, there is no window where the token exists but the pool does not, and nobody can trade against a half-launched coin." },
  ]},
  { id: "coin-manager", group: "Coin Creator & Manager", title: "Coin Manager", blocks: [
    { p: "Coin Manager is where you manage your token after launch, from one place, without touching a block explorer." },
    { list: [
      "See your token details, supply, and pools at a glance.",
      "Check liquidity positions tied to your token.",
      "Jump back into the bundler to add liquidity, swap, or distribute more supply.",
    ]},
    { h: "Coins created elsewhere", p: "Coin Manager only manages coins created through MerkleFi or imported into it. A coin created outside MerkleFi can be imported once for 0.005 ETH from the Import Coin tab, and the connected wallet must be the token owner. After import it appears in My Tokens like any MerkleFi coin." },
    { p: "Pair it with Batch Sender to distribute supply to your community, and with the bundler to trade or provide liquidity, all from the same wallet." },
  ]},
  { id: "smart-wallet", group: "Smart Wallet", title: "Smart Wallet Generator", blocks: [
    { p: "The Smart Wallet Generator grinds a wallet address with the pattern you want, for example 0xC0ffee... or an address ending in 0000. Generation runs entirely in your browser. The private key is created on your device and never leaves it, and MerkleFi never sees it." },
    { h: "How it works", list: [
      "Choose a prefix, a suffix, or both. Together they can be up to 8 characters, using hex characters 0-9 and a-f.",
      "Click Generate. Your CPU and GPU grind in parallel, checking millions of addresses per second on capable hardware. If WebGPU is unavailable, the CPU continues on its own.",
      "Progress is saved in your browser, so you can close the tab and resume the same search later.",
      "When a match is found, back up the private key immediately, then save the wallet as your Merkle Local Wallet or export it to use anywhere.",
    ]},
    { h: "Pricing and credits", p: "Patterns up to 4 characters are free. Longer patterns use a one-time credit for that exact length: 5 characters is $29, 6 is $79, 7 is $129, and 8 is $299, payable in USDC or ETH. Credits are tier-specific, a 6-character credit does not cover a 7-character pattern. A credit is reserved when grinding starts and consumed when your address is found, so the same credit cannot be reused for a second wallet." },
    { h: "Your saved progress is private", p: "Paid progress belongs to the wallet that paid for it. If that wallet is disconnected or a different wallet is connected, the generator pauses and hides your saved pattern, progress, credits, and result until the payer wallet reconnects." },
    { h: "From vanity address to USDC gas", p: "A found wallet can become your Merkle Local Wallet in one click, then connect it in the Bundler and run your first bundle to upgrade it to the MerkleFi implementation through EIP-7702. It keeps its address and can then pay gas in USDC through the paymaster. If you do not want a pattern, the same page can create a free instant wallet instead." },
    { h: "Managing local wallets", p: "Every wallet saved on this device is listed in the Merkle Local Wallet selector. From there you can copy its address, export a backup file with its private key, or delete it from the browser. Export before deleting: without the private key, access to its funds is lost permanently." },
    { h: "A vanity address is cosmetic", p: "A pattern does not make a wallet safer. Longer patterns only cost more of your own compute time, and the security of the wallet depends entirely on keeping its private key backed up and secret." },
  ]},
  { id: "vault-finder", group: "Vault Finder", title: "Vault Finder", blocks: [
    { p: "MerkleFi does not run its own vaults. The Vault Finder routes you to external DEX vaults, so your yield comes from established protocols and MerkleFi is the fastest path in and out." },
    { p: "Vault positions are detected automatically across your wallet, no manual vault address entry. Pairs like NVDAx/USDC, SPYx/USDC, and TSLAx/USDC launch with mainnet, so tokenized stock holders can earn on idle positions." },
    { p: "Deposit and withdraw are bundle actions, so you can swap into a pair and deposit into its vault in one transaction." },
  ]},
  { id: "paymaster", group: "Paymaster", title: "Paymaster: Gas in USDC", blocks: [
    { p: "You do not need ETH to use MerkleFi. With a Merkle local wallet, gas is paid in USDC through the paymaster instead of ETH. Behind that is a full ERC-4337 account abstraction setup with EIP-7702 delegation, an EntryPoint deposit, price oracle conversion, and simulation checks that keep the paymaster from ever paying for a failing bundle." },
    { h: "The problem it solves", p: "Most MerkleFi users hold USDC and tokenized stocks, not ETH. On a normal DEX they are stuck: every swap needs ETH for gas first, so they must buy ETH, withdraw it, and keep topping it up just to trade what they already own. The paymaster removes that step entirely. Gas is fronted in ETH by MerkleFi and repaid by the user in USDC, in the same flow." },
    { h: "Step 1: The Merkle local wallet", p: "USDC gas runs through the Merkle local wallet, a wallet generated in your browser and delegated to the MerkleFi account implementation with EIP-7702. External wallets cannot delegate to MerkleFi yet, because wallet apps do not expose delegation authorization signing to third-party apps. With an external wallet, use EOA mode and pay gas in ETH; the bundle, routing, and TIP are identical." },
    { list: [
      "Connect any ERC-20 wallet, not only MetaMask or Rabby, for EOA mode. USDC gas is available in the Merkle local wallet.",
      "Connect the local wallet in the Bundler and run your first bundle, even a single transaction. Clicking Enable USDC gas payment upgrades the wallet in that same transaction, no separate upgrade step.",
      "Your wallet can now execute bundles through the ERC-4337 EntryPoint while staying your normal EOA.",
      "Switching accounts re-reads delegation state per address, so a stale smart account address from a previous wallet is never reused.",
      "Delegation is revocable. Point the authorization back to the zero address and your wallet is a plain EOA again.",
    ]},
    { h: "Fresh wallet? Delegation comes first", p: "Yes, a fresh wallet can upgrade. Any wallet created in MerkleFi, an instant wallet or a vanity address from the Smart Wallet Generator, upgrades to the MerkleFi account implementation through EIP-7702 on its first bundle in the Bundler. It keeps the same address, needs no ETH to upgrade because the first bundle itself carries the delegation and its gas is already charged in USDC, and from then on the paymaster can sponsor its bundles. The paymaster only sponsors wallets delegated to the MerkleFi implementation, because that implementation is what lets the EntryPoint validate and execute your bundle. A fresh wallet created inside an external app such as MetaMask cannot upgrade here yet, because wallet apps do not let third-party apps request the delegation signature, and a wallet already delegated to a different implementation cannot be sponsored. For those wallets, use EOA mode and pay gas in ETH, or create a Merkle local wallet for USDC gas." },
    { h: "What delegation does and does not allow", p: "Delegation does not give MerkleFi custody. The account implementation only executes calls that you signed as part of a bundle, validated by the EntryPoint. MerkleFi cannot move your funds, cannot sign for you, and cannot execute anything outside a bundle you approved. If you never sign a bundle, nothing can happen." },
    { h: "Step 2: The EntryPoint deposit", p: "Under ERC-4337, a paymaster cannot just hold ETH in a wallet and pay gas from it. The ETH for gas must be deposited in the EntryPoint contract under the paymaster name, and the EntryPoint draws from that deposit when a sponsored bundle executes. MerkleFi keeps this deposit deliberately small and tops it up with a keeper as it is consumed." },
    { list: [
      "Small deposit, frequent top-up: even in a worst case, only the deposit is exposed, never the treasury.",
      "The keeper watches the deposit balance and refills it below a threshold, so sponsorship does not silently run dry mid-trade.",
      "USDC collected from users accumulates in the paymaster and is withdrawable by the owner to the treasury.",
      "Auto-swapping collected USDC back to ETH keeps the loop sustainable instead of draining treasury ETH over time.",
    ]},
    { h: "Step 3: Executing a sponsored bundle", list: [
      "You build a bundle and press Simulate. Simulation validates the user operation, the paymaster validation, and the bundle execution itself against current chain state.",
      "If simulation fails, the bundle is rejected before relay. The paymaster spends nothing and you are charged nothing.",
      "If simulation passes, you sign the user operation once.",
      "The EntryPoint calls validatePaymasterUserOp. The paymaster checks the operation is a MerkleFi bundle, estimates the gas cost, converts it to USDC using the ETH/USD oracle price, adds the 7% markup, and checks your USDC balance and allowance cover it.",
      "The bundle executes. The EntryPoint pays the bundler from the paymaster deposit, and the USDC gas repayment is collected from you in the same operation.",
      "The USDC charge is a prefund based on the gas estimate. Whatever is not used is refunded to you in the same transaction, so the net charge is the actual gas cost plus the 7% markup on gas only. The markup never applies to your bundle value: if an action needs ETH, for example adding liquidity, that ETH is charged at par, and only if your wallet is short of it. If your ETH balance already covers it, nothing extra is fronted or charged.",
      "Priority tiers work the same in sponsored mode: the full Fast, Priority, Sniper, or Custom bid is forwarded to the sequencer.",
    ]},
    { h: "Pricing: oracle and markup", p: "Gas is priced in ETH but repaid in USDC, so the paymaster reads an ETH/USD oracle at validation time and converts the estimated gas cost. On top of the converted gas cost sits a flat 7% markup on the gas only, never on the value of your bundle. That markup is the paymaster revenue and its buffer against price movement between validation and execution. The exact USDC amount is shown in the preview before you sign, no surprise charge after." },
    { h: "Failure protection", p: "The dangerous case for any paymaster is paying gas for transactions that fail, which is how paymasters get drained. MerkleFi defends in depth: simulation must pass all three validations before relay, the paymaster only sponsors MerkleFi bundle operations, and a bundle that fails on-chain charges zero TIP. A failing bundle is rejected up front instead of sponsored and reverted." },
    { h: "USDC allowance", p: "Repaying gas in USDC needs a USDC allowance to the paymaster, checked the same way bundle approvals are: on your first bundle the relayer sponsors that approve together with the EIP-7702 upgrade in one transaction, so a fresh wallet holding only USDC needs no ETH and no separate approve step. After that, existing allowance is read first. Keep a small USDC buffer above your trade amount so the gas repayment never competes with the trade itself." },
    { h: "No signing popup", p: "The Merkle local wallet signs in your browser, so sponsored bundles execute without a wallet popup once the wallet is set up. That is the trade-off of a browser wallet: keep only working balances in it, and move larger holdings to your main wallet." },
    { h: "Prefer ETH? That still works", p: "The paymaster is optional per bundle. Once your wallet is upgraded, turn off Pay gas in USDC (paymaster) in the bundle preview and gas plus TIP are paid in ETH from your wallet instead. The bundle, routing, and TIP are identical either way." },
  ]},
  { id: "fees", group: "Fees & Contracts", title: "Fees, In Full", blocks: [
    { list: [
      "Bundle TIP: base 0.000005 ETH per bundle plus 0.0000005 ETH per action, around 1 cent at typical prices. If the bundle fails, TIP is zero.",
      "Priority fee: choosing Fast, Priority, Sniper, or Custom adds 10% of the estimated priority cost to the TIP. The full priority bid goes to the sequencer.",
      "Create Token fee: 0.01 ETH fixed to the treasury, to prevent spam launches.",
      "Import Coin fee: 0.005 ETH one-time to manage a coin created outside MerkleFi. The connected wallet must be the token owner.",
      "Batch Sender fee: 0.000005 ETH per recipient, charged per chunk.",
      "Paymaster markup: 7% on gas when you pay gas in USDC.",
      "Smart Wallet Generator: patterns up to 4 characters are free. 5 characters is $29, 6 is $79, 7 is $129, 8 is $299, one-time per wallet, payable in USDC or ETH.",
      "DEX pool fees and slippage are set by the pools you route through, shown per route in Manual mode.",
    ]},
    { p: "All tips go to the treasury: 80% for protocol growth, 20% for team and infrastructure. Every cost is shown in the preview before execution, there are no surprise fees after signing." },
  ]},
  { id: "contracts", group: "Fees & Contracts", title: "Contract Addresses", blocks: [
    { p: "Arbitrum Sepolia (chain ID 421614):", list: [
      "MerkleBundler: 0xfe0E7ccDf4039d3082253a7Ee513a42db64bacDa",
      "TokenFactory: 0xC2F679445aa4d950959455B36a490872A4Dbd0d7",
      "Paymaster: 0x785a222CB3Afb00b3B888D83aAe40F51768b8A98",
      "BatchSender: 0x830840286fD4161C5C39B4d6b982c46E1A07D9e1",
      "CoinRegistry: 0xb1838168143c64ae594855e0De13bb15b02c7713",
      "VanityRegistry: 0xbb0697c3EDa56D60b440719c30BFb1685d582367",
      "MetadataRegistry: 0x28b9499D70d71E77e6c0C33B518C32C318aEba3e",
      "MerkleAccount implementation (EIP-7702 delegation target): 0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1",
      "Treasury: 0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426",
    ]},
    { p: "Always verify addresses against this page before interacting with a contract directly. MerkleFi will never ask for your private key or seed phrase." },
  ]},
  { id: "sdk-install", group: "SDK for Builders", title: "SDK: Install and Setup", blocks: [
    { p: "The MerkleFi SDK is a TypeScript package for searchers and builders. It exposes bundling, route finding, quotes, chained swaps, vault discovery, pool finding, and token launch, all against the same contracts the app uses." },
    { code: "npm install @merklefi/sdk ethers" },
    { p: "Set up a provider and signer. The SDK works with any ethers v6 signer:" },
    { code: 'import { ethers } from "ethers";\nimport { executeBundle, ACTIONS, WETH, USDC } from "@merklefi/sdk";\n\nconst provider = new ethers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");\nconst signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);\nconst me = await signer.getAddress();' },
    { p: "Keep private keys in environment variables, never in code you commit." },
  ]},
  { id: "sdk-send", group: "SDK for Builders", title: "SDK: Send", blocks: [
    { p: "A Send action needs the token, the recipient, and the amount. Use the zero address as tokenA for native ETH:" },
    { code: 'const result = await executeBundle(signer, [\n  {\n    actionType: ACTIONS.SEND,\n    tokenA: USDC,\n    to: "0xRecipientAddress",\n    amountA: ethers.parseUnits("100", 18),\n  },\n]);\nconsole.log(result.txHash, result.successes);' },
    { p: "executeBundle checks allowances and approves the bundler when needed, calculates TIP and factory fees, sends the transaction, and returns the hash, receipt, tip paid, and a successes array with one boolean per action. Note the testnet USDC is a mock with 18 decimals, so use parseUnits(amount, 18) on Arbitrum Sepolia; mainnet USDC uses 6." },
  ]},
  { id: "sdk-swap", group: "SDK for Builders", title: "SDK: Quote, Route, and Swap", blocks: [
    { p: "Quote a single Uniswap V3 pool with getQuote:" },
    { code: 'import { getQuote } from "@merklefi/sdk";\n\nconst amountOut = await getQuote(provider, WETH, USDC, ethers.parseEther("1"), 3000);\nconsole.log("1 WETH =", ethers.formatUnits(amountOut, 18), "USDC");' },
    { p: "Or find the best route across all supported DEXes and fee tiers with findRoute, then swap through it:" },
    { code: 'import { findRoute } from "@merklefi/sdk";\n\nconst amountIn = ethers.parseEther("0.1");\nconst route = await findRoute({ tokenIn: WETH, tokenOut: USDC, amountIn, provider });\n\nconst result = await executeBundle(signer, [\n  {\n    actionType: ACTIONS.SWAP,\n    adapter: route.adapter,\n    tokenA: WETH,\n    tokenB: USDC,\n    to: me,\n    amountA: amountIn,\n    amountB: (route.amountOut * 99n) / 100n,\n  },\n]);' },
    { p: "amountB is your minimum acceptable output. The example allows 1% slippage below the quoted route output; tighten or loosen it to your strategy." },
  ]},
  { id: "sdk-bundle", group: "SDK for Builders", title: "SDK: Multi-Action Bundles", blocks: [
    { p: "Pass up to 7 actions in one call. This wraps ETH, swaps part of it, and sends USDC, atomically:" },
    { code: 'const result = await executeBundle(\n  signer,\n  [\n    { actionType: ACTIONS.WRAP, amountA: ethers.parseEther("0.2"), to: me },\n    {\n      actionType: ACTIONS.SWAP,\n      tokenA: WETH,\n      tokenB: USDC,\n      to: me,\n      amountA: ethers.parseEther("0.1"),\n      amountB: 0n,\n    },\n    {\n      actionType: ACTIONS.SEND,\n      tokenA: USDC,\n      to: "0xRecipientAddress",\n      amountA: ethers.parseUnits("50", 18),\n    },\n  ],\n  { atomic: true }\n);' },
    { h: "Options", list: [
      "atomic: true for all-or-nothing, false to let successful actions land. Default false.",
      "deadline: unix timestamp after which the bundle must not execute.",
      "referrer: address credited for the bundle, for integrations.",
      "estimatedGasFee: reserved parameter, pass 0.",
      "extraEth / value: additional ETH to send with the bundle when actions need it.",
      "bundlerAddress: override the bundler contract, for testing new deployments.",
    ]},
    { p: "Action types: SEND 0, SWAP 1, ADD_LIQUIDITY 2, REMOVE_LIQUIDITY 3, WRAP 4, UNWRAP 5, CREATE_POOL 7, DEPOSIT_VAULT 8, WITHDRAW_VAULT 9, CREATE_TOKEN 10. Import them as ACTIONS from the SDK instead of using raw numbers." },
  ]},
  { id: "sdk-token", group: "SDK for Builders", title: "SDK: Create a Token", blocks: [
    { p: "createToken deploys an ERC-20 through the TokenFactory and pays the creation fee for you:" },
    { code: 'import { createToken } from "@merklefi/sdk";\n\nconst result = await createToken(signer, {\n  name: "My Token",\n  symbol: "MTK",\n  decimals: 18,\n  initialSupply: ethers.parseUnits("1000000", 18),\n});\nconsole.log(result.txHash);' },
    { p: "For a full launch, build the launch actions and execute them as one atomic bundle: create token, create pool, add liquidity. The SDK exports buildTokenLaunchActions for exactly this, and buildChainedSwapActions plus buildWethToUsdcToNvdaActions for chained stock swaps." },
    { code: 'import { buildWethToUsdcToNvdaActions, NVDAx } from "@merklefi/sdk";\n\nconst actions = buildWethToUsdcToNvdaActions(ethers.parseEther("1"), me, NVDAx);\nconst result = await executeBundle(signer, actions, { atomic: true });' },
  ]},
  { id: "sdk-reference", group: "SDK for Builders", title: "SDK: Reference", blocks: [
    { h: "Functions", list: [
      "executeBundle(signer, actions, options): execute a bundle, returns BundleResult.",
      "createBundle: alias of executeBundle.",
      "getQuote(provider, tokenIn, tokenOut, amountIn, fee): quote one Uniswap V3 pool, returns amountOut.",
      "findRoute({ tokenIn, tokenOut, amountIn, provider }): best route across DEXes, returns adapter and amountOut.",
      "createToken(signer, params): deploy a token through the factory.",
      "findAllPools / findBestPool / findBestRoute: pool discovery across UniswapV3, CamelotV3, CamelotV2, PancakeV3, SushiV3.",
      "findVaultRoutes / findAllVaultRoutes / getVaultPairs: external vault discovery.",
      "buildChainedSwapActions / buildWethToUsdcToNvdaActions: chained swap action builders.",
      "buildTokenLaunchActions: token launch action builder.",
    ]},
    { h: "Constants", list: [
      "Addresses: BUNDLER, TOKEN_FACTORY, PAYMASTER, TREASURY, WETH, USDC, NVDAx, SPYx, TSLAx.",
      "ADAPTERS: per-DEX adapter addresses. ACTIONS: action type numbers.",
      "Fees: BASE_TIP, PER_ACTION_TIP, GAS_SHARE_BPS, CREATE_TOKEN_FEE, MAX_ACTIONS_PER_BUNDLE.",
    ]},
    { p: "Source and issues: github.com/merklefi-dev. Package: npmjs.com/package/@merklefi/sdk." },
  ]},
  { id: "faq", group: "FAQ", title: "FAQ", blocks: [
    { h: "Is MerkleFi custodial?", p: "No. Assets stay in your wallet and every bundle is signed by you. The paymaster only fronts gas for bundles you signed." },
    { h: "What happens if a bundle fails?", p: "Simulation catches failing bundles before sending. If a bundle still fails on-chain, TIP is zero. With Atomic on, nothing executes; with Atomic off, successful actions still land." },
    { h: "Do I need ETH for gas?", p: "Not with a Merkle local wallet: gas is paid in USDC through the paymaster, plus a 7% markup on the gas only, never on your bundle value. With an external wallet, gas is paid in ETH in EOA mode." },
    { h: "How many actions per bundle?", p: "Up to 7. For distributions to many wallets, use Batch Sender, which chunks up to 1,000 recipients per transaction." },
    { h: "Which DEXes are supported?", p: "Uniswap V3, Camelot V3, Camelot V2, PancakeSwap V3, and SushiSwap V3, across all fee tiers." },
    { h: "Does MerkleFi see my vanity wallet private key?", p: "No. Vanity generation runs entirely in your browser, and the private key is created on your device. Back it up as soon as your address is found. If you lose it, nobody can recover the wallet, including us." },
    { h: "Can I reuse a vanity credit?", p: "No. A credit covers one wallet at one pattern length. It is reserved when grinding starts and consumed when your address is found. Patterns up to 4 characters are always free." },
    { h: "Is this mainnet?", p: "MerkleFi is live on Arbitrum Sepolia testnet today, built for Arbitrum One and Robinhood Chain. Testnet tokens have no real value." },
  ]},
];

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ position: "relative", marginTop: 16, overflow: "hidden", borderRadius: 16, background: "var(--text)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, borderBottom: "1px solid rgba(var(--ink-rgb),0.1)", padding: "12px 20px" }}>
        <span style={{ width: 10, height: 10, borderRadius: 999, background: "#FF5F57" }} />
        <span style={{ width: 10, height: 10, borderRadius: 999, background: "#FEBC2E" }} />
        <span style={{ width: 10, height: 10, borderRadius: 999, background: "#28C840" }} />
        <span style={{ marginLeft: 12, fontSize: 12, fontWeight: 700, color: "rgba(var(--ink-rgb),0.5)" }}>TypeScript</span>
        <button
          onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
          style={{ marginLeft: "auto", border: "none", borderRadius: 999, background: copied ? "var(--accent)" : "rgba(var(--ink-rgb),0.1)", padding: "4px 12px", fontSize: 12, fontWeight: 700, color: "#fff" }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre style={{ margin: 0, overflowX: "auto", padding: 20, fontSize: 14, lineHeight: 1.7, color: "#D7E3F5" }}><code>{code}</code></pre>
    </div>
  );
}

export default function DocsPage() {
  const groups = Array.from(new Set(SECTIONS.map((s) => s.group)));
  const [openId, setOpenId] = useState<string | null>("what-is-merklefi");
  const [navOpen, setNavOpen] = useState(false);
  return (
    <div className="mf-docs-hero" style={{ maxWidth: 1280, margin: "0 auto", padding: "64px 32px 96px" }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--accent)" }}>MerkleFi / Docs</p>
      <h1 className="mf-docs-title" style={{ margin: "16px 0 0", fontSize: 44, fontWeight: 800, lineHeight: 1.04, letterSpacing: "-0.03em", color: "var(--text)" }}>Documentation</h1>
      <p style={{ margin: "20px 0 0", maxWidth: 760, fontSize: 20, lineHeight: 1.7, color: "var(--muted)" }}>The full documentation: what MerkleFi is, the mechanism, every tool in detail, fees, contracts, and copy-paste SDK code for builders.</p>
      <button className="mf-docs-hamburger" onClick={() => setNavOpen(!navOpen)} aria-label="Docs menu" aria-expanded={navOpen}><span /><span /><span /></button><div className="mf-docs-layout" style={{ marginTop: 48, display: "grid", gridTemplateColumns: "290px 1fr", gap: 40, alignItems: "start" }}>
        <aside className={navOpen ? "mf-docs-aside open" : "mf-docs-aside"}>
          <nav className="mf-docs-nav" style={{ position: "sticky", top: 112, display: "grid", gap: 16, borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", padding: 16 }}>
            {groups.map((g) => (
              <div key={g}>
                <p style={{ margin: 0, padding: "0 12px", fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: SECTIONS.some((s) => s.group === g && s.id === openId) ? "var(--accent)" : "var(--text)" }}>{g}</p>
                <div style={{ marginTop: 4, display: "grid", gap: 2 }}>
                  {SECTIONS.filter((s) => s.group === g).map((s) => (
                    <a key={s.id} href={"#" + s.id} onClick={() => { setOpenId(s.id); setNavOpen(false); }} style={{ borderRadius: 8, padding: "6px 12px", fontSize: 16, fontWeight: openId === s.id ? 800 : 600, color: openId === s.id ? "#fff" : "var(--muted)", background: openId === s.id ? "var(--accent)" : "transparent", boxShadow: openId === s.id ? "0 10px 20px rgba(37,97,229,0.28)" : "none", textDecoration: "none" }}>{s.title}</a>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </aside>
        <div style={{ display: "grid", gap: 24 }} data-docs-main="1">
          {SECTIONS.filter((s) => s.id === openId).map((s) => (
            <section key={s.id} id={s.id} className="mf-docs-card" style={{ scrollMarginTop: 112, borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", padding: 40 }}>
              <details className="mf-docs-details" open={openId === s.id}>
                <summary className="mf-docs-summary" onClick={(e) => { e.preventDefault(); setOpenId(s.id); }} style={{ listStyle: "none" }}>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--accent)" }}>{s.group}</p>
                  <h2 style={{ margin: "8px 0 0", fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em", color: "var(--text)" }}>{s.title}</h2>
                </summary>
                <div className="mf-docs-body">
                  {s.blocks.map((b, i) => (
                    <div key={i}>
                      {b.h && <h3 style={{ margin: "24px 0 0", fontSize: 20, fontWeight: 800, color: "var(--text)" }}>{b.h}</h3>}
                      {b.p && <p style={{ margin: "12px 0 0", fontSize: 17, lineHeight: 1.8, color: "var(--muted)" }}>{b.p}</p>}
                      {b.list && (
                        <ul style={{ margin: "12px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 8 }}>
                          {b.list.map((item, j) => (
                            <li key={j} style={{ display: "flex", gap: 12, fontSize: 17, lineHeight: 1.8, color: "var(--muted)" }}>
                              <span style={{ marginTop: 12, width: 6, height: 6, flexShrink: 0, borderRadius: 999, background: "var(--accent)" }} />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {b.code && <CodeBlock code={b.code} />}
                    </div>
                  ))}
                </div>
              </details>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}





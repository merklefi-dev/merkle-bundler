import { configVariable, defineConfig } from "hardhat/config";
import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import hardhatMocha from "@nomicfoundation/hardhat-mocha";
import hardhatVerify from "@nomicfoundation/hardhat-verify";
import "dotenv/config";

const PRIVATE_KEY = process.env.PRIVATE_KEY || "";

export default defineConfig({
  plugins: [hardhatEthers, hardhatMocha, hardhatVerify],
  verify: { etherscan: { apiKey: configVariable("ETHERSCAN_API_KEY") } },
  solidity: {
    compilers: [
      {
        version: "0.8.28",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
        },
      },
      {
        version: "0.8.19",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
        },
      },
    ],
    overrides: {
      "contracts/MerkleTokenFactory.sol": {
        version: "0.8.24",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
          viaIR: true,
        },
      },
    },
  },
  chainDescriptors: {
    42161: {
      name: "Arbitrum One",
      chainType: "l1",
      hardforkHistory: { cancun: { blockNumber: 0 } },
    },
    4663: {
      name: "Robinhood Chain",
      chainType: "l1",
      hardforkHistory: { osaka: { blockNumber: 0 } },
    },
    8453: {
      name: "Base",
      chainType: "l1",
      hardforkHistory: { cancun: { blockNumber: 0 } },
    },
    421614: {
      name: "Arbitrum Sepolia",
      chainType: "l1",
      hardforkHistory: { shanghai: { blockNumber: 0 } },
    },
  },
  networks: {
    hardhat: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 42161,
      hardfork: "cancun",
    },
    node: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 42161,
      hardfork: "cancun",
    },
    robinhood: {
      type: "http",
      chainType: "l1",
      url: "https://rpc.mainnet.chain.robinhood.com",
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 4663,
    },
    robinhoodFork: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 4663,
      hardfork: "osaka",
      forking: { url: "https://rpc.mainnet.chain.robinhood.com" },
    },
    arbitrumFork: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 42161,
      hardfork: "cancun",
      forking: { url: "https://arb1.arbitrum.io/rpc" },
    },
    baseFork: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 8453,
      hardfork: "cancun",
      forking: { url: "https://mainnet.base.org" },
    },
    base: {
      type: "http",
      chainType: "l1",
      url: "https://mainnet.base.org",
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 8453,
    },
    arbitrumSepolia: {
      type: "http",
      chainType: "l1",
      url: "https://sepolia-rollup.arbitrum.io/rpc",
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
      chainId: 421614,
    },
  },
});









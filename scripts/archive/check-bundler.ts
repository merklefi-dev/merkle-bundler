import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();

  const BUNDLER = ethers.getAddress("0x8a78c7eE80FdA9169DcaFd7E104cffe5551AB08F");
  const OLD_ADAPTER = ethers.getAddress("0x1a626f4C2B77e4Edaf968d6Af4963DA85883d4c4");
  const NEW_ADAPTER = ethers.getAddress("0x74605eEfb20b57dBec6562e3Ca3fBe95b0826ED3");

  const bundler = new ethers.Contract(
    BUNDLER,
    [
      "function owner() view returns (address)",
      "function getAdapters() view returns (address[])",
      "function adapterCount() view returns (uint256)",
      "function adapters(uint256) view returns (address)",
      "function isAdapter(address) view returns (bool)",
      "function getAdapter(address) view returns (address)",
    ],
    signer
  );

  console.log("Bundler:", BUNDLER);
  console.log("Wallet:", signer.address);
  console.log("Owner:", await bundler.owner());

  // Try getAdapters
  try {
    const list = await bundler.getAdapters();
    console.log("getAdapters():", list);
  } catch (e: any) {
    console.log("getAdapters() not available:", (e?.message || "").slice(0, 200));
  }

  // Try adapterCount + adapters(index)
  try {
    const count = await bundler.adapterCount();
    console.log("adapterCount:", count.toString());
    for (let i = 0; i < Number(count); i++) {
      const a = await bundler.adapters(i);
      console.log(`adapters[${i}]:`, a);
    }
  } catch (e: any) {
    console.log("adapterCount/adapters() not available:", (e?.message || "").slice(0, 200));
  }

  // Try isAdapter
  for (const addr of [OLD_ADAPTER, NEW_ADAPTER]) {
    try {
      const ok = await bundler.isAdapter(addr);
      console.log(`isAdapter(${addr}):`, ok);
    } catch (e: any) {
      console.log(`isAdapter(${addr}) not available`);
    }
  }

  // Check adapter itself
  const adapter = new ethers.Contract(
    NEW_ADAPTER,
    [
      "function dexName() view returns (string)",
      "function dexVersion() view returns (string)",
      "function isActive() view returns (bool)",
      "function fee() view returns (uint24)",
    ],
    signer
  );
  console.log("New Adapter dexName:", await adapter.dexName());
  console.log("New Adapter dexVersion:", await adapter.dexVersion());
  console.log("New Adapter isActive:", await adapter.isActive());
  console.log("New Adapter fee:", await adapter.fee());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
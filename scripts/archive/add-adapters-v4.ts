import { network } from "hardhat";

async function main() {
  const { ethers } = await network.connect("arbitrumSepolia");
  const [signer] = await ethers.getSigners();
  console.log("Add adapters to V4 BARU, wallet:", signer.address);

  const BUNDLER = "0x897384f83db3931227a4f58B1846F565F0518C56";
  const bundler = await ethers.getContractAt("MerkleBundlerV4", BUNDLER);

  const adapters = [
    { name: "UniswapV3", address: "0x6e8eaACa8028FbCd565940a679f0536bDC10Fa23" },
    { name: "CamelotV3", address: "0xc067521A7C60f9379475959FB20E4c7b55FA2F06" },
    { name: "CamelotV2", address: "0xBe65710Afb2461A63A45749a78b4623F1d0B1918" },
    { name: "PancakeV3", address: "0xAbcC685Ef8DfadAF296120df56f680C6c6a39062" },
    { name: "SushiV3", address: "0x16672cAA148BAf917c8ccF2A403A18049CF87193" },
  ];

  for (const a of adapters) {
    const already = await bundler.isAdapter(a.address);
    if (already) {
      console.log(a.name, "already registered, skip:", a.address);
      continue;
    }
    const tx = await bundler.addAdapter(a.address, a.name);
    console.log("Adding", a.name, "tx:", tx.hash);
    await tx.wait();
    console.log("Added", a.name, a.address);
  }

  const all = await bundler.getAdapters();
  console.log("Total adapters on V4 BARU:", all.length);
  for (let i = 0; i < all.length; i++) {
    const name = await bundler.adapterName(all[i]);
    console.log(i, name, all[i]);
  }
  console.log("Add adapters V4 BARU done");
}

main().catch((e) => { console.error(e); process.exit(1); });


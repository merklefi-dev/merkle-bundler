import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";

export function saveDeployment(chainId, name, section, key, address) {
  mkdirSync("deployments", { recursive: true });
  const path = `deployments/${chainId}.json`;
  const data = existsSync(path)
    ? JSON.parse(readFileSync(path, "utf8"))
    : { chainId, name, contracts: {}, adapters: {}, history: [] };

  data.contracts ??= {};
  data.adapters ??= {};
  data.history ??= [];

  const old = data[section][key];
  if (old && old.toLowerCase() !== address.toLowerCase()) {
    data.history.push({ section, key, old, replacedBy: address, at: new Date().toISOString() });
  }

  data[section][key] = address;
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
  console.log(`saved ${section}.${key} = ${address} -> ${path}`);
}

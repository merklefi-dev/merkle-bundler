import { ethers } from "ethers";
import { TOKEN_FACTORY } from "./constants";
import type { CreateTokenParams } from "./types";

const FACTORY_ABI = [
  "function createToken(string name, string symbol, uint256 totalSupply, uint8 decimals, string description, string website) external payable returns (address)",
];

export const CREATION_FEE = ethers.parseEther("0.0025");

export async function createToken(
  signer: any,
  params: CreateTokenParams
) {
  const factory = new ethers.Contract(TOKEN_FACTORY, FACTORY_ABI, signer);
  const tx = await factory.createToken(
    params.name,
    params.symbol,
    params.totalSupply,
    params.decimals,
    params.description,
    params.website,
    { value: CREATION_FEE }
  );
  const receipt = await tx.wait();
  console.log("Token created, tx:", receipt.hash);
  return receipt;
}

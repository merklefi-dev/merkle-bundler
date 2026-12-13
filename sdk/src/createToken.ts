import { ethers } from "ethers";
import { TOKEN_FACTORY } from "./constants";
import type { CreateTokenParams } from "./types";

const FACTORY_ABI = [
  "function createToken(string name, string symbol, uint256 initialSupply, uint8 decimals_, bool mintable, string logoURI) external payable returns (address)",
];

export const CREATION_FEE = ethers.parseEther("0.001");

export async function createToken(
  signer: any,
  params: CreateTokenParams
) {
  const factory = new ethers.Contract(TOKEN_FACTORY, FACTORY_ABI, signer);
  const tx = await factory.createToken(
    params.name,
    params.symbol,
    params.initialSupply,
    params.decimals,
    params.mintable,
    params.logoURI,
    { value: CREATION_FEE }
  );
  const receipt = await tx.wait();
  console.log("Token created, tx:", receipt.hash);
  return receipt;
}
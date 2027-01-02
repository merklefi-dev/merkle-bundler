import { ethers } from "ethers";
import type { Action, CreateTokenParams, BundleResult } from "./types.js";
export declare const CREATION_FEE = 10000000000000000n;
export declare function buildCreateTokenAction(p: CreateTokenParams): Action;
export declare function createToken(signer: ethers.Signer, p: CreateTokenParams): Promise<BundleResult>;
export declare function getCreateTokenFee(): bigint;

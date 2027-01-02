import { ethers } from "ethers";
import type { ActionInput, BundleResult } from "./types.js";
export interface ExecuteBundleOptions {
    atomic?: boolean;
    deadline?: number;
    referrer?: string;
    estimatedGasFee?: bigint;
    extraEth?: bigint;
    value?: bigint;
    bundlerAddress?: string;
}
export interface ExecuteBundleParams extends ExecuteBundleOptions {
    signer: ethers.Signer;
    actions: any[];
}
export declare function executeBundle(params: ExecuteBundleParams): Promise<BundleResult>;
export declare function executeBundle(signer: ethers.Signer, actions: ActionInput[], options?: ExecuteBundleOptions): Promise<BundleResult>;
export declare function executeBundleAtomic(signer: ethers.Signer, actions: ActionInput[], options?: Omit<ExecuteBundleOptions, "atomic">): Promise<BundleResult>;
export declare function executeBundleNonAtomic(signer: ethers.Signer, actions: ActionInput[], options?: Omit<ExecuteBundleOptions, "atomic">): Promise<BundleResult>;

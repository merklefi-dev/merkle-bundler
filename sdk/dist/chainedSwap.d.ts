import type { Action } from "./types.js";
export interface ChainedSwapParams {
    tokenIn: string;
    tokenMid: string;
    tokenOut: string;
    amountIn: bigint;
    to: string;
    adapter?: string;
    adapterMid?: string;
    deadline?: number;
}
export declare function buildChainedSwapActions(p: ChainedSwapParams): Action[];
export declare function buildWethToUsdcToNvdaActions(amountIn: bigint, to: string, nvdaAddress: string): Action[];

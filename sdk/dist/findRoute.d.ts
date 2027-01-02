import { ethers } from "ethers";
import type { RouteResult } from "./types.js";
export interface FindRouteParams {
    tokenIn: string;
    tokenOut: string;
    amountIn: bigint;
    chainId?: number;
    provider?: ethers.Provider;
    pools?: Partial<Record<"Fluid" | "Curve", string[]>>;
}
export declare function findRoute(p: FindRouteParams): Promise<RouteResult | null>;

import type { Action, CreateTokenParams } from "./types.js";
export interface TokenLaunchParams {
    tokenParams: CreateTokenParams;
    to: string;
    tokenB?: string;
    wantLP?: boolean;
    wantPool?: boolean;
    lpAmountA?: bigint;
    lpAmountB?: bigint;
    fee?: number;
    sqrtPriceX96?: bigint;
    deadline?: number;
}
export declare function buildTokenLaunchActions(p: TokenLaunchParams): Action[];

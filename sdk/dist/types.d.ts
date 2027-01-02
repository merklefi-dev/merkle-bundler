export interface Action {
    actionType: number;
    adapter: string;
    tokenA: string;
    tokenB: string;
    to: string;
    amountA: bigint;
    amountB: bigint;
    deadline: number;
    data: string;
}
export type BundleAction = Action;
export interface ActionInput {
    actionType: number;
    adapter?: string;
    tokenA?: string;
    tokenB?: string;
    to?: string;
    amountA?: bigint;
    amountB?: bigint;
    deadline?: number;
    data?: string;
}
export interface CreateTokenParams {
    name: string;
    symbol: string;
    decimals?: number;
    initialSupply?: bigint;
    supply?: bigint;
    to?: string;
    recipient?: string;
    mintable?: boolean;
    logoURI?: string;
    [key: string]: any;
}
export interface RouteResult {
    adapter: string;
    tokenIn: string;
    tokenOut: string;
    amountIn?: bigint;
    amountOut?: bigint;
    amountA?: bigint;
    amountB?: bigint;
    fee?: number;
    path?: string[];
    [key: string]: any;
}
export interface BundleResult {
    hash: string;
    txHash: string;
    receipt: any;
    tip: bigint;
    factoryFees: bigint;
    valueSent: bigint;
    successes: boolean[];
    atomic: boolean;
}

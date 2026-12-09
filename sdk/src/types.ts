export type RouteResult = {
  dex: string;
  adapter: string;
  amountOut: bigint;
  fee: number;
};

export type BundleAction = {
  actionType: number;
  adapter: string;
  tokenA: string;
  tokenB: string;
  to: string;
  amountA: bigint;
  amountB: bigint;
  deadline: number;
  data: string;
};

export type CreateTokenParams = {
  name: string;
  symbol: string;
  totalSupply: bigint;
  decimals: number;
  description: string;
  website: string;
};

export type BundleResult = {
  hash: string;
};
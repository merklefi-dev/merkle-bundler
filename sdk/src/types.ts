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
  initialSupply: bigint;
  decimals: number;
  mintable: boolean;
  logoURI: string;
};

export type BundleResult = {
  hash: string;
};
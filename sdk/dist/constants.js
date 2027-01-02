"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VAULTS_BY_CHAIN = exports.VENUES_BY_CHAIN = exports.CONTRACTS_BY_CHAIN = exports.LP_TICK_UPPER = exports.LP_TICK_LOWER = exports.LP_FEE = exports.SWAP_FEE = exports.MAX_ACTIONS_PER_BUNDLE = exports.CREATE_TOKEN_FEE = exports.TIP = exports.MIN_TIP = exports.GAS_SHARE_BPS = exports.PER_ACTION_TIP = exports.BASE_TIP = exports.ACTIONS = exports.RPC_BY_CHAIN = exports.DEX_INFRA_BY_CHAIN = exports.ADAPTERS_BY_CHAIN = exports.ADAPTERS = exports.ZERO_ADDRESS = exports.CAMELOT_V2_ROUTER = exports.CAMELOT_V3_QUOTER = exports.UNI_QUOTER = exports.NEW_TOKEN = exports.TSLAx = exports.SPYx = exports.NVDAx = exports.USDC = exports.WETH = exports.TREASURY = exports.ENTRYPOINT_V06 = exports.ENTRYPOINT_V07 = exports.MERKLE_7702_IMPL = exports.PAYMASTER_LEGACY = exports.PAYMASTER = exports.TOKEN_FACTORY = exports.BUNDLER = void 0;
exports.BUNDLER = "0xfe0E7ccDf4039d3082253a7Ee513a42db64bacDa";
exports.TOKEN_FACTORY = "0xC2F679445aa4d950959455B36a490872A4Dbd0d7";
exports.PAYMASTER = "0x785a222CB3Afb00b3B888D83aAe40F51768b8A98";
exports.PAYMASTER_LEGACY = "0xdb1ed3c50f52D4248Df2839AD6a33fE97Fa43735";
exports.MERKLE_7702_IMPL = "0xBb6be4ECf4DEb3F37462A89088D67AA2073499F1";
exports.ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";
exports.ENTRYPOINT_V06 = "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789";
exports.TREASURY = "0xaaa7B67293a59c2C5440388eD7c6C2Dc93A95426";
exports.WETH = "0x4c5ad485c18216aAF0d0A13dc1B1F1F76460503a";
exports.USDC = "0xe323ABa063199b4F7fa29c981De1e37557ac634F";
exports.NVDAx = "0x0F19989b827Bc031e68ac5D06642BfB118800EFA";
exports.SPYx = "0xCc53FAeD0c419a0a67FFA45a5908Dee43a689313";
exports.TSLAx = "0x0fFd5526C3eE0c2346fB5A1Ba61b8DB8165Bc7Ea";
exports.NEW_TOKEN = "0x0000000000000000000000000000000000000001";
exports.UNI_QUOTER = "0x2779a0CC1c3e0E44D2542EC3e79e3864Ae93Ef0B";
exports.CAMELOT_V3_QUOTER = "0xe49ef2F48539EA7498605CC1B3a242042cb5FC83";
exports.CAMELOT_V2_ROUTER = "0xc873fEcbd354f5A56E00E710B90EF4201db2448d";
exports.ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
exports.ADAPTERS = {
    UniswapV3: "0x28f006145Ff437807adf3Bc588c84B0007223598",
    CamelotV3: "0x01b5a1cD1c95a7A0c1A23d69F8d28Cb6262635A9",
    CamelotV2: "0xDAB6e916d56A1E10AC00F5b49bDABc127993fc86",
    PancakeV3: "0x24E1c59afF0AC3648bDE1e6d5a780B4ad660631B",
    SushiV3: "0x16672cAA148BAf917c8ccF2A403A18049CF87193",
    UniswapV4: exports.ZERO_ADDRESS,
    Aero: exports.ZERO_ADDRESS,
    Ramses: exports.ZERO_ADDRESS,
    Metric: exports.ZERO_ADDRESS,
    Giga: exports.ZERO_ADDRESS,
    Alandale: exports.ZERO_ADDRESS,
    Fables: exports.ZERO_ADDRESS,
    Up: exports.ZERO_ADDRESS,
    Fluid: exports.ZERO_ADDRESS,
    Curve: exports.ZERO_ADDRESS,
};
exports.ADAPTERS_BY_CHAIN = {
    421614: { ...exports.ADAPTERS },
    84532: {
        UniswapV3: "0x6a6fED667E15DA1e7Ebd59601e756CF859FaD03B",
        CamelotV3: exports.ZERO_ADDRESS, CamelotV2: exports.ZERO_ADDRESS, PancakeV3: exports.ZERO_ADDRESS,
        SushiV3: exports.ZERO_ADDRESS, UniswapV4: exports.ZERO_ADDRESS, Aero: exports.ZERO_ADDRESS,
        Ramses: exports.ZERO_ADDRESS, Metric: exports.ZERO_ADDRESS, Giga: exports.ZERO_ADDRESS,
        Alandale: exports.ZERO_ADDRESS, Fables: exports.ZERO_ADDRESS, Up: exports.ZERO_ADDRESS,
        Fluid: exports.ZERO_ADDRESS, Curve: exports.ZERO_ADDRESS,
    },
    46630: {
        UniswapV3: "0x6a6fED667E15DA1e7Ebd59601e756CF859FaD03B",
        CamelotV3: exports.ZERO_ADDRESS, CamelotV2: exports.ZERO_ADDRESS, PancakeV3: exports.ZERO_ADDRESS,
        SushiV3: exports.ZERO_ADDRESS, UniswapV4: exports.ZERO_ADDRESS, Aero: exports.ZERO_ADDRESS,
        Ramses: exports.ZERO_ADDRESS, Metric: exports.ZERO_ADDRESS, Giga: exports.ZERO_ADDRESS,
        Alandale: exports.ZERO_ADDRESS, Fables: exports.ZERO_ADDRESS, Up: exports.ZERO_ADDRESS,
        Fluid: exports.ZERO_ADDRESS, Curve: exports.ZERO_ADDRESS,
    },
    4663: {
        UniswapV3: exports.ZERO_ADDRESS,
        CamelotV3: exports.ZERO_ADDRESS,
        CamelotV2: exports.ZERO_ADDRESS,
        PancakeV3: exports.ZERO_ADDRESS,
        SushiV3: exports.ZERO_ADDRESS,
        UniswapV4: exports.ZERO_ADDRESS,
        Aero: exports.ZERO_ADDRESS,
        Ramses: exports.ZERO_ADDRESS,
        Metric: exports.ZERO_ADDRESS,
        Giga: exports.ZERO_ADDRESS,
        Alandale: exports.ZERO_ADDRESS,
        Fables: exports.ZERO_ADDRESS,
        Up: exports.ZERO_ADDRESS,
        Fluid: exports.ZERO_ADDRESS,
        Curve: exports.ZERO_ADDRESS,
    },
    8453: {
        UniswapV3: exports.ZERO_ADDRESS,
        CamelotV3: exports.ZERO_ADDRESS,
        CamelotV2: exports.ZERO_ADDRESS,
        PancakeV3: exports.ZERO_ADDRESS,
        SushiV3: exports.ZERO_ADDRESS,
        UniswapV4: exports.ZERO_ADDRESS,
        Aero: exports.ZERO_ADDRESS,
        Ramses: exports.ZERO_ADDRESS,
        Metric: exports.ZERO_ADDRESS,
        Giga: exports.ZERO_ADDRESS,
        Alandale: exports.ZERO_ADDRESS,
        Fables: exports.ZERO_ADDRESS,
        Up: exports.ZERO_ADDRESS,
        Fluid: exports.ZERO_ADDRESS,
        Curve: exports.ZERO_ADDRESS,
    },
    42161: {
        UniswapV3: exports.ZERO_ADDRESS,
        CamelotV3: exports.ZERO_ADDRESS,
        CamelotV2: exports.ZERO_ADDRESS,
        PancakeV3: exports.ZERO_ADDRESS,
        SushiV3: exports.ZERO_ADDRESS,
        UniswapV4: exports.ZERO_ADDRESS,
        Aero: exports.ZERO_ADDRESS,
        Ramses: exports.ZERO_ADDRESS,
        Metric: exports.ZERO_ADDRESS,
        Giga: exports.ZERO_ADDRESS,
        Alandale: exports.ZERO_ADDRESS,
        Fables: exports.ZERO_ADDRESS,
        Up: exports.ZERO_ADDRESS,
        Fluid: exports.ZERO_ADDRESS,
        Curve: exports.ZERO_ADDRESS,
    },
};
exports.DEX_INFRA_BY_CHAIN = {
    421614: {},
    42161: {
        fluidFactory: "0x91716c4eda1fb55e84bf8b4c7085f84285c19085",
        curveMetaRegistry: "0x13526206545e2DC7CcfBaF28dC88F440ce7AD3e0",
    },
};
exports.RPC_BY_CHAIN = {
    421614: "https://sepolia-rollup.arbitrum.io/rpc",
    42161: "https://arb1.arbitrum.io/rpc",
    46630: "https://robinhood-sepolia-rpc.publicnode.com",
    4663: "https://rpc.mainnet.chain.robinhood.com",
    8453: "https://base-rpc.publicnode.com",
    84532: "https://sepolia.base.org",
};
exports.ACTIONS = {
    SEND: 0,
    SWAP: 1,
    ADD_LIQUIDITY: 2,
    REMOVE_LIQUIDITY: 3,
    WRAP: 4,
    UNWRAP: 5,
    PULL: 6,
    CREATE_POOL: 7,
    DEPOSIT_VAULT: 8,
    WITHDRAW_VAULT: 9,
    CREATE_TOKEN: 10,
    SUPPLY: 11,
    SUPPLY_COLLATERAL: 12,
    BORROW: 13,
    REPAY: 14,
    WITHDRAW_LENDING: 15,
    WITHDRAW_COLLATERAL: 16,
    CLAIM_FEES: 17,
    CLAIM_REWARDS: 18,
};
exports.BASE_TIP = 5000000000000n;
exports.PER_ACTION_TIP = 500000000000n;
exports.GAS_SHARE_BPS = 0n;
exports.MIN_TIP = 5000000000000n;
exports.TIP = exports.BASE_TIP;
exports.CREATE_TOKEN_FEE = 10000000000000000n;
exports.MAX_ACTIONS_PER_BUNDLE = 7;
exports.SWAP_FEE = 3000;
exports.LP_FEE = 3000;
exports.LP_TICK_LOWER = -887220;
exports.LP_TICK_UPPER = 887220;
exports.CONTRACTS_BY_CHAIN = {
    421614: { bundler: exports.BUNDLER, paymaster: exports.PAYMASTER, tokenFactory: exports.TOKEN_FACTORY, weth: exports.WETH, usdc: exports.USDC, usdcDecimals: 18, oracle: exports.ZERO_ADDRESS },
    4663: { bundler: exports.ZERO_ADDRESS, paymaster: exports.ZERO_ADDRESS, tokenFactory: exports.ZERO_ADDRESS, weth: "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73", usdc: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", usdcDecimals: 6, oracle: exports.ZERO_ADDRESS },
    46630: {
        bundler: "0x92B3f5D9c1014645163DA76B945c0081114bfe29",
        paymaster: "0x13064C9C89F2D7EC385A3e324aCD68b1003e5EAA",
        tokenFactory: "0xd464030586a86613e90f0E33cB712ec5e24aFBc5",
        weth: "0x63F93E0CBEA7e83519b6E37D047904d4EaC9F3d2",
        usdc: "0x9c148df92bCa160d12849cDb6EEC81657589C023",
        usdcDecimals: 6,
        oracle: "0x890FE7d0681866a68Cf9fB1409aB0bb96613f90D",
    },
    8453: { bundler: exports.ZERO_ADDRESS, paymaster: exports.ZERO_ADDRESS, tokenFactory: exports.ZERO_ADDRESS, weth: "0x4200000000000000000000000000000000000006", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", usdcDecimals: 6, oracle: exports.ZERO_ADDRESS },
    84532: { bundler: "0xd464030586a86613e90f0E33cB712ec5e24aFBc5", paymaster: "0xD37089544099CE54AF6Eac85703E520Ebb993F91", tokenFactory: "0x890FE7d0681866a68Cf9fB1409aB0bb96613f90D", weth: "0x4200000000000000000000000000000000000006", usdc: "0xC464da097ce7C713672D565594AB68E8C3b476BD", usdcDecimals: 6, oracle: "0x9c148df92bCa160d12849cDb6EEC81657589C023" },
};
exports.VENUES_BY_CHAIN = {
    84532: {
        weth: "0x4200000000000000000000000000000000000006",
        usdc: "0xC464da097ce7C713672D565594AB68E8C3b476BD",
        uniswapV3Factory: "0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24",
        uniswapV3PositionManager: "0x27F971cb582BF9E50F397e4d29a5C7A34f11faA2",
        uniswapV3Router: "0x94cC0AaC535CCDB3C01d6787D6413C739ae12bc4",
        uniswapV3Pool: "0xd0540bF18bFdCFA88D110CC5F5dF0cf3FE77963e",
    },
    46630: {
        weth: "0x63F93E0CBEA7e83519b6E37D047904d4EaC9F3d2",
        usdc: "0x9c148df92bCa160d12849cDb6EEC81657589C023",
        uniswapV3Factory: "0x1b7BD125C477016e8BB66f5f431eAA70a2B01C2b",
        uniswapV3PositionManager: "0x8A1454569FDb031beA32D49D322CC95314faF7ac",
        uniswapV3Router: "0xCD3953A89aD61fa80cCaceA5829f0C0524e60A5e",
        uniswapV3Pool: "0x6bF35A3318910D762A5D52a86b2760BEdf2055a3",
    },
    42161: {
        weth: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
        usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
        usdt: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
        uniswapV3Factory: "0x1F98431c8aD98523631AE4a59f267346ea31F984",
        uniswapV3PositionManager: "0xC36442b4a4522E871399CD717aBDD847Ab11FE88",
        uniswapV3Router: "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45",
        pancakeFactory: "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
        pancakePositionManager: "0x46A15B0b27311cedF172AB29E4f4766fbE7F4364",
        pancakeRouter: "0x32226588378236Fd0c7c4053999F88aC0e5cAc77",
        sushiFactory: "0x1af415a1EbA07a4986a52B6f2e7dE7003D82231e",
        sushiPositionManager: "0xf0cbce1942a68beb3d1b73f0dd86c8dcc363ef49",
        camelotV3Factory: "0x1a3c9B1d2F0529D97f2afC5136Cc23e58f1FD35B",
        camelotV3PositionManager: "0x00c7f3082833e796A5b3e4Bd59f6642FF44DCD15",
        camelotV2Factory: "0x6EcCab422D763aC031210895C81787E87B43A652",
        camelotV2Router: "0xc873fEcbd354f5A56E00E710B90EF4201db2448d",
        uniswapV4PoolManager: "0x360e68faccca8ca495c1b759fd9eee466db9fb32",
        uniswapV4StateView: "0x76fd297e2d437cd7f76d50f01afe6160f86e9990",
        uniswapV4PositionManager: "0xd88F38F930b7952f2DB2432Cb002E7abbF3dD869",
        fluidFactory: "0x91716c4eda1fb55e84bf8b4c7085f84285c19085",
        fluidPoolUsdcUsdt: "0x3c0441b42195f4ad6aa9a0978e06096ea616cda7",
        curveMetaRegistry: "0x13526206545e2DC7CcfBaF28dC88F440ce7AD3e0",
        curvePoolUsdcUsdt: "0x49b720f1aab26260beaec93a7beb5bf2925b2a8f",
        aavePool: "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
        compoundUsdc: "0x9c4ec768c28520B50860ea7a15bd7213a9fF58bf",
        compoundUsdcE: "0xA5EDBDD9646f8dFF606d7448e414884C7d905dCA",
        compoundWeth: "0x6f7D514bbD4aFf3BcD1140B7344b32f063dEe486",
        compoundUsdt: "0xd98Be00b5D27fc98112BdE293e487f8D4cA57d07",
        aaveAWeth: "0xe50fA9b3c56FfB159cB0FCA61F5c9D750e8128c8",
        aaveAUsdc: "0x724dc807b04555b71ed48a6896b6F41593b8C637",
        morpho: "0x6c247b1F6182318877311737BaC0844bAa518F5e",
        morphoMarketUsdcWeth: "0xca83d02be579485cc10945c9597a6141e772f1cf0e0aa28d09a327b6cbd8642c",
        morphoOracleWethUsdc: "0x282FEB10549fde52bD61A6979424Ddf18A4971A2",
        morphoIrm: "0x66F30587FB8D4206918deb78ecA7d5eBbafD06DA",
    },
    4663: {
        weth: "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73",
        usdg: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
        morpho: "0x9D53d5E3bd5E8d4Cbfa6DB1ca238AEA02E651010",
        uniswapV3Factory: "0x1f7d7550B1b028f7571E69A784071F0205FD2EfA",
        uniswapV3PositionManager: "0x73991a25c818bf1f1128deaab1492d45638de0d3",
        uniswapV3Router: "0xCaf681a66D020601342297493863E78C959E5cb2",
        aeroFactory: "0xc63d7338c178e805c544b8f897066bd3bbcbe136",
        aeroPositionManager: "0x4857DB576eE0e45F10525eC59527BfD10beeC60b",
        ramsesFactory: "0xe0c4ceb92d08ca985bb70fe0a22feb121a9854a8",
        metricFactory: "0xfbE0C77E5Ac02bAd241fd430307478Eb91A8A92B",
        metricRouter: "0x3A2fAa92eeC77A0Cc435760A710D7cE13F000D7c",
        metricPoolWethUsdg: "0x702fa9B2Fe92dcA514857F99b904CC1c6e2F698A",
        gigaFactory: "0xEce6eCd61177336ea6Fb9b17937AC439D85EE20B",
        gigaPositionManager: "0xA79F5775b0B49E51202c48DDF03F380FaA96f641",
        gigaRouter: "0x57a148316B58C6a20d748a8581Cd416ed7dBE82D",
        alandaleFactory: "0x16494A80E08Bcb9285D87b67149d7b01774D82F8",
        fablesPoolManager: "0x8366a39CC670B4001A1121B8F6A443A643e40951",
        fablesStateView: "0xf3334192d15450cdd385c8b70e03f9a6bd9e673b",
        fablesPositionManager: "0x58daec3116aae6d93017baaea7749052e8a04fa7",
        fablesPoolWethUsdg: "0x06a889870C8f83640D6816319f72e2aA579b6080",
        upFactory: "0x1ac9db4a2608ba45d6127b1737949b51bb54b7f3",
        upPositionManager: "0x07F44c47743A2f36414A82b9F558ECFCf0EEdCEf",
    },
    8453: {
        weth: "0x4200000000000000000000000000000000000006",
        usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        usdt: "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2",
        uniswapV3Factory: "0x33128a8fC17869897dcE68Ed026d694621f6FDfD",
        uniswapV3Quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a",
        uniswapV3Router: "0x2626664c2603336e57b271c5c0b26f421741e481",
        uniswapV4PoolManager: "0x498581fF718922c3f8e6A244956aF099B2652b2B",
        uniswapV4Quoter: "0xE1A6C5803e3c44368b171BD680c7D32dfc92CA47",
        uniswapV4StateView: "0xa3c0c9b65bad0b08107aa264b0f3db444b867a71",
        aeroFactory: "0x5e7BB104d84c7CB9B682AaC2F3d509f5F406809A",
        aeroFactoryGaugesV3: "0xf8f2eB4940CFE7d13603DDDD87f123820Fc061Ef",
        aeroQuoter: "0x86D33DCbEC9c75897c6Ce521f33CF84009c4272e",
        aeroRouter: "0x33a47A122De0B5c429Ba79E6d17965B0e841c60e",
        pancakeFactory: "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
        pancakeQuoter: "0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997",
        aavePool: "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
        compoundUsdc: "0xb125e6687d4313864e53df431d5425969c15eb2f",
        compoundAero: "0x784efeb622244d2348d4f2522f8860b96fbece89",
        morpho: "0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb",
        uniswapV3PositionManager: "0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1",
        uniswapV4PositionManager: "0x7C5f5A4bBd8fD63184577525326123B519429bDc",
        aeroPositionManager: "0x827922686190790b37229fd06084350E74485b72",
        pancakePositionManager: "0x46A15B0b27311cedF172AB29E4f4766fbE7F4364",
    },
};
exports.VAULTS_BY_CHAIN = {
    4663: [
        { name: "Steakhouse USDG", symbol: "steakUSDG", vault: "0xBeEff033F34C046626B8D0A041844C5d1A5409dd", asset: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", assetSymbol: "USDG", curator: "Steakhouse" },
    ],
    42161: [
        { name: "Steakhouse High Yield USDC", symbol: "bbqUSDC", vault: "0x5c0C306Aaa9F877de636f4d5822cA9F2E81563BA", asset: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", assetSymbol: "USDC", curator: "Steakhouse" },
        { name: "Gauntlet USDC Prime", symbol: "gtUSDCp", vault: "0x7c574174DA4b2be3f705c6244B4BfA0815a8B3Ed", asset: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", assetSymbol: "USDC", curator: "Gauntlet" },
        { name: "Gauntlet USDC Core", symbol: "gtUSDCc", vault: "0x7e97fa6893871A2751B5fE961978DCCb2c201E65", asset: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", assetSymbol: "USDC", curator: "Gauntlet" },
    ],
    8453: [
        { name: "Steakhouse High Yield USDC", symbol: "sirloinUSDC", vault: "0xbeeff2490FEffa212faC2f6553682C219E6a8845", asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", assetSymbol: "USDC", curator: "Steakhouse" },
        { name: "Gauntlet USDC Prime", symbol: "gtUSDCp", vault: "0xeE8F4eC5672F09119b96Ab6fB59C27E1b7e44b61", asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", assetSymbol: "USDC", curator: "Gauntlet" },
        { name: "Steakhouse USDC", symbol: "steakUSDC", vault: "0xbeeF010f9cb27031ad51e3333f9aF9C6B1228183", asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", assetSymbol: "USDC", curator: "Steakhouse" },
        { name: "Steakhouse Prime USDC", symbol: "steakUSDC", vault: "0xBEEFE94c8aD530842bfE7d8B397938fFc1cb83b2", asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", assetSymbol: "USDC", curator: "Steakhouse" },
        { name: "Moonwell Flagship USDC", symbol: "mwUSDC", vault: "0xc1256Ae5FF1cf2719D4937adb3bbCCab2E00A2Ca", asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", assetSymbol: "USDC", curator: "Moonwell" },
        { name: "Gauntlet USDC Core", symbol: "gtUSDCc", vault: "0xc0c5689e6f4D256E861F65465b691aeEcC0dEb12", asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", assetSymbol: "USDC", curator: "Gauntlet" },
        { name: "Gauntlet WETH Core", symbol: "gtWETHc", vault: "0x6b13c060F13Af1fdB319F52315BbbF3fb1D88844", asset: "0x4200000000000000000000000000000000000006", assetSymbol: "WETH", curator: "Gauntlet" },
        { name: "Steakhouse ETH", symbol: "steakETH", vault: "0xbEEf050a7485865A7a8d8Ca0CC5f7536b7a3443e", asset: "0x4200000000000000000000000000000000000006", assetSymbol: "WETH", curator: "Steakhouse" },
    ],
};

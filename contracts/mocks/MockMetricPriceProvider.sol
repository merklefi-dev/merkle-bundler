// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract MockMetricPriceProvider {
    function getQuote() external pure returns (uint128 bidPrice, uint128 askPrice, uint128 referencePrice) {
        return (30314223867975093761944, 30349882595195455325492, 30323118009099498237908);
    }
    function baseToken() external pure returns (address) {
        return 0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73;
    }
    function quoteToken() external pure returns (address) {
        return 0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168;
    }
    function token0() external pure returns (address) {
        return 0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73;
    }
    function token1() external pure returns (address) {
        return 0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168;
    }
}

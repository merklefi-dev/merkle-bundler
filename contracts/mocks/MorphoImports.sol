// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.19;

import {Morpho} from "@morpho-org/morpho-blue/src/Morpho.sol";
import {IrmMock} from "@morpho-org/morpho-blue/src/mocks/IrmMock.sol";
import {OracleMock} from "@morpho-org/morpho-blue/src/mocks/OracleMock.sol";

contract MorphoTest is Morpho {
    constructor(address newOwner) Morpho(newOwner) {}
}

contract IrmMockTest is IrmMock {}

contract OracleMockTest is OracleMock {}
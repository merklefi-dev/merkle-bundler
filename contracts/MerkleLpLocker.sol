// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IPositionManager {
    struct CollectParams {
        uint256 tokenId;
        address recipient;
        uint128 amount0Max;
        uint128 amount1Max;
    }
    function collect(CollectParams calldata params) external returns (uint256 amount0, uint256 amount1);
}

contract MerkleLpLocker is IERC721Receiver, ReentrancyGuard {
    struct Lock {
        address owner;
        address positionManager;
        uint256 unlockTime;
    }

    mapping(uint256 => Lock) public locks;

    event Locked(uint256 indexed tokenId, address indexed owner, address positionManager, uint256 unlockTime);
    event Extended(uint256 indexed tokenId, uint256 unlockTime);
    event Unlocked(uint256 indexed tokenId, address indexed owner);
    event FeesCollected(uint256 indexed tokenId, address indexed recipient, uint256 amount0, uint256 amount1);

    function lock(address positionManager, uint256 tokenId, uint256 unlockTime) external nonReentrant {
        require(unlockTime > block.timestamp, "Unlock time in past");
        require(locks[tokenId].owner == address(0), "Already locked");
        locks[tokenId] = Lock(msg.sender, positionManager, unlockTime);
        IERC721(positionManager).safeTransferFrom(msg.sender, address(this), tokenId);
        emit Locked(tokenId, msg.sender, positionManager, unlockTime);
    }

    function extend(uint256 tokenId, uint256 unlockTime) external {
        Lock storage l = locks[tokenId];
        require(l.owner == msg.sender, "Not lock owner");
        require(unlockTime > l.unlockTime, "Must extend");
        l.unlockTime = unlockTime;
        emit Extended(tokenId, unlockTime);
    }

    function collectFees(uint256 tokenId) external nonReentrant returns (uint256 amount0, uint256 amount1) {
        Lock storage l = locks[tokenId];
        require(l.owner == msg.sender, "Not lock owner");
        (amount0, amount1) = IPositionManager(l.positionManager).collect(
            IPositionManager.CollectParams(tokenId, msg.sender, type(uint128).max, type(uint128).max)
        );
        emit FeesCollected(tokenId, msg.sender, amount0, amount1);
    }

    function unlock(uint256 tokenId) external nonReentrant {
        Lock storage l = locks[tokenId];
        require(l.owner == msg.sender, "Not lock owner");
        require(block.timestamp >= l.unlockTime, "Still locked");
        address pm = l.positionManager;
        delete locks[tokenId];
        IERC721(pm).safeTransferFrom(address(this), msg.sender, tokenId);
        emit Unlocked(tokenId, msg.sender);
    }

    function onERC721Received(address, address, uint256, bytes calldata) external pure returns (bytes4) {
        return IERC721Receiver.onERC721Received.selector;
    }
}

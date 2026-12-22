// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract MerkleToken is ERC20, Ownable {
    uint8 private _decimals;
    bool public immutable mintable;
    string public logoURI;
    string public description;
    string public website;
    string public twitter;
    string public telegram;

    event LogoUpdated(string oldLogo, string newLogo);
    event MetadataUpdated(string description, string website, string twitter, string telegram);

    constructor(string memory name, string memory symbol, uint256 initialSupply, uint8 decimals_, address owner, bool mintable_, string memory logoURI_) ERC20(name, symbol) Ownable(owner) {
        _decimals = decimals_;
        mintable = mintable_;
        logoURI = logoURI_;
        if (initialSupply > 0) {
            _mint(owner, initialSupply * 10 ** decimals_);
        }
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    function setLogo(string calldata newLogoURI) external onlyOwner {
        string memory oldLogo = logoURI;
        logoURI = newLogoURI;
        emit LogoUpdated(oldLogo, newLogoURI);
    }

    function setMetadata(string calldata description_, string calldata website_, string calldata twitter_, string calldata telegram_) external onlyOwner {
        description = description_;
        website = website_;
        twitter = twitter_;
        telegram = telegram_;
        emit MetadataUpdated(description_, website_, twitter_, telegram_);
    }

    function getMetadata() external view returns (string memory, string memory, string memory, string memory, string memory) {
        return (logoURI, description, website, twitter, telegram);
    }

    function mint(address to, uint256 amount) external onlyOwner {
        require(mintable, "Mint disabled: fixed supply");
        _mint(to, amount);
    }

    function burn(uint256 amount) external {
        _burn(msg.sender, amount);
    }

    function burnFrom(address account, uint256 amount) external {
        _spendAllowance(account, msg.sender, amount);
        _burn(account, amount);
    }
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title Simple encrypted counter
/// @notice Tiny demo for playing with FHE counters
contract FHECounter is ZamaEthereumConfig {
    euint32 private _count;

    /// @notice Read the encrypted counter
    function getCount() external view returns (euint32) {
        return _count;
    }

    /// @notice Increase the counter by an encrypted value
    /// @param inputEuint32 Encrypted input value
    /// @param inputProof Proof tied to the input
    function increment(externalEuint32 inputEuint32, bytes calldata inputProof) external {
        euint32 encryptedEuint32 = FHE.fromExternal(inputEuint32, inputProof);

        _count = FHE.add(_count, encryptedEuint32);

        FHE.allowThis(_count);
        FHE.allow(_count, msg.sender);
    }

    /// @notice Decrease the counter by an encrypted value
    /// @param inputEuint32 Encrypted input value
    /// @param inputProof Proof tied to the input
    function decrement(externalEuint32 inputEuint32, bytes calldata inputProof) external {
        euint32 encryptedEuint32 = FHE.fromExternal(inputEuint32, inputProof);

        _count = FHE.sub(_count, encryptedEuint32);

        FHE.allowThis(_count);
        FHE.allow(_count, msg.sender);
    }
}

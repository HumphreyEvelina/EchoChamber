// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, ebool, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title EchoChamber maze
/// @notice Audio-driven maze game with encrypted state
contract EchoChamber is ZamaEthereumConfig {
    // Map size
    uint32 public constant MAP_WIDTH = 20;
    uint32 public constant MAP_HEIGHT = 20;
    
    // Game constants
    uint32 public constant INITIAL_HP = 100;
    uint32 public constant INITIAL_STEPS = 200;
    uint32 public constant WALL_DAMAGE = 10;
    
    // Direction constants: 0=North, 1=East, 2=South, 3=West
    uint32 public constant DIR_NORTH = 0;
    uint32 public constant DIR_EAST = 1;
    uint32 public constant DIR_SOUTH = 2;
    uint32 public constant DIR_WEST = 3;
    
    // Status constants
    uint32 public constant STATUS_WALL = 0;
    uint32 public constant STATUS_MOVE = 1;
    uint32 public constant STATUS_TREASURE = 2;
    uint32 public constant STATUS_KEY = 3;
    uint32 public constant STATUS_EXIT = 4;
    
    // Player state
    mapping(address => euint32) private _playerX;
    mapping(address => euint32) private _playerY;
    mapping(address => euint32) private _playerHP;
    mapping(address => euint32) private _playerSteps;
    mapping(address => euint32) private _playerKeys;
    
    // Exit position (encrypted) - fixed at (19, 19)
    euint32 private _exitX;
    euint32 private _exitY;
    
    // Game initialized flag
    bool private _initialized;
    
    /// @notice Returns whether the game has been initialized
    function isInitialized() external view returns (bool) {
        return _initialized;
    }
    
    // Zero value for comparisons (encrypted once)
    euint32 private _zero;
    euint32 private _one;
    euint32 private _two;
    euint32 private _three;
    euint32 private _wallDamage;
    
    /// @notice One-time setup for constants and exit position
    function initialize(
        externalEuint32 zero,
        externalEuint32 one,
        externalEuint32 two,
        externalEuint32 three,
        externalEuint32 wallDamage,
        externalEuint32 exitX,
        externalEuint32 exitY,
        bytes calldata proof
    ) external {
        require(!_initialized, "Already initialized");
        
        _zero = FHE.fromExternal(zero, proof);
        _one = FHE.fromExternal(one, proof);
        _two = FHE.fromExternal(two, proof);
        _three = FHE.fromExternal(three, proof);
        _wallDamage = FHE.fromExternal(wallDamage, proof);
        _exitX = FHE.fromExternal(exitX, proof);
        _exitY = FHE.fromExternal(exitY, proof);
        
        // Let the contract reuse these encrypted values
        FHE.allowThis(_zero);
        FHE.allowThis(_one);
        FHE.allowThis(_two);
        FHE.allowThis(_three);
        FHE.allowThis(_wallDamage);
        FHE.allowThis(_exitX);
        FHE.allowThis(_exitY);
        
        _initialized = true;
    }
    
    /// @notice Start a new game for the caller
    function startGame(
        externalEuint32 startX,
        externalEuint32 startY,
        externalEuint32 initialHP,
        externalEuint32 initialSteps,
        bytes calldata proof
    ) external {
        require(_initialized, "Game not initialized");
        
        _playerX[msg.sender] = FHE.fromExternal(startX, proof);
        _playerY[msg.sender] = FHE.fromExternal(startY, proof);
        _playerHP[msg.sender] = FHE.fromExternal(initialHP, proof);
        _playerSteps[msg.sender] = FHE.fromExternal(initialSteps, proof);
        _playerKeys[msg.sender] = _zero;
        
        FHE.allowThis(_playerX[msg.sender]);
        FHE.allow(_playerX[msg.sender], msg.sender);
        FHE.allowThis(_playerY[msg.sender]);
        FHE.allow(_playerY[msg.sender], msg.sender);
        FHE.allowThis(_playerHP[msg.sender]);
        FHE.allow(_playerHP[msg.sender], msg.sender);
        FHE.allowThis(_playerSteps[msg.sender]);
        FHE.allow(_playerSteps[msg.sender], msg.sender);
    }
    
    /// @notice Move the player
    /// @param direction Encrypted direction (0=North, 1=East, 2=South, 3=West)
    /// @param proof Proof bound to the encrypted direction
    function move(
        externalEuint32 direction,
        bytes calldata proof
    ) external returns (
        euint32 status,
        euint32 x,
        euint32 y,
        euint32 hp,
        euint32 steps,
        euint32 keys
    ) {
        require(_initialized, "Game not initialized");
        
        // Player must have both steps and HP
        ebool hasSteps = FHE.gt(_playerSteps[msg.sender], _zero);
        ebool hasHP = FHE.gt(_playerHP[msg.sender], _zero);
        ebool canMove = FHE.and(hasSteps, hasHP);
        
        euint32 dir = FHE.fromExternal(direction, proof);
        
        // Target position based on direction
        euint32 targetX = _playerX[msg.sender];
        euint32 targetY = _playerY[msg.sender];
        
        // North: y - 1, East: x + 1, South: y + 1, West: x - 1
        targetY = FHE.select(FHE.eq(dir, _zero), FHE.sub(targetY, _one), targetY);
        targetX = FHE.select(FHE.eq(dir, _one), FHE.add(targetX, _one), targetX);
        targetY = FHE.select(FHE.eq(dir, _two), FHE.add(targetY, _one), targetY);
        targetX = FHE.select(FHE.eq(dir, _three), FHE.sub(targetX, _one), targetX);
        
        // Is the target tile a wall?
        ebool hasWall = _checkWall(targetX, targetY);
        
        // Move only if allowed and not hitting a wall
        ebool shouldMove = FHE.and(canMove, FHE.not(hasWall));
        
        // Commit new position
        _playerX[msg.sender] = FHE.select(shouldMove, targetX, _playerX[msg.sender]);
        _playerY[msg.sender] = FHE.select(shouldMove, targetY, _playerY[msg.sender]);
        
        // Wall hit: lose HP
        ebool shouldTakeDamage = FHE.and(hasWall, canMove);
        _playerHP[msg.sender] = FHE.select(
            FHE.and(shouldTakeDamage, FHE.gt(_wallDamage, _playerHP[msg.sender])),
            _zero,
            FHE.select(shouldTakeDamage, FHE.sub(_playerHP[msg.sender], _wallDamage), _playerHP[msg.sender])
        );
        
        // Moving consumes one step
        _playerSteps[msg.sender] = FHE.select(
            FHE.and(shouldMove, FHE.gt(_one, _playerSteps[msg.sender])),
            _zero,
            FHE.select(shouldMove, FHE.sub(_playerSteps[msg.sender], _one), _playerSteps[msg.sender])
        );
        
        // Standing on the exit tile?
        ebool atExit = FHE.and(
            FHE.eq(_playerX[msg.sender], _exitX),
            FHE.eq(_playerY[msg.sender], _exitY)
        );
        
        // Status: Exit(4) beats Wall(0) beats Move(1)
        euint32 statusExitVal = FHE.add(FHE.add(FHE.add(_one, _one), _one), _one); // 4
        euint32 statusMoveVal = _one; // 1
        euint32 statusWallVal = _zero; // 0
        
        status = FHE.select(atExit, statusExitVal,
            FHE.select(hasWall, statusWallVal, statusMoveVal));
        
        // Current player state
        x = _playerX[msg.sender];
        y = _playerY[msg.sender];
        hp = _playerHP[msg.sender];
        steps = _playerSteps[msg.sender];
        keys = _playerKeys[msg.sender];
        
        // Authorize decryption of returned values
        FHE.allowThis(status);
        FHE.allow(status, msg.sender);
        FHE.allowThis(x);
        FHE.allow(x, msg.sender);
        FHE.allowThis(y);
        FHE.allow(y, msg.sender);
        FHE.allowThis(hp);
        FHE.allow(hp, msg.sender);
        FHE.allowThis(steps);
        FHE.allow(steps, msg.sender);
        FHE.allowThis(keys);
        FHE.allow(keys, msg.sender);
    }
    
    /// @notice Get encrypted player state
    function getPlayerState(address player) external returns (
        euint32 x,
        euint32 y,
        euint32 hp,
        euint32 steps,
        euint32 keys
    ) {
        x = _playerX[player];
        y = _playerY[player];
        hp = _playerHP[player];
        steps = _playerSteps[player];
        keys = _playerKeys[player];
        
        FHE.allowThis(x);
        FHE.allow(x, player);
        FHE.allowThis(y);
        FHE.allow(y, player);
        FHE.allowThis(hp);
        FHE.allow(hp, player);
        FHE.allowThis(steps);
        FHE.allow(steps, player);
        FHE.allowThis(keys);
        FHE.allow(keys, player);
    }
    
    /// @dev Simple maze: borders plus a couple of inner walls
    function _checkWall(euint32 x, euint32 y) private returns (ebool) {
        // Map boundaries (outer ring of walls)
        // 19 = MAP_WIDTH - 1
        euint32 four = FHE.add(FHE.add(_one, _one), FHE.add(_one, _one));
        euint32 maxXVal = FHE.add(FHE.mul(four, four), FHE.add(_two, _one));
        
        // Edge tiles
        ebool atEdge = FHE.or(
            FHE.or(FHE.eq(x, _zero), FHE.eq(y, _zero)),
            FHE.or(FHE.eq(x, maxXVal), FHE.eq(y, maxXVal))
        );
        
        // First inner wall: x = 5, y <= 10
        euint32 wallX1 = FHE.add(FHE.add(FHE.add(_one, _one), _one), _two);
        euint32 wallYMax = FHE.add(FHE.add(FHE.add(FHE.add(_one, _one), _one), _one), _one);
        wallYMax = FHE.add(wallYMax, wallYMax);
        ebool wall1 = FHE.and(FHE.eq(x, wallX1), FHE.le(y, wallYMax));
        
        // Second inner wall: y = 8, x in [5, 15]
        euint32 wallY1 = FHE.add(wallYMax, FHE.add(_one, _one));
        euint32 wallXMax = FHE.add(wallYMax, FHE.add(FHE.add(FHE.add(_one, _one), _one), _two));
        ebool wall2 = FHE.and(
            FHE.eq(y, wallY1),
            FHE.and(FHE.ge(x, wallX1), FHE.le(x, wallXMax))
        );

        // Around the exit we relax the border walls so the tile itself
        // and its top/left neighbours stay reachable.
        euint32 exitLeftX = FHE.sub(_exitX, _one);
        euint32 exitTopY = FHE.sub(_exitY, _one);

        ebool isExit = FHE.and(FHE.eq(x, _exitX), FHE.eq(y, _exitY));
        ebool isLeftOfExit = FHE.and(FHE.eq(x, exitLeftX), FHE.eq(y, _exitY));
        ebool isAboveExit = FHE.and(FHE.eq(x, _exitX), FHE.eq(y, exitTopY));
        ebool isExitOrNeighbor = FHE.or(isExit, FHE.or(isLeftOfExit, isAboveExit));

        // Treat edges as walls except at the exit and its immediate neighbours
        ebool edgeIsWall = FHE.and(atEdge, FHE.not(isExitOrNeighbor));
        
        return FHE.or(edgeIsWall, FHE.or(wall1, wall2));
    }
}


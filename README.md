# EchoChamber

A blind maze exploration game built on blockchain using Fully Homomorphic Encryption (FHE) via FHEVM. Players navigate through encrypted mazes without revealing their position, combining privacy-preserving cryptography with interactive gameplay.

## Project Structure

```
EchoChamber/
├── echochamber-frontend/     # Next.js frontend application
│   ├── app/                  # Next.js app directory
│   ├── components/           # React components
│   ├── hooks/                # Custom React hooks
│   ├── fhevm/                # FHEVM integration utilities
│   └── scripts/              # Build and deployment scripts
│
└── fhevm-hardhat-template/   # Hardhat project for smart contracts
    ├── contracts/            # Solidity smart contracts
    ├── deploy/              # Deployment scripts
    ├── tasks/               # Hardhat custom tasks
    └── test/                # Contract tests
```

## Features

- **Privacy-Preserving Gameplay**: Player positions encrypted using FHEVM
- **Blind Navigation**: Navigate mazes without revealing your location
- **Spatial Audio Feedback**: Audio cues guide players through encrypted mazes
- **Wallet Integration**: EIP-6963 compatible wallet connection
- **Dual Mode Support**: Mock mode for local development, Relayer mode for testnet

## Prerequisites

- Node.js 20 or higher
- npm or yarn
- Hardhat node (for local development)
- MetaMask or compatible Web3 wallet

## Quick Start

### 1. Install Dependencies

```bash
# Install frontend dependencies
cd echochamber-frontend
npm install

# Install contract dependencies
cd ../fhevm-hardhat-template
npm install
```

### 2. Set Up Environment Variables

```bash
cd fhevm-hardhat-template
npx hardhat vars set MNEMONIC
npx hardhat vars set INFURA_API_KEY
```

### 3. Deploy Contracts

**Local Development:**
```bash
# Start Hardhat node
npx hardhat node --verbose

# Deploy to localhost
npx hardhat deploy --network localhost
```

**Sepolia Testnet:**
```bash
npx hardhat deploy --network sepolia
```

### 4. Generate ABI Files

```bash
cd ../echochamber-frontend
npm run genabi
```

### 5. Run Frontend

**Mock Mode (Local Hardhat):**
```bash
npm run dev:mock
```

**Relayer Mode (Sepolia Testnet):**
```bash
npm run dev
```

## Development

### Contract Development

```bash
cd fhevm-hardhat-template

# Compile contracts
npm run compile

# Run tests
npm run test

# Run tests on Sepolia
npm run test -- --network sepolia
```

### Frontend Development

```bash
cd echochamber-frontend

# Check static export compatibility
npm run check:static

# Build for production
npm run build
```

## Architecture

### Smart Contracts

- **EchoChamber.sol**: Main game contract managing encrypted maze state and player movements

### Frontend

- **Game Components**: Interactive maze visualization and game console
- **FHEVM Integration**: Encrypted data handling and relayer communication
- **Wallet Management**: Persistent wallet connection with EIP-6963 support
- **Audio System**: Spatial audio feedback for navigation

## Testing

```bash
# Test contracts
cd fhevm-hardhat-template
npm run test

# Test on Sepolia
npm run test -- --network sepolia
```

## Build

```bash
cd echochamber-frontend
npm run build
```

Static export will be generated in the `out/` directory.

## License

This project is licensed under the BSD-3-Clause-Clear License.

## Acknowledgments

Built using [FHEVM](https://docs.zama.ai/fhevm) by Zama for fully homomorphic encryption on Ethereum.


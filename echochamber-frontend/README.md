# EchoChamber Frontend

A blind maze exploration game on blockchain using FHEVM.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Deploy the contract:
```bash
cd ../fhevm-hardhat-template
npx hardhat deploy --network localhost
```

3. Generate ABI:
```bash
npm run genabi
```

## Development

### Mock Mode (Local Hardhat Node)

1. Start Hardhat node:
```bash
cd ../fhevm-hardhat-template
npx hardhat node --verbose
```

2. Deploy contract:
```bash
npx hardhat deploy --network localhost
```

3. Start frontend:
```bash
cd ../echochamber-frontend
npm run dev:mock
```

### Relayer Mode (Sepolia Testnet)

1. Deploy contract to Sepolia:
```bash
cd ../fhevm-hardhat-template
npx hardhat deploy --network sepolia
```

2. Generate ABI:
```bash
cd ../echochamber-frontend
npm run genabi
```

3. Start frontend:
```bash
npm run dev
```

## Build

```bash
npm run build
```

The static export will be in the `out/` directory.

## Audio Files

Place audio files in `public/audio/`:
- `wall.mp3` - Wall hit sound
- `step.mp3` - Footstep sound
- `treasure.mp3` - Treasure found sound
- `key.mp3` - Key found sound
- `exit.mp3` - Exit reached sound


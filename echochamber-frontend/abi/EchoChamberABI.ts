
/*
  This file is auto-generated.
  Command: 'npm run genabi'
*/
export const EchoChamberABI = {
  "abi": [
    {
      "inputs": [],
      "name": "ZamaProtocolUnsupported",
      "type": "error"
    },
    {
      "inputs": [],
      "name": "DIR_EAST",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "DIR_NORTH",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "DIR_SOUTH",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "DIR_WEST",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "INITIAL_HP",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "INITIAL_STEPS",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "MAP_HEIGHT",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "MAP_WIDTH",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "STATUS_EXIT",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "STATUS_KEY",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "STATUS_MOVE",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "STATUS_TREASURE",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "STATUS_WALL",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "WALL_DAMAGE",
      "outputs": [
        {
          "internalType": "uint32",
          "name": "",
          "type": "uint32"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "confidentialProtocolId",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "player",
          "type": "address"
        }
      ],
      "name": "getPlayerState",
      "outputs": [
        {
          "internalType": "euint32",
          "name": "x",
          "type": "bytes32"
        },
        {
          "internalType": "euint32",
          "name": "y",
          "type": "bytes32"
        },
        {
          "internalType": "euint32",
          "name": "hp",
          "type": "bytes32"
        },
        {
          "internalType": "euint32",
          "name": "steps",
          "type": "bytes32"
        },
        {
          "internalType": "euint32",
          "name": "keys",
          "type": "bytes32"
        }
      ],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "externalEuint32",
          "name": "zero",
          "type": "bytes32"
        },
        {
          "internalType": "externalEuint32",
          "name": "one",
          "type": "bytes32"
        },
        {
          "internalType": "externalEuint32",
          "name": "two",
          "type": "bytes32"
        },
        {
          "internalType": "externalEuint32",
          "name": "three",
          "type": "bytes32"
        },
        {
          "internalType": "externalEuint32",
          "name": "wallDamage",
          "type": "bytes32"
        },
        {
          "internalType": "externalEuint32",
          "name": "exitX",
          "type": "bytes32"
        },
        {
          "internalType": "externalEuint32",
          "name": "exitY",
          "type": "bytes32"
        },
        {
          "internalType": "bytes",
          "name": "proof",
          "type": "bytes"
        }
      ],
      "name": "initialize",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "isInitialized",
      "outputs": [
        {
          "internalType": "bool",
          "name": "",
          "type": "bool"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "externalEuint32",
          "name": "direction",
          "type": "bytes32"
        },
        {
          "internalType": "bytes",
          "name": "proof",
          "type": "bytes"
        }
      ],
      "name": "move",
      "outputs": [
        {
          "internalType": "euint32",
          "name": "status",
          "type": "bytes32"
        },
        {
          "internalType": "euint32",
          "name": "x",
          "type": "bytes32"
        },
        {
          "internalType": "euint32",
          "name": "y",
          "type": "bytes32"
        },
        {
          "internalType": "euint32",
          "name": "hp",
          "type": "bytes32"
        },
        {
          "internalType": "euint32",
          "name": "steps",
          "type": "bytes32"
        },
        {
          "internalType": "euint32",
          "name": "keys",
          "type": "bytes32"
        }
      ],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "externalEuint32",
          "name": "startX",
          "type": "bytes32"
        },
        {
          "internalType": "externalEuint32",
          "name": "startY",
          "type": "bytes32"
        },
        {
          "internalType": "externalEuint32",
          "name": "initialHP",
          "type": "bytes32"
        },
        {
          "internalType": "externalEuint32",
          "name": "initialSteps",
          "type": "bytes32"
        },
        {
          "internalType": "bytes",
          "name": "proof",
          "type": "bytes"
        }
      ],
      "name": "startGame",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    }
  ]
} as const;


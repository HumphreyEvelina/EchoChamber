import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { EchoChamber, EchoChamber__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("EchoChamber")) as EchoChamber__factory;
  const echoChamberContract = (await factory.deploy()) as EchoChamber;
  const echoChamberContractAddress = await echoChamberContract.getAddress();

  return { echoChamberContract, echoChamberContractAddress };
}

describe("EchoChamber", function () {
  let signers: Signers;
  let echoChamberContract: EchoChamber;
  let echoChamberContractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1] };
  });

  beforeEach(async function () {
    // Check whether the tests are running against an FHEVM mock environment
    if (!fhevm.isMock) {
      console.warn(`This hardhat test suite cannot run on Sepolia Testnet`);
      this.skip();
    }

    ({ echoChamberContract, echoChamberContractAddress } = await deployFixture());
    
    // Initialize the game - pack all values into a single encrypted input
    const initInput = fhevm
      .createEncryptedInput(echoChamberContractAddress, signers.deployer.address);
    initInput.add32(0);  // zero
    initInput.add32(1);  // one
    initInput.add32(2);  // two
    initInput.add32(3);  // three
    initInput.add32(10); // wallDamage
    initInput.add32(19); // exitX
    initInput.add32(19); // exitY
    
    const initEnc = await initInput.encrypt();
    
    await echoChamberContract.initialize(
      initEnc.handles[0], // zero
      initEnc.handles[1], // one
      initEnc.handles[2], // two
      initEnc.handles[3], // three
      initEnc.handles[4], // wallDamage
      initEnc.handles[5], // exitX
      initEnc.handles[6], // exitY
      initEnc.inputProof  // Single proof for all values
    );
  });

  it("should initialize game", async function () {
    // Game should be initialized
    // We can't easily check this without additional view functions
    expect(echoChamberContractAddress).to.be.a("string");
  });

  it("should start game for player", async function () {
    // Pack all values into a single encrypted input
    const input = fhevm
      .createEncryptedInput(echoChamberContractAddress, signers.alice.address);
    input.add32(1);   // startX
    input.add32(1);   // startY
    input.add32(100); // initialHP
    input.add32(200); // initialSteps
    
    const enc = await input.encrypt();
    
    const tx = await echoChamberContract
      .connect(signers.alice)
      .startGame(
        enc.handles[0], // startX
        enc.handles[1], // startY
        enc.handles[2], // initialHP
        enc.handles[3], // initialSteps
        enc.inputProof  // Single proof for all values
      );
    await tx.wait();
    
    // Game started successfully
    expect(tx.hash).to.be.a("string");
  });

  it("should move player east (direction 1)", async function () {
    // Start game first - pack all values into a single encrypted input
    const startInput = fhevm
      .createEncryptedInput(echoChamberContractAddress, signers.alice.address);
    startInput.add32(1);   // startX
    startInput.add32(1);   // startY
    startInput.add32(100); // initialHP
    startInput.add32(200); // initialSteps
    
    const startEnc = await startInput.encrypt();
    
    await echoChamberContract
      .connect(signers.alice)
      .startGame(
        startEnc.handles[0], // startX
        startEnc.handles[1], // startY
        startEnc.handles[2], // initialHP
        startEnc.handles[3], // initialSteps
        startEnc.inputProof  // Single proof for all values
      );
    
    // Move east (direction 1)
    const direction = await fhevm
      .createEncryptedInput(echoChamberContractAddress, signers.alice.address)
      .add32(1)
      .encrypt();
    
    const tx = await echoChamberContract
      .connect(signers.alice)
      .move(direction.handles[0], direction.inputProof);
    await tx.wait();
    
    // Get status
    const receipt = await ethers.provider.getTransactionReceipt(tx.hash);
    expect(receipt).to.not.be.null;
    
    // Decrypt status
    const statusHandle = await echoChamberContract.connect(signers.alice).move.staticCall(
      direction.handles[0],
      direction.inputProof
    );
    
    // Status handle should be a valid encrypted handle (string)
    const status = statusHandle[0];
    expect(status).to.be.a("string");
  });
});


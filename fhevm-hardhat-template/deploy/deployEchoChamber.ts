import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedEchoChamber = await deploy("EchoChamber", {
    from: deployer,
    log: true,
  });

  console.log(`EchoChamber contract deployed at: ${deployedEchoChamber.address}`);

  // Auto-initialize if running in mock mode (localhost) and fhevm is available
  // Note: fhevm is not available when running in 'hardhat node' server mode
  try {
    const { fhevm } = hre;
    
    // Check if fhevm is available and in mock mode
    if (fhevm && fhevm.isMock) {
      console.log("Initializing EchoChamber contract...");
      await fhevm.initializeCLIApi();

      const signers = await hre.ethers.getSigners();
      const echoChamberContract = await hre.ethers.getContractAt(
        "EchoChamber",
        deployedEchoChamber.address
      );

      // Encrypt all required values
      const zero = await fhevm
        .createEncryptedInput(deployedEchoChamber.address, signers[0].address)
        .add32(0)
        .encrypt();

      const one = await fhevm
        .createEncryptedInput(deployedEchoChamber.address, signers[0].address)
        .add32(1)
        .encrypt();

      const two = await fhevm
        .createEncryptedInput(deployedEchoChamber.address, signers[0].address)
        .add32(2)
        .encrypt();

      const three = await fhevm
        .createEncryptedInput(deployedEchoChamber.address, signers[0].address)
        .add32(3)
        .encrypt();

      const wallDamage = await fhevm
        .createEncryptedInput(deployedEchoChamber.address, signers[0].address)
        .add32(10)
        .encrypt();

      const exitX = await fhevm
        .createEncryptedInput(deployedEchoChamber.address, signers[0].address)
        .add32(19)
        .encrypt();

      const exitY = await fhevm
        .createEncryptedInput(deployedEchoChamber.address, signers[0].address)
        .add32(19)
        .encrypt();

      // Initialize contract
      const tx = await echoChamberContract
        .connect(signers[0])
        .initialize(
          zero.handles[0],
          one.handles[0],
          two.handles[0],
          three.handles[0],
          wallDamage.handles[0],
          exitX.handles[0],
          exitY.handles[0],
          zero.inputProof
        );

      console.log(`Wait for initialization tx: ${tx.hash}...`);
      const receipt = await tx.wait();
      console.log(`Initialization completed! status=${receipt?.status}`);
    } else {
      console.log("⚠️  Contract deployed but not initialized.");
      console.log("   Run: npx hardhat task:initialize-echo-chamber");
    }
  } catch (error) {
    // fhevm is not available (e.g., when running in 'hardhat node' server mode)
    console.log("⚠️  Contract deployed but not initialized.");
    console.log("   fhevm environment not available in this mode.");
    console.log("   Run: npx hardhat task:initialize-echo-chamber");
  }
};
export default func;
func.id = "deploy_echoChamber"; // id required to prevent reexecution
func.tags = ["EchoChamber"];


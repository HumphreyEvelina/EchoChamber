import { HardhatRuntimeEnvironment, TaskArguments } from "hardhat/types";
import { task } from "hardhat/config";
import { FhevmType } from "@fhevm/hardhat-plugin";

/**
 * Example:
 *   - npx hardhat --network localhost task:initialize-echo-chamber
 *   - npx hardhat --network sepolia task:initialize-echo-chamber --address <contract-address>
 */
task(
  "task:initialize-echo-chamber",
  "Initialize the EchoChamber contract"
)
  .addOptionalParam(
    "address",
    "Optionally specify the EchoChamber contract address"
  )
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;

    await fhevm.initializeCLIApi();

    const EchoChamberDeployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("EchoChamber");
    console.log(`EchoChamber: ${EchoChamberDeployment.address}`);

    const signers = await ethers.getSigners();
    const echoChamberContract = await ethers.getContractAt(
      "EchoChamber",
      EchoChamberDeployment.address
    );

    // Check if contract is already initialized
    try {
      const isInit = await echoChamberContract.isInitialized();
      if (isInit) {
        console.log("✅ Contract is already initialized.");
        console.log("   You can proceed to start the game.");
        return;
      }
      console.log("Contract is not initialized. Proceeding with initialization...");
    } catch (e) {
      // If isInitialized() doesn't exist (old contract), continue with initialization attempt
      console.log("⚠️  Could not check initialization status (contract might be old version).");
      console.log("   Attempting initialization...");
    }

    // Encrypt all required values using a single encrypted input
    // This packs all values into a single proof, which is required for FHEVM
    const input = fhevm.createEncryptedInput(
      EchoChamberDeployment.address,
      signers[0].address
    );
    input.add32(0);   // zero
    input.add32(1);   // one
    input.add32(2);   // two
    input.add32(3);   // three
    input.add32(10);  // wallDamage
    input.add32(19);  // exitX
    input.add32(19);  // exitY
    
    const enc = await input.encrypt();
    
    // Extract handles from the packed encryption
    const zero = enc.handles[0];
    const one = enc.handles[1];
    const two = enc.handles[2];
    const three = enc.handles[3];
    const wallDamage = enc.handles[4];
    const exitX = enc.handles[5];
    const exitY = enc.handles[6];
    const inputProof = enc.inputProof;

    // Use the single proof for all values (they're all packed in the same encryption)
    try {
      console.log("Attempting to initialize contract...");
      const tx = await echoChamberContract
        .connect(signers[0])
        .initialize(
          zero,
          one,
          two,
          three,
          wallDamage,
          exitX,
          exitY,
          inputProof
        );

      console.log(`Wait for tx:${tx.hash}...`);
      const receipt = await tx.wait();
      console.log(`tx:${tx.hash} status=${receipt?.status}`);

      // Verify initialization
      const isInit = await echoChamberContract.isInitialized();
      if (isInit) {
        console.log(`✅ EchoChamber initialized successfully!`);
      } else {
        console.error("❌ Initialization transaction succeeded but contract reports not initialized.");
        console.error("   This might indicate a contract issue.");
      }
    } catch (e: any) {
      const errorMessage = e?.message || String(e);
      const errorData = e?.data || e?.error?.data || e?.error?.error?.data;
      const errorDataStr = typeof errorData === "string" ? errorData : JSON.stringify(errorData);
      
      // Check if contract is already initialized by checking isInitialized()
      try {
        const isInit = await echoChamberContract.isInitialized();
        if (isInit) {
          console.log("✅ Contract is already initialized (detected via isInitialized()).");
          console.log("   The error was likely due to attempting to initialize twice.");
          console.log("   You can proceed to start the game.");
          return;
        }
      } catch {
        // Ignore check errors
      }
      
      // Check for "Already initialized" error
      if (
        errorMessage.includes("Already initialized") ||
        errorDataStr.includes("Already initialized") ||
        errorDataStr.includes("0x0258df88")
      ) {
        console.log("⚠️  Contract appears to be already initialized (error code: 0x0258df88).");
        console.log("   This is normal if you've initialized it before.");
        console.log("   You can proceed to start the game.");
        return;
      }
      
      // For other errors, throw to show the full error
      console.error("❌ Unexpected error during initialization:");
      console.error(errorMessage);
      if (errorDataStr) {
        console.error("Error data:", errorDataStr);
      }
      throw e;
    }
  });


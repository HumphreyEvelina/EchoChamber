const { ethers } = require("hardhat");

async function main() {
  const contract = await ethers.getContractAt("EchoChamber", "0x62680048d900C66CB5e6cb3Ae988e1aF08a3BCdF");
  try {
    const initialized = await contract.isInitialized();
    console.log("Contract initialized:", initialized);
  } catch (e) {
    console.error("Error checking initialization:", e.message);
  }
}

main().catch(console.error);

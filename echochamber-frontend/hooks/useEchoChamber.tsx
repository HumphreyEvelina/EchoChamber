"use client";

import { ethers } from "ethers";
import {
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { EchoChamberAddresses } from "@/abi/EchoChamberAddresses";
import { EchoChamberABI } from "@/abi/EchoChamberABI";

export type GameStateType = {
  status: number | undefined;
  hp: number | undefined;
  steps: number | undefined;
  x: number | undefined;
  y: number | undefined;
  keys: number | undefined;
};

type EchoChamberInfoType = {
  abi: typeof EchoChamberABI.abi;
  address?: `0x${string}`;
  chainId?: number;
  chainName?: string;
};

function getEchoChamberByChainId(
  chainId: number | undefined
): EchoChamberInfoType {
  if (!chainId) {
    return { abi: EchoChamberABI.abi };
  }

  const entry =
    EchoChamberAddresses[chainId.toString() as keyof typeof EchoChamberAddresses];

  // If there is no entry for this chain, or the address is the zero address,
  // treat it as not deployed for this chain.
  if (!entry || entry.address === ethers.ZeroAddress) {
    return { abi: EchoChamberABI.abi, chainId };
  }

  return {
    address: entry.address as `0x${string}` | undefined,
    chainId: entry.chainId ?? chainId,
    chainName: entry.chainName,
    abi: EchoChamberABI.abi,
  };
}

export const useEchoChamber = (parameters: {
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  eip1193Provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: RefObject<(chainId: number | undefined) => boolean>;
  sameSigner: RefObject<
    (ethersSigner: ethers.JsonRpcSigner | undefined) => boolean
  >;
  onStatusChange?: (status: number) => void;
}) => {
  const {
    instance,
    fhevmDecryptionSignatureStorage,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
    onStatusChange,
  } = parameters;

  const [gameState, setGameState] = useState<GameStateType>({
    status: undefined,
    hp: undefined,
    steps: undefined,
    x: undefined,
    y: undefined,
    keys: undefined,
  });

  const [isMoving, setIsMoving] = useState<boolean>(false);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [contractInitialized, setContractInitialized] = useState<boolean | undefined>(undefined);
  const [gameEnded, setGameEnded] = useState<boolean>(false);
  const [gameEndReason, setGameEndReason] = useState<"win" | "lose_hp" | "lose_steps" | null>(null);

  const gameStateRef = useRef<GameStateType>(gameState);
  
  // Sync gameStateRef when gameState changes
  useEffect(() => {
    gameStateRef.current = gameState;
    console.log("gameState changed in hook:", gameState);
  }, [gameState]);
  const isMovingRef = useRef<boolean>(isMoving);
  const isDecryptingRef = useRef<boolean>(isDecrypting);
  const refreshPlayerStateRef = useRef<(() => Promise<void>) | undefined>(undefined);

  const echoChamber = useMemo(() => {
    const c = getEchoChamberByChainId(chainId);

    if (!c.address) {
      setMessage(`EchoChamber deployment not found for chainId=${chainId}.`);
    }

    return c;
  }, [chainId]);

  const isDeployed = useMemo(() => {
    if (!echoChamber) {
      return undefined;
    }
    return (
      Boolean(echoChamber.address) &&
      echoChamber.address !== ethers.ZeroAddress
    );
  }, [echoChamber]);

  // Check if contract is initialized
  useEffect(() => {
    if (!echoChamber.address || !ethersReadonlyProvider) {
      setContractInitialized(undefined);
      return;
    }

    const checkInitialized = async () => {
      try {
        const contract = new ethers.Contract(
          echoChamber.address!,
          echoChamber.abi,
          ethersReadonlyProvider
        );
        // Check if isInitialized function exists in ABI
        if (echoChamber.abi.some((item: any) => item.name === "isInitialized")) {
          const initialized = await contract.isInitialized();
          setContractInitialized(initialized);
        } else {
          // Old contract version without isInitialized, set to undefined
          setContractInitialized(undefined);
        }
      } catch (e) {
        // If check fails, assume not initialized
        console.warn("Failed to check contract initialization status:", e);
        setContractInitialized(undefined);
      }
    };

    checkInitialized();
    
    // Re-check periodically
    const interval = setInterval(checkInitialized, 10000);
    return () => clearInterval(interval);
  }, [echoChamber.address, echoChamber.abi, ethersReadonlyProvider]);

  const canMove = useMemo(() => {
    return (
      echoChamber.address &&
      instance &&
      ethersSigner &&
      !isMoving &&
      !isDecrypting &&
      gameStarted
    );
  }, [echoChamber.address, instance, ethersSigner, isMoving, isDecrypting, gameStarted]);

  const startGame = useCallback(
    async (startX: number, startY: number) => {
      if (!echoChamber.address || !instance || !ethersSigner) {
        return;
      }

      const thisChainId = chainId;
      const thisEchoChamberAddress = echoChamber.address;
      const thisEthersSigner = ethersSigner;
      const thisEchoChamberContract = new ethers.Contract(
        thisEchoChamberAddress,
        echoChamber.abi,
        thisEthersSigner
      );

      setMessage("Starting game...");

      const run = async () => {
        const isStale = () =>
          thisEchoChamberAddress !== echoChamber.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisEthersSigner);

        try {
          // Pack all values into a single encrypted input
          // FHEVM requires all values to be packed together with a single proof
          const input = instance.createEncryptedInput(
            thisEchoChamberAddress,
            thisEthersSigner.address
          );
          input.add32(startX);      // startX
          input.add32(startY);      // startY
          input.add32(100);         // Initial HP
          input.add32(200);         // Initial Steps
          
          const enc = await input.encrypt();

          if (isStale()) {
            setMessage(`Ignore startGame`);
            return;
          }

          setMessage(`Calling startGame...`);

          // Extract handles from the packed encryption
          const tx: ethers.TransactionResponse =
            await thisEchoChamberContract.startGame(
              enc.handles[0], // startX
              enc.handles[1], // startY
              enc.handles[2], // initialHP
              enc.handles[3], // initialSteps
              enc.inputProof  // Single proof for all values
            );

          setMessage(`Waiting for tx:${tx.hash}...`);

          const receipt = await tx.wait();

          setMessage(`Game started! status=${receipt?.status}`);

          if (isStale()) {
            setMessage(`Ignore startGame`);
            return;
          }

          setGameStarted(true);
          
          // Set initial game state after starting game
          // Note: We don't call refreshPlayerState here because it modifies state
          // The state will be updated after the first move
          setGameState((prev) => ({
            ...prev,
            x: startX,
            y: startY,
            hp: 100,
            steps: 200,
            keys: 0,
          }));
        } catch (e) {
          const errorMessage = e instanceof Error ? e.message : String(e);
          if (errorMessage.includes("Game not initialized")) {
            setContractInitialized(false);
            setMessage("Contract not initialized. Please run: npx hardhat task:initialize-echo-chamber --network localhost");
          } else {
            setMessage(`Start game failed: ${errorMessage}`);
          }
          // Re-check initialization status after error
          if (echoChamber.address && ethersReadonlyProvider) {
            try {
              const contract = new ethers.Contract(
                echoChamber.address,
                echoChamber.abi,
                ethersReadonlyProvider
              );
              const initialized = await contract.isInitialized();
              setContractInitialized(initialized);
            } catch {
              // Ignore check errors
            }
          }
        }
      };

      run();
    },
    [
      ethersSigner,
      echoChamber.address,
      echoChamber.abi,
      instance,
      chainId,
      sameChain,
      sameSigner,
    ]
  );

  const move = useCallback(
    (direction: number) => {
      if (isMovingRef.current || isDecryptingRef.current) {
        return;
      }

      if (!echoChamber.address || !instance || !ethersSigner || direction < 0 || direction > 3) {
        return;
      }

      const thisChainId = chainId;
      const thisEchoChamberAddress = echoChamber.address;
      const thisEthersSigner = ethersSigner;
      const thisEchoChamberContract = new ethers.Contract(
        thisEchoChamberAddress,
        echoChamber.abi,
        thisEthersSigner
      );

      isMovingRef.current = true;
      setIsMoving(true);
      setMessage(`Moving ${["North", "East", "South", "West"][direction]}...`);

      const run = async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));

        const isStale = () =>
          thisEchoChamberAddress !== echoChamber.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisEthersSigner);

        try {
          const input = instance.createEncryptedInput(
            thisEchoChamberAddress,
            thisEthersSigner.address
          );
          input.add32(direction);

          const enc = await input.encrypt();

          if (isStale()) {
            setMessage(`Ignore move`);
            return;
          }

          setMessage(`Calling move...`);

          const tx: ethers.TransactionResponse =
            await thisEchoChamberContract.move(
              enc.handles[0],
              enc.inputProof
            );

          setMessage(`Waiting for tx:${tx.hash}...`);

          const receipt = await tx.wait();

          setMessage(`Move completed status=${receipt?.status}`);

          if (isStale()) {
            setMessage(`Ignore move`);
            return;
          }

          // move() function has already authorized player state in the transaction.
          // However, we can't get the return values from the transaction directly in ethers v6.
          // The solution: Use getPlayerState to get the authorized handles.
          // But getPlayerState needs to be called as a transaction first to authorize the handles.
          
          // Wait a bit for the move() transaction authorization to be fully processed
          await new Promise((resolve) => setTimeout(resolve, 1000));
          
          // NOTE: We cannot get status handle from move.staticCall because:
          // 1. staticCall returns NEW handles that are NOT authorized
          // 2. The status handle authorized in move() transaction is different from staticCall result
          // 3. We cannot get return values from transactions in ethers v6
          // 
          // Solution: Skip status decryption for now, or use a different approach.
          // The status is mainly for audio feedback, which is not critical for game functionality.
          // We'll focus on updating player state (HP, Steps, Keys) which is more important.
          
          // TODO: Consider emitting an event in move() with the status handle, or
          // using a separate view function that returns the last status for the player.
          let statusHandle: string | undefined;
          console.log("Skipping status handle from move.staticCall (not authorized)");

          // Now get player state: call getPlayerState as transaction to authorize handles
          // The key insight: In FHEVM, each call generates new handles, even for the same state.
          // So we need to ensure the handles from staticCall match the ones authorized in the transaction.
          // Strategy: Call getPlayerState as transaction (authorizes handles), then immediately
          // call staticCall to get handles. These should match if called quickly enough.
          try {
            console.log("Step 1: Calling getPlayerState as transaction to authorize handles...");
            const authTx = await thisEchoChamberContract.getPlayerState(thisEthersSigner.address);
            const authReceipt = await authTx.wait();
            console.log("getPlayerState authorization confirmed, block:", authReceipt?.blockNumber);
            
            // CRITICAL: Wait for authorization to be fully processed in the ACL contract
            // FHE.allow writes to the ACL contract, which may take time to propagate
            console.log("Step 2: Waiting for ACL authorization to be processed...");
            await new Promise((resolve) => setTimeout(resolve, 1000));
            
            // Step 3: Get the handles using staticCall
            // These handles should match the ones authorized in Step 1 if called quickly
            console.log("Step 3: Getting handles using staticCall...");
            const playerStateResult = await thisEchoChamberContract.getPlayerState.staticCall(thisEthersSigner.address);
            console.log("getPlayerState staticCall result:", playerStateResult);
            
            // Parse player state handles
            let xHandle: string, yHandle: string, hpHandle: string, stepsHandle: string, keysHandle: string;
            if (Array.isArray(playerStateResult)) {
              [xHandle, yHandle, hpHandle, stepsHandle, keysHandle] = playerStateResult;
            } else if (playerStateResult && typeof playerStateResult === 'object') {
              if ('x' in playerStateResult) {
                xHandle = (playerStateResult as any).x;
                yHandle = (playerStateResult as any).y;
                hpHandle = (playerStateResult as any).hp;
                stepsHandle = (playerStateResult as any).steps;
                keysHandle = (playerStateResult as any).keys;
              } else if ('0' in playerStateResult) {
                xHandle = (playerStateResult as any)[0];
                yHandle = (playerStateResult as any)[1];
                hpHandle = (playerStateResult as any)[2];
                stepsHandle = (playerStateResult as any)[3];
                keysHandle = (playerStateResult as any)[4];
              } else {
                const resultArray = Object.values(playerStateResult);
                [xHandle, yHandle, hpHandle, stepsHandle, keysHandle] = resultArray.slice(0, 5) as string[];
              }
            } else {
              throw new Error("getPlayerState returned unexpected format");
            }
            
            console.log("Authorized handles from getPlayerState:", { xHandle, yHandle, hpHandle, stepsHandle, keysHandle });

            // Skip status decryption - the handle from move.staticCall is not authorized
            // Status is mainly for audio feedback, which we can skip for now
            // The game state (HP, Steps, Keys) is more important and will be updated below
            console.log("Skipping status decryption (handle not authorized from staticCall)");

            // Decrypt and update player state using the authorized handles
            if (xHandle && yHandle && hpHandle && stepsHandle && keysHandle &&
                xHandle !== ethers.ZeroHash && yHandle !== ethers.ZeroHash &&
                hpHandle !== ethers.ZeroHash && stepsHandle !== ethers.ZeroHash &&
                keysHandle !== ethers.ZeroHash) {
              
              const sig: FhevmDecryptionSignature | null =
                await FhevmDecryptionSignature.loadOrSign(
                  instance,
                  [thisEchoChamberAddress],
                  thisEthersSigner,
                  fhevmDecryptionSignatureStorage
                );

              if (sig) {
                console.log("Step 4: Attempting to decrypt authorized handles...");
                console.log("Handles to decrypt:", { xHandle, yHandle, hpHandle, stepsHandle, keysHandle });
                
                const res = await instance.userDecrypt(
                  [
                    { handle: xHandle, contractAddress: thisEchoChamberAddress },
                    { handle: yHandle, contractAddress: thisEchoChamberAddress },
                    { handle: hpHandle, contractAddress: thisEchoChamberAddress },
                    { handle: stepsHandle, contractAddress: thisEchoChamberAddress },
                    { handle: keysHandle, contractAddress: thisEchoChamberAddress },
                  ],
                  sig.privateKey,
                  sig.publicKey,
                  sig.signature,
                  sig.contractAddresses,
                  sig.userAddress,
                  sig.startTimestamp,
                  sig.durationDays
                );
                
                console.log("Step 5: Decryption successful! Results:", res);

                if (!isStale()) {
                  const getValue = (handle: string) =>
                    res[handle as `0x${string}`];
                  const newX = Number(getValue(xHandle));
                  const newY = Number(getValue(yHandle));
                  const newHP = Number(getValue(hpHandle));
                  const newSteps = Number(getValue(stepsHandle));
                  const newKeys = Number(getValue(keysHandle));
                  
                  // Infer status from game state changes
                  // This is necessary because we can't decrypt the status handle from move()
                  let inferredStatus: number | undefined;
                  const oldX = gameStateRef.current.x ?? 0;
                  const oldY = gameStateRef.current.y ?? 0;
                  const oldHP = gameStateRef.current.hp ?? 100;
                  
                  // Check if position changed
                  const positionChanged = newX !== oldX || newY !== oldY;
                  // Check if HP decreased (likely hit a wall)
                  const hpDecreased = newHP < oldHP;
                  // Check if at exit (position 19, 19)
                  const atExit = newX === 19 && newY === 19;
                  
                  if (atExit) {
                    inferredStatus = 4; // STATUS_EXIT
                  } else if (hpDecreased && !positionChanged) {
                    inferredStatus = 0; // STATUS_WALL (hit wall, didn't move)
                  } else if (positionChanged) {
                    inferredStatus = 1; // STATUS_MOVE (successfully moved)
                  } else {
                    // Default to move if we can't determine
                    inferredStatus = 1;
                  }
                  
                  console.log("Inferred status from game state:", inferredStatus, {
                    positionChanged,
                    hpDecreased,
                    atExit,
                    oldPos: { x: oldX, y: oldY },
                    newPos: { x: newX, y: newY },
                    oldHP,
                    newHP,
                  });
                  
                  const newState = {
                    x: newX,
                    y: newY,
                    hp: newHP,
                    steps: newSteps,
                    keys: newKeys,
                    status: inferredStatus,
                  };
                  console.log("Updated game state from authorized handles:", newState);
                  setGameState(newState);
                  gameStateRef.current = newState;
                  
                  // Check game end conditions
                  if (inferredStatus === 4) {
                    // Reached exit - WIN
                    setGameEnded(true);
                    setGameEndReason("win");
                    setMessage("🎉 You reached the exit! Victory!");
                  } else if (newHP === 0) {
                    // HP depleted - LOSE
                    setGameEnded(true);
                    setGameEndReason("lose_hp");
                    setMessage("💀 Game Over! Your HP reached zero.");
                  } else if (newSteps === 0) {
                    // Steps depleted - LOSE
                    setGameEnded(true);
                    setGameEndReason("lose_steps");
                    setMessage("⏱️ Game Over! You ran out of steps.");
                  }
                  
                  // Trigger status change callback for audio feedback
                  if (onStatusChange && inferredStatus !== undefined) {
                    onStatusChange(inferredStatus);
                  }
                }
              }
            }
          } catch (e) {
            console.error("Failed to get and decrypt player state:", e);
            setMessage(`Move completed but failed to update state: ${e instanceof Error ? e.message : String(e)}`);
          }
        } catch (e) {
          setMessage(`Move failed: ${e instanceof Error ? e.message : String(e)}`);
        } finally {
          isMovingRef.current = false;
          setIsMoving(false);
        }
      };

      run();
    },
    [
      ethersSigner,
      echoChamber.address,
      echoChamber.abi,
      instance,
      chainId,
      sameChain,
      sameSigner,
    ]
  );

  const decryptStatus = useCallback(
    async (statusHandle: string, contractAddress: `0x${string}`) => {
      if (isDecryptingRef.current || !instance || !ethersSigner) {
        return;
      }

      if (statusHandle === ethers.ZeroHash) {
        return;
      }

      const thisChainId = chainId;
      const thisContractAddress = contractAddress;
      const thisStatusHandle = statusHandle;
      const thisEthersSigner = ethersSigner;

      isDecryptingRef.current = true;
      setIsDecrypting(true);
      setMessage("Decrypting status...");

      const run = async () => {
        const isStale = () =>
          thisContractAddress !== echoChamber.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisEthersSigner);

        try {
          const sig: FhevmDecryptionSignature | null =
            await FhevmDecryptionSignature.loadOrSign(
              instance,
              [contractAddress],
              ethersSigner,
              fhevmDecryptionSignatureStorage
            );

          if (!sig) {
            console.warn("Unable to build FHEVM decryption signature for status");
            setMessage("Unable to decrypt status (signature failed)");
            return;
          }

          if (isStale()) {
            setMessage("Ignore FHEVM decryption");
            return;
          }

          setMessage("Call FHEVM userDecrypt...");

          const res = await instance.userDecrypt(
            [{ handle: thisStatusHandle, contractAddress: thisContractAddress }],
            sig.privateKey,
            sig.publicKey,
            sig.signature,
            sig.contractAddresses,
            sig.userAddress,
            sig.startTimestamp,
            sig.durationDays
          );

          setMessage("FHEVM userDecrypt completed!");

          if (isStale()) {
            setMessage("Ignore FHEVM decryption");
            return;
          }

          const status = Number(
            res[thisStatusHandle as `0x${string}`]
          );
          console.log("Decrypted status:", status);
          setGameState((prev) => ({ ...prev, status }));
          gameStateRef.current = { ...gameStateRef.current, status };
        } catch (e) {
          setMessage(
            `Decryption failed: ${e instanceof Error ? e.message : String(e)}`
          );
        } finally {
          isDecryptingRef.current = false;
          setIsDecrypting(false);
        }
      };

      run();
    },
    [
      fhevmDecryptionSignatureStorage,
      ethersSigner,
      echoChamber.address,
      instance,
      chainId,
      sameChain,
      sameSigner,
    ]
  );

  const refreshPlayerState = useCallback(async () => {
    if (
      !echoChamber.address ||
      !ethersSigner ||
      !instance
    ) {
      return;
    }

    const thisChainId = chainId;
    const thisEchoChamberAddress = echoChamber.address;
    const thisEthersSigner = ethersSigner;

    // Use signer instead of readonly provider because getPlayerState calls FHE.allow
    // which modifies state (grants decryption permissions)
    const thisEchoChamberContract = new ethers.Contract(
      thisEchoChamberAddress,
      echoChamber.abi,
      ethersSigner
    );

    try {
      // getPlayerState is nonpayable (calls FHE.allow), so we need to call it as a transaction
      // to grant decryption permissions. However, transactions don't return values directly.
      // Strategy: 
      // 1. Call getPlayerState as transaction to grant permissions
      // 2. Wait for transaction confirmation
      // 3. Call getPlayerState with staticCall to get the handles
      
      // getPlayerState is nonpayable (calls FHE.allow), so we need to call it as a transaction
      // to grant decryption permissions. The transaction will authorize the current state handles.
      // However, transactions don't return values directly in ethers v6.
      // Strategy: Call getPlayerState as transaction, which will:
      // 1. Execute FHE.allow for the current state handles
      // 2. Return the handles (but we can't access them from transaction response)
      // 3. So we need to call staticCall to get the handles
      // 4. But staticCall returns NEW handles, which may not match the authorized ones
      // 
      // Solution: Call getPlayerState as transaction to authorize, then immediately
      // call staticCall to get handles. The handles should be the same if called quickly.
      
      // In FHEVM, each encrypted operation generates new handles.
      // The issue is that getPlayerState as transaction authorizes handles,
      // but we can't get those handles from the transaction response.
      // staticCall returns NEW handles, which may not be authorized.
      //
      // Solution: We need to ensure the handles from staticCall match the authorized ones.
      // Since FHE.allow permissions are persistent (stored in ACL contract),
      // we should call getPlayerState as transaction first to authorize,
      // then call staticCall to get handles. The handles should be the same
      // if the state hasn't changed between calls.
      
      console.log("Calling getPlayerState as transaction to grant permissions...");
      const tx = await thisEchoChamberContract.getPlayerState(thisEthersSigner.address);
      const receipt = await tx.wait(); // Wait for transaction confirmation
      console.log("getPlayerState transaction confirmed, block:", receipt?.blockNumber, "status:", receipt?.status);
      
      // Wait for authorization to be fully processed in the ACL contract
      // This is important because FHE.allow writes to the ACL contract
      await new Promise((resolve) => setTimeout(resolve, 1000));
      
      // Now use staticCall to get the handles
      // Note: In FHEVM, the handles returned should match the ones authorized
      // if called immediately after authorization, assuming state hasn't changed
      const result = await thisEchoChamberContract.getPlayerState.staticCall(thisEthersSigner.address);
      console.log("getPlayerState staticCall success, got handles:", result);
      
      // Debug: log the actual result format
      console.log("getPlayerState result:", result, "type:", typeof result, "isArray:", Array.isArray(result));
      
      // ethers v6 returns array for multiple return values, even with named returns
      // Check if result is an array or object
      let xHandle: string, yHandle: string, hpHandle: string, stepsHandle: string, keysHandle: string;
      
      if (Array.isArray(result)) {
        // Array format: [x, y, hp, steps, keys]
        [xHandle, yHandle, hpHandle, stepsHandle, keysHandle] = result;
      } else if (result && typeof result === 'object') {
        // Object format: ethers v6 might return { 0: x, 1: y, ... } or { x, y, ... }
        // Try both formats
        if ('x' in result && 'y' in result) {
          // Named properties format
          xHandle = (result as any).x;
          yHandle = (result as any).y;
          hpHandle = (result as any).hp;
          stepsHandle = (result as any).steps;
          keysHandle = (result as any).keys;
        } else if ('0' in result && '1' in result) {
          // Indexed properties format
          xHandle = (result as any)[0];
          yHandle = (result as any)[1];
          hpHandle = (result as any)[2];
          stepsHandle = (result as any)[3];
          keysHandle = (result as any)[4];
        } else {
          // Try to convert to array if it has length
          const resultArray = Object.values(result);
          if (resultArray.length >= 5) {
            [xHandle, yHandle, hpHandle, stepsHandle, keysHandle] = resultArray.slice(0, 5) as string[];
          } else {
            console.error("getPlayerState returned unexpected object format:", result);
            return;
          }
        }
      } else {
        console.error("getPlayerState returned unexpected format:", result, typeof result);
        return;
      }
      
      // Validate all handles are strings
      if (typeof xHandle !== 'string' || typeof yHandle !== 'string' || 
          typeof hpHandle !== 'string' || typeof stepsHandle !== 'string' || 
          typeof keysHandle !== 'string') {
        console.error("getPlayerState returned invalid handle types:", {
          xHandle: typeof xHandle,
          yHandle: typeof yHandle,
          hpHandle: typeof hpHandle,
          stepsHandle: typeof stepsHandle,
          keysHandle: typeof keysHandle,
          result,
          resultKeys: result && typeof result === 'object' ? Object.keys(result) : 'N/A'
        });
        return;
      }

      // Check if handles are valid (not zero hash)
      if (
        !xHandle || !yHandle || !hpHandle || !stepsHandle || !keysHandle ||
        xHandle === ethers.ZeroHash ||
        yHandle === ethers.ZeroHash ||
        hpHandle === ethers.ZeroHash ||
        stepsHandle === ethers.ZeroHash ||
        keysHandle === ethers.ZeroHash
      ) {
        // Player state not initialized, return without error
        console.warn("Player state handles are zero hash, player may not have started game");
        return;
      }

      const sig: FhevmDecryptionSignature | null =
        await FhevmDecryptionSignature.loadOrSign(
          instance,
          [thisEchoChamberAddress],
          thisEthersSigner,
          fhevmDecryptionSignatureStorage
        );

      if (!sig) {
        return;
      }

      const res = await instance.userDecrypt(
        [
          { handle: xHandle, contractAddress: thisEchoChamberAddress },
          { handle: yHandle, contractAddress: thisEchoChamberAddress },
          { handle: hpHandle, contractAddress: thisEchoChamberAddress },
          { handle: stepsHandle, contractAddress: thisEchoChamberAddress },
          { handle: keysHandle, contractAddress: thisEchoChamberAddress },
        ],
        sig.privateKey,
        sig.publicKey,
        sig.signature,
        sig.contractAddresses,
        sig.userAddress,
        sig.startTimestamp,
        sig.durationDays
      );

      if (
        thisEchoChamberAddress !== echoChamber.address ||
        !sameChain.current(thisChainId) ||
        !sameSigner.current(thisEthersSigner)
      ) {
        return;
      }

      const getValue = (handle: string) => res[handle as `0x${string}`];
      const newState = {
        x: Number(getValue(xHandle)),
        y: Number(getValue(yHandle)),
        hp: Number(getValue(hpHandle)),
        steps: Number(getValue(stepsHandle)),
        keys: Number(getValue(keysHandle)),
        status: gameStateRef.current.status,
      };
      console.log("Refreshed player state:", newState);
      console.log("Setting gameState with:", newState);
      setGameState(newState);
      gameStateRef.current = newState;
      console.log("gameState updated, current ref:", gameStateRef.current);
    } catch (e) {
      // Check if error is due to uninitialized state or protocol unsupported
      const errorMessage = e instanceof Error ? e.message : String(e) || "";
      const errorData = (e as any)?.data || (e as any)?.error?.data;
      const errorDataStr = errorData 
        ? (typeof errorData === "string" ? errorData : JSON.stringify(errorData))
        : "";
      
      // If it's a protocol unsupported error or uninitialized state, don't log as error
      if (
        (errorMessage && (
          errorMessage.includes("ZamaProtocolUnsupported") ||
          errorMessage.includes("unrecognized custom error") ||
          errorMessage.includes("0xd0d25976") ||
          errorMessage.includes("Internal JSON-RPC error")
        )) ||
        (errorDataStr && errorDataStr.includes("0xd0d25976"))
      ) {
        // Contract may not be initialized or player state not initialized
        // This is expected if the game hasn't started yet
        // Also catch RPC errors silently to avoid console spam
        return;
      }
      
      // Only log non-RPC errors
      if (errorMessage && !errorMessage.includes("RPC") && !errorMessage.includes("JSON-RPC")) {
        console.error("Failed to refresh player state:", e);
      }
    }
  }, [
    echoChamber.address,
    echoChamber.abi,
    ethersSigner,
    instance,
    chainId,
    fhevmDecryptionSignatureStorage,
    sameChain,
    sameSigner,
  ]);

  // Update ref when refreshPlayerState changes
  useEffect(() => {
    refreshPlayerStateRef.current = refreshPlayerState;
  }, [refreshPlayerState]);

  return {
    contractAddress: echoChamber.address,
    canMove,
    move,
    startGame,
    refreshPlayerState,
    gameState,
    message,
    isMoving,
    isDecrypting,
    isDeployed,
    gameStarted,
    contractInitialized,
    gameEnded,
    gameEndReason,
  };
};


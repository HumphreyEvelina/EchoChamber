"use client";

import { useEchoChamber, GameStateType } from "@/hooks/useEchoChamber";
import { useWallet } from "@/hooks/wallet/useWallet";
import { useWalletEthersSigner } from "@/hooks/wallet/useWalletEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useEffect, useCallback, useMemo } from "react";

interface GameConsoleProps {
  gameStarted: boolean;
  onStatusChange?: (status: number) => void;
  // Add props to receive gameState and move function from parent
  gameState?: GameStateType;
  move?: (direction: number) => void;
  canMove?: boolean;
  isMoving?: boolean;
}

export function GameConsole({ 
  gameStarted: propGameStarted, 
  onStatusChange,
  gameState: propGameState,
  move: propMove,
  canMove: propCanMove,
  isMoving: propIsMoving,
}: GameConsoleProps) {
  const { provider, chainId, isConnected } = useWallet();
  const {
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  } = useWalletEthersSigner();
  const { instance } = useFhevm({
    provider,
    chainId,
    enabled: isConnected,
    initialMockChains: { 31337: "http://localhost:8545" },
  });
  const { storage } = useInMemoryStorage();

  // Only use hook if props are not provided (fallback for backward compatibility)
  const { 
    canMove: hookCanMove, 
    move: hookMove, 
    isMoving: hookIsMoving, 
    gameState: hookGameState, 
    refreshPlayerState, 
    gameStarted: hookGameStarted 
  } = useEchoChamber({
    instance,
    fhevmDecryptionSignatureStorage: storage,
    eip1193Provider: provider,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  });
  
  // Use props if provided, otherwise use hook values
  const canMove = propCanMove !== undefined ? propCanMove : hookCanMove;
  const move = propMove !== undefined ? propMove : hookMove;
  const isMoving = propIsMoving !== undefined ? propIsMoving : hookIsMoving;
  const gameState = propGameState !== undefined ? propGameState : hookGameState;

  // Use prop gameStarted if provided, otherwise use hook's gameStarted
  const gameStarted = propGameStarted !== undefined ? propGameStarted : hookGameStarted;

  // Recalculate canMove using the correct gameStarted value
  const actualCanMove = useMemo(() => {
    return (
      instance &&
      ethersSigner &&
      !isMoving &&
      gameStarted
    );
  }, [instance, ethersSigner, isMoving, gameStarted]);

  // Debug: log canMove state
  useEffect(() => {
    console.log("GameConsole - canMove:", canMove, "actualCanMove:", actualCanMove, {
      isMoving,
      gameStarted,
      propGameStarted,
      hookGameStarted,
      hasInstance: !!instance,
      hasSigner: !!ethersSigner,
      gameState: gameState,
    });
  }, [canMove, actualCanMove, isMoving, gameStarted, propGameStarted, hookGameStarted, instance, ethersSigner, gameState]);

  useEffect(() => {
    if (gameState.status !== undefined && onStatusChange) {
      onStatusChange(gameState.status);
    }
  }, [gameState.status, onStatusChange]);

  const handleKeyPress = useCallback((direction: number) => {
    if (actualCanMove && !isMoving) {
      move(direction);
    }
  }, [actualCanMove, isMoving, move]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
        handleKeyPress(0); // North
      } else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") {
        handleKeyPress(1); // East
      } else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") {
        handleKeyPress(2); // South
      } else if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") {
        handleKeyPress(3); // West
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canMove, isMoving, move]);

  return (
    <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 bg-black/80 backdrop-blur-sm border border-white/10 rounded-lg p-6">
      <div className="flex flex-col items-center gap-4">
        <button
          onClick={() => handleKeyPress(0)}
          disabled={!actualCanMove || isMoving}
          className="w-16 h-16 border border-white/20 rounded hover:border-cyan-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center text-2xl"
          aria-label="Move North"
        >
          ↑
        </button>
        <div className="flex gap-4">
          <button
            onClick={() => handleKeyPress(3)}
            disabled={!actualCanMove || isMoving}
            className="w-16 h-16 border border-white/20 rounded hover:border-cyan-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center text-2xl"
            aria-label="Move West"
          >
            ←
          </button>
          <div className="w-16 h-16 flex items-center justify-center text-white/20 text-xs">
            Center
          </div>
          <button
            onClick={() => handleKeyPress(1)}
            disabled={!actualCanMove || isMoving}
            className="w-16 h-16 border border-white/20 rounded hover:border-cyan-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center text-2xl"
            aria-label="Move East"
          >
            →
          </button>
        </div>
        <button
          onClick={() => handleKeyPress(2)}
          disabled={!actualCanMove || isMoving}
          className="w-16 h-16 border border-white/20 rounded hover:border-cyan-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center text-2xl"
          aria-label="Move South"
        >
          ↓
        </button>
        {isMoving && (
          <div className="text-white/50 text-sm mt-2 animate-pulse">
            Moving...
          </div>
        )}
      </div>
    </div>
  );
}



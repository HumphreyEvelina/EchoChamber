"use client";

import { useState, useEffect, useRef } from "react";
import { WalletConnect } from "@/components/WalletConnect";
import { SensoryHUD } from "@/components/SensoryHUD";
import { GameConsole } from "@/components/GameConsole";
import { StatusFeedback } from "@/components/StatusFeedback";
import { PathMap } from "@/components/PathMap";
import { useWallet } from "@/hooks/wallet/useWallet";
import { useWalletEthersSigner } from "@/hooks/wallet/useWalletEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useEchoChamber, GameStateType } from "@/hooks/useEchoChamber";
import { audioManager } from "@/utils/audioManager";

export default function Home() {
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

  const {
    canMove,
    move,
    startGame,
    refreshPlayerState,
    gameState,
    message,
    isMoving,
    isDeployed,
    gameStarted,
    contractInitialized,
    gameEnded,
    gameEndReason,
  } = useEchoChamber({
    instance,
    fhevmDecryptionSignatureStorage: storage,
    eip1193Provider: provider,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
    onStatusChange: (status) => {
      setLastStatus(status);
      audioManager.playSound(status);
    },
  });

  const [lastStatus, setLastStatus] = useState<number | undefined>(undefined);
  const [pathHistory, setPathHistory] = useState<Array<{ x: number; y: number; timestamp: number }>>([]);
  const pathHistoryRef = useRef<Array<{ x: number; y: number; timestamp: number }>>([]);

  // Note: Audio playback is now handled via onStatusChange callback in useEchoChamber
  // This useEffect is kept as a fallback but should not be needed
  useEffect(() => {
    if (gameState.status !== undefined && gameState.status !== lastStatus) {
      setLastStatus(gameState.status);
      // audioManager.playSound is now called via onStatusChange callback
    }
  }, [gameState.status, lastStatus]);

  // Track path history
  useEffect(() => {
    if (gameState.x !== undefined && gameState.y !== undefined) {
      const currentPos = { x: gameState.x, y: gameState.y };
      const lastPos = pathHistoryRef.current[pathHistoryRef.current.length - 1];
      
      // Only add if position changed
      if (!lastPos || lastPos.x !== currentPos.x || lastPos.y !== currentPos.y) {
        const newPath = [...pathHistoryRef.current, { ...currentPos, timestamp: Date.now() }];
        pathHistoryRef.current = newPath;
        setPathHistory(newPath);
      }
    }
  }, [gameState.x, gameState.y]);

  // Reset path history when game starts
  useEffect(() => {
    if (gameStarted && gameState.x !== undefined && gameState.y !== undefined) {
      const initialPath = [{ x: gameState.x, y: gameState.y, timestamp: Date.now() }];
      pathHistoryRef.current = initialPath;
      setPathHistory(initialPath);
    }
  }, [gameStarted]);

  // Debug: log gameState changes in page component
  // This must be before any conditional returns to follow React Hooks rules
  useEffect(() => {
    console.log("page.tsx - gameState changed:", gameState);
  }, [gameState]);

  // Disable auto-refresh for now because getPlayerState modifies state (FHE.allow)
  // and causes frequent RPC calls. We'll refresh manually after moves instead.
  // useEffect(() => {
  //   if (isConnected && instance && ethersSigner && gameStarted) {
  //     // Refresh immediately when game starts
  //     refreshPlayerState();
  //     
  //     // Then refresh every 30 seconds (longer interval to avoid RPC spam)
  //     const interval = setInterval(() => {
  //       refreshPlayerState();
  //     }, 30000);
  //     return () => clearInterval(interval);
  //   }
  // }, [isConnected, instance, ethersSigner, gameStarted, refreshPlayerState]);

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-black via-slate-900 to-black flex flex-col items-center justify-center">
        <div className="text-center space-y-8 px-4">
          <h1 className="text-6xl md:text-7xl font-extrabold text-cyan-300 drop-shadow-[0_0_35px_rgba(34,211,238,0.8)]">
            ECHO CHAMBER
          </h1>
          <p className="text-white/70 text-lg">
            A Blind Legend on Blockchain
          </p>
          <div className="space-y-2 text-white/70 text-sm">
            <p>Put on your headphones</p>
            <p>Connect your wallet</p>
            <p>Close your eyes</p>
            <p>Listen to the void</p>
          </div>
          <div className="pt-4">
            <WalletConnect />
          </div>
        </div>
      </main>
    );
  }

  if (!isDeployed) {
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center">
        <div className="text-center space-y-4">
          <h2 className="text-2xl text-white/50">Contract Not Deployed</h2>
          <p className="text-white/30">
            Please deploy the EchoChamber contract first
          </p>
        </div>
      </main>
    );
  }

  if (contractInitialized === false) {
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center">
        <div className="text-center space-y-8 max-w-2xl px-4">
          <h1 className="text-4xl font-bold text-red-500/50">Contract Not Initialized</h1>
          <p className="text-white/50 text-lg">
            The EchoChamber contract needs to be initialized before you can start playing.
          </p>
          <div className="bg-black/50 border border-white/10 rounded-lg p-6 text-left">
            <p className="text-white/70 mb-4">Run this command in your terminal:</p>
            <code className="block bg-black/50 border border-white/10 rounded p-4 text-green-400/80 text-sm break-all">
              cd fhevm-hardhat-template && npx hardhat task:initialize-echo-chamber --network localhost
            </code>
          </div>
          <p className="text-white/30 text-sm">
            After initialization, this page will automatically refresh.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 border border-white/20 rounded hover:border-cyan-500/40 transition-colors text-sm"
          >
            Refresh Page
          </button>
        </div>
      </main>
    );
  }

  if (!gameStarted) {
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center">
        <div className="text-center space-y-8">
          <h1 className="text-4xl font-bold text-cyan-500/20">Ready to Start?</h1>
          <p className="text-white/30">
            Initialize your game to begin exploring the maze
          </p>
          <button
            onClick={() => startGame(1, 1)}
            className="px-8 py-4 border border-white/20 rounded hover:border-cyan-500/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={!instance || !ethersSigner}
          >
            Start Game
          </button>
          {message && (
            <div className={`text-sm mt-4 max-w-md px-4 ${
              message.includes("not initialized") 
                ? "text-red-400/80" 
                : "text-white/50"
            }`}>
              {message}
            </div>
          )}
        </div>
      </main>
    );
  }

  if (gameEnded) {
    const isWin = gameEndReason === "win";
    const isLoseHP = gameEndReason === "lose_hp";
    const isLoseSteps = gameEndReason === "lose_steps";
    
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center">
        <div className="text-center space-y-8 max-w-2xl px-4">
          <div className={`text-8xl mb-4 animate-bounce ${
            isWin ? "text-green-500" : "text-red-500"
          }`}>
            {isWin ? "🎉" : "💀"}
          </div>
          
          <h1 className={`text-5xl font-bold ${
            isWin ? "text-green-500" : "text-red-500"
          }`}>
            {isWin ? "VICTORY!" : "GAME OVER"}
          </h1>
          
          <div className="space-y-4 text-white/70 text-lg">
            {isWin && (
              <p>You successfully navigated the maze and reached the exit!</p>
            )}
            {isLoseHP && (
              <p>Your HP reached zero. The darkness consumed you.</p>
            )}
            {isLoseSteps && (
              <p>You ran out of steps. Time has run out.</p>
            )}
          </div>
          
          <div className="bg-black/50 border border-white/10 rounded-lg p-6 space-y-4">
            <h2 className="text-xl font-bold text-white/80 mb-4">Final Stats</h2>
            <div className="grid grid-cols-2 gap-4 text-left">
              <div>
                <div className="text-white/50 text-sm">Final Position</div>
                <div className="text-white/90 text-lg">
                  {gameState.x !== undefined && gameState.y !== undefined
                    ? `(${gameState.x}, ${gameState.y})`
                    : "--"}
                </div>
              </div>
              <div>
                <div className="text-white/50 text-sm">Final HP</div>
                <div className={`text-lg ${
                  gameState.hp !== undefined && gameState.hp > 0
                    ? "text-green-500"
                    : "text-red-500"
                }`}>
                  {gameState.hp !== undefined ? gameState.hp : "--"}
                </div>
              </div>
              <div>
                <div className="text-white/50 text-sm">Remaining Steps</div>
                <div className="text-white/90 text-lg">
                  {gameState.steps !== undefined ? gameState.steps : "--"}
                </div>
              </div>
              <div>
                <div className="text-white/50 text-sm">Keys Collected</div>
                <div className="text-white/90 text-lg">
                  {gameState.keys !== undefined ? gameState.keys : "--"}
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => window.location.reload()}
              className="px-8 py-4 border border-white/20 rounded hover:border-cyan-500/40 transition-colors text-white/80"
            >
              Play Again
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black relative overflow-hidden">
      {/* Background gradient */}
      <div className="fixed inset-0 bg-gradient-to-br from-black via-gray-900 to-black opacity-50"></div>
      
      {/* Animated grid background */}
      <div className="fixed inset-0 opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: `
            linear-gradient(rgba(100, 200, 255, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(100, 200, 255, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
          animation: 'gridMove 20s linear infinite'
        }}></div>
      </div>

      <SensoryHUD gameState={gameState} />
      <StatusFeedback
        status={gameState.status}
        position={
          gameState.x !== undefined && gameState.y !== undefined
            ? { x: gameState.x, y: gameState.y }
            : undefined
        }
      />
      <PathMap gameState={gameState} pathHistory={pathHistory} />
      
      <div className="relative pt-24 pb-32 min-h-screen flex flex-col items-center justify-center">
        <div className="text-center space-y-4 mb-8">
          <WalletConnect />
          {message && (
            <div className="text-white/50 text-sm mt-4 bg-black/50 border border-white/10 rounded px-4 py-2 backdrop-blur-sm">
              {message}
            </div>
          )}
        </div>
        
        {/* Game info panel */}
        <div className="mb-8 bg-black/50 border border-white/10 rounded-lg p-4 backdrop-blur-sm">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-white/50 text-xs mb-1">Position</div>
              <div className="text-white/90 text-lg font-mono">
                {gameState.x !== undefined && gameState.y !== undefined
                  ? `(${gameState.x}, ${gameState.y})`
                  : "--"}
              </div>
            </div>
            <div>
              <div className="text-white/50 text-xs mb-1">Distance to Exit</div>
              <div className="text-white/90 text-lg font-mono">
                {gameState.x !== undefined && gameState.y !== undefined
                  ? Math.abs(19 - gameState.x) + Math.abs(19 - gameState.y)
                  : "--"}
                <span className="text-white/50 text-sm ml-1">steps</span>
              </div>
            </div>
            <div>
              <div className="text-white/50 text-xs mb-1">Path Length</div>
              <div className="text-white/90 text-lg font-mono">
                {pathHistory.length}
                <span className="text-white/50 text-sm ml-1">visited</span>
              </div>
            </div>
          </div>
        </div>

        <GameConsole
          gameStarted={gameStarted}
          gameState={gameState}
          move={move}
          canMove={canMove}
          isMoving={isMoving}
          onStatusChange={(status) => {
            // This callback is now handled in useEchoChamber via onStatusChange parameter
            // But we keep it here as a fallback for GameConsole component
            setLastStatus(status);
            audioManager.playSound(status);
          }}
        />
      </div>

      <style jsx>{`
        @keyframes gridMove {
          0% {
            transform: translate(0, 0);
          }
          100% {
            transform: translate(50px, 50px);
          }
        }
      `}</style>
    </main>
  );
}

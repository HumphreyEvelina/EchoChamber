"use client";

import { GameStateType } from "@/hooks/useEchoChamber";

interface SensoryHUDProps {
  gameState: GameStateType;
}

export function SensoryHUD({ gameState }: SensoryHUDProps) {
  // Debug: log gameState in SensoryHUD
  console.log("SensoryHUD - gameState:", gameState);
  
  const hpColor =
    gameState.hp !== undefined
      ? gameState.hp > 70
        ? "text-green-500"
        : gameState.hp > 30
        ? "text-yellow-500"
        : "text-red-500"
      : "text-white/30";

  return (
    <div className="fixed top-0 left-0 right-0 bg-black/80 backdrop-blur-sm border-b border-white/10 p-4 z-10">
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        <div className="flex gap-8">
          <div>
            <div className="text-white/50 text-xs">HP</div>
            <div className={`text-2xl font-bold ${hpColor}`}>
              {gameState.hp !== undefined ? gameState.hp : "--"}
            </div>
          </div>
          <div>
            <div className="text-white/50 text-xs">Steps</div>
            <div
              className={`text-2xl font-bold ${
                gameState.steps !== undefined && gameState.steps < 10
                  ? "text-red-500 animate-pulse"
                  : "text-white/70"
              }`}
            >
              {gameState.steps !== undefined ? gameState.steps : "--"}
            </div>
          </div>
          <div>
            <div className="text-white/50 text-xs">Keys</div>
            <div className="text-2xl font-bold text-white/70">
              {gameState.keys !== undefined ? gameState.keys : "--"}
            </div>
          </div>
        </div>
        <div className="text-white/30 text-sm">
          {gameState.x !== undefined && gameState.y !== undefined
            ? `(${gameState.x}, ${gameState.y})`
            : ""}
        </div>
      </div>
    </div>
  );
}


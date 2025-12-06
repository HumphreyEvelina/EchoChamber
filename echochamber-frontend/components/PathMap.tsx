"use client";

import { useEffect, useRef, useState } from "react";
import { GameStateType } from "@/hooks/useEchoChamber";

interface PathMapProps {
  gameState: GameStateType;
  pathHistory: Array<{ x: number; y: number; timestamp: number }>;
}

const MAP_SIZE = 20;
const CELL_SIZE = 12; // pixels per cell

export function PathMap({ gameState, pathHistory }: PathMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= MAP_SIZE; i++) {
      // Vertical lines
      ctx.beginPath();
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, MAP_SIZE * CELL_SIZE);
      ctx.stroke();

      // Horizontal lines
      ctx.beginPath();
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(MAP_SIZE * CELL_SIZE, i * CELL_SIZE);
      ctx.stroke();
    }

    // Draw path history with gradient (older = darker, newer = brighter)
    if (pathHistory.length > 0) {
      const maxAge = Math.max(...pathHistory.map(p => Date.now() - p.timestamp));
      
      pathHistory.forEach((point, index) => {
        const age = Date.now() - point.timestamp;
        const brightness = Math.max(0.2, 1 - (age / maxAge) * 0.8);
        const alpha = Math.max(0.3, 1 - (age / maxAge) * 0.7);
        
        // Draw path point
        ctx.fillStyle = `rgba(100, 200, 255, ${alpha})`;
        ctx.fillRect(
          point.x * CELL_SIZE + 1,
          point.y * CELL_SIZE + 1,
          CELL_SIZE - 2,
          CELL_SIZE - 2
        );
      });

      // Draw path lines connecting points
      if (pathHistory.length > 1) {
        ctx.strokeStyle = "rgba(100, 200, 255, 0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < pathHistory.length - 1; i++) {
          const p1 = pathHistory[i];
          const p2 = pathHistory[i + 1];
          const x1 = p1.x * CELL_SIZE + CELL_SIZE / 2;
          const y1 = p1.y * CELL_SIZE + CELL_SIZE / 2;
          const x2 = p2.x * CELL_SIZE + CELL_SIZE / 2;
          const y2 = p2.y * CELL_SIZE + CELL_SIZE / 2;
          
          if (i === 0) {
            ctx.moveTo(x1, y1);
          }
          ctx.lineTo(x2, y2);
        }
        ctx.stroke();
      }
    }

    // Draw exit position (19, 19)
    ctx.fillStyle = "rgba(34, 197, 94, 0.6)";
    ctx.fillRect(
      19 * CELL_SIZE + 1,
      19 * CELL_SIZE + 1,
      CELL_SIZE - 2,
      CELL_SIZE - 2
    );
    ctx.fillStyle = "#22c55e";
    ctx.font = "8px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("E", 19 * CELL_SIZE + CELL_SIZE / 2, 19 * CELL_SIZE + CELL_SIZE / 2);

    // Draw start position (1, 1)
    ctx.fillStyle = "rgba(59, 130, 246, 0.6)";
    ctx.fillRect(
      1 * CELL_SIZE + 1,
      1 * CELL_SIZE + 1,
      CELL_SIZE - 2,
      CELL_SIZE - 2
    );
    ctx.fillStyle = "#3b82f6";
    ctx.font = "8px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("S", 1 * CELL_SIZE + CELL_SIZE / 2, 1 * CELL_SIZE + CELL_SIZE / 2);

    // Draw current position
    if (gameState.x !== undefined && gameState.y !== undefined) {
      // Draw pulsing circle for current position
      const pulse = (Math.sin(Date.now() / 500) + 1) / 2;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.8 + pulse * 0.2})`;
      ctx.beginPath();
      ctx.arc(
        gameState.x * CELL_SIZE + CELL_SIZE / 2,
        gameState.y * CELL_SIZE + CELL_SIZE / 2,
        CELL_SIZE / 2 - 1,
        0,
        Math.PI * 2
      );
      ctx.fill();
      
      // Draw player icon
      ctx.fillStyle = "#ffffff";
      ctx.font = "10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("P", gameState.x * CELL_SIZE + CELL_SIZE / 2, gameState.y * CELL_SIZE + CELL_SIZE / 2);
    }
  }, [gameState, pathHistory]);

  if (isMinimized) {
    return (
      <div className="fixed bottom-4 right-4 z-20">
        <button
          onClick={() => setIsMinimized(false)}
          className="bg-black/80 border border-white/20 rounded-lg px-4 py-2 text-white/70 hover:text-white hover:border-cyan-500/40 transition-colors text-sm"
        >
          Show Map
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-20 bg-black/90 border border-white/20 rounded-lg p-4 shadow-2xl backdrop-blur-sm">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-white/80 text-sm font-semibold">Path Map</h3>
        <button
          onClick={() => setIsMinimized(true)}
          className="text-white/50 hover:text-white/80 transition-colors text-xs"
        >
          Minimize
        </button>
      </div>
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={MAP_SIZE * CELL_SIZE}
          height={MAP_SIZE * CELL_SIZE}
          className="border border-white/10 rounded"
        />
        <div className="mt-2 flex gap-4 text-xs text-white/60">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-blue-500/60 rounded"></div>
            <span>Start</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-500/60 rounded"></div>
            <span>Exit</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-cyan-500/60 rounded"></div>
            <span>Path</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-white rounded-full animate-pulse"></div>
            <span>You</span>
          </div>
        </div>
        <div className="mt-1 text-xs text-white/40">
          Steps: {pathHistory.length} | Distance: {gameState.x !== undefined && gameState.y !== undefined
            ? Math.abs(gameState.x - 1) + Math.abs(gameState.y - 1)
            : 0}
        </div>
      </div>
    </div>
  );
}


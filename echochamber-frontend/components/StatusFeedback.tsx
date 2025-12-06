"use client";

import { useEffect, useState } from "react";

interface StatusFeedbackProps {
  status: number | undefined;
  position?: { x: number; y: number };
}

const STATUS_LABELS: Record<number, { label: string; color: string; icon: string }> = {
  0: { label: "WALL", color: "text-red-500", icon: "🟥" },
  1: { label: "MOVE", color: "text-cyan-500", icon: "👣" },
  2: { label: "TREASURE", color: "text-yellow-500", icon: "💎" },
  3: { label: "KEY", color: "text-purple-500", icon: "🗝️" },
  4: { label: "EXIT", color: "text-green-500", icon: "🚪" },
};

export function StatusFeedback({ status, position }: StatusFeedbackProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [lastStatus, setLastStatus] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (status !== undefined && status !== lastStatus) {
      setLastStatus(status);
      setIsVisible(true);
      
      // Hide after animation
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, 2000);
      
      return () => clearTimeout(timer);
    }
  }, [status, lastStatus]);

  if (status === undefined || !isVisible) {
    return null;
  }

  const statusInfo = STATUS_LABELS[status];
  if (!statusInfo) {
    return null;
  }

  return (
    <div
      className={`fixed inset-0 flex items-center justify-center pointer-events-none z-50 transition-opacity duration-300 ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        className={`${statusInfo.color} text-6xl font-bold animate-pulse drop-shadow-2xl transform transition-all duration-500 ${
          isVisible ? "scale-110" : "scale-100"
        }`}
        style={{
          textShadow: "0 0 20px currentColor, 0 0 40px currentColor",
        }}
      >
        <div className="flex flex-col items-center gap-4">
          <div className="text-8xl animate-bounce">{statusInfo.icon}</div>
          <div className="text-4xl tracking-wider">{statusInfo.label}</div>
          {position && (
            <div className="text-2xl opacity-70 mt-2">
              ({position.x}, {position.y})
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


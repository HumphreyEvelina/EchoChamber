"use client";

import { useWallet } from "@/hooks/wallet/useWallet";

export function WalletConnect() {
  const { isConnected, accounts, connect, error } = useWallet();

  if (isConnected && accounts && accounts.length > 0) {
    return (
      <div className="text-white/30 text-sm">
        Connected: {accounts[0].slice(0, 6)}...{accounts[0].slice(-4)}
      </div>
    );
  }

  return (
    <button
      onClick={connect}
      className="px-8 py-4 border border-white/10 rounded hover:border-cyan-500/20 transition-colors"
    >
      Connect Wallet
    </button>
  );
}


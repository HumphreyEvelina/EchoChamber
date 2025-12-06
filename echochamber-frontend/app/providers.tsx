"use client";

import type { ReactNode } from "react";
import { WalletProvider } from "@/hooks/wallet/useWallet";
import { WalletEthersSignerProvider } from "@/hooks/wallet/useWalletEthersSigner";
import { InMemoryStorageProvider } from "@/hooks/useInMemoryStorage";

type Props = {
  children: ReactNode;
};

export function Providers({ children }: Props) {
  return (
    <WalletProvider>
      <WalletEthersSignerProvider
        initialMockChains={{ 31337: "http://localhost:8545" }}
      >
        <InMemoryStorageProvider>{children}</InMemoryStorageProvider>
      </WalletEthersSignerProvider>
    </WalletProvider>
  );
}


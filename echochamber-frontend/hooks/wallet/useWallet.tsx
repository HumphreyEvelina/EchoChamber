"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Eip1193Provider, ethers } from "ethers";
import { useEip6963 } from "./useEip6963";

interface ProviderConnectInfo {
  readonly chainId: string;
}

interface ProviderRpcError extends Error {
  message: string;
  code: number;
  data?: unknown;
}

type ConnectListenerFn = (connectInfo: ProviderConnectInfo) => void;
type DisconnectListenerFn = (error: ProviderRpcError) => void;
type ChainChangedListenerFn = (chainId: string) => void;
type AccountsChangedListenerFn = (accounts: string[]) => void;

type Eip1193EventMap = {
  connect: ConnectListenerFn;
  chainChanged: ChainChangedListenerFn;
  accountsChanged: AccountsChangedListenerFn;
  disconnect: DisconnectListenerFn;
};

type Eip1193EventFn = <E extends keyof Eip1193EventMap>(
  event: E,
  fn: Eip1193EventMap[E]
) => void;

interface Eip1193ProviderWithEvent extends ethers.Eip1193Provider {
  on?: Eip1193EventFn;
  off?: Eip1193EventFn;
  addListener?: Eip1193EventFn;
  removeListener?: Eip1193EventFn;
}

export interface UseWalletState {
  provider: Eip1193Provider | undefined;
  chainId: number | undefined;
  accounts: string[] | undefined;
  isConnected: boolean;
  error: Error | undefined;
  connect: () => void;
  signer: ethers.JsonRpcSigner | undefined;
}

const WALLET_STORAGE_KEY = "wallet";

function loadWalletState() {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const stored = localStorage.getItem(WALLET_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // Ignore errors
  }
  return null;
}

function saveWalletState(state: {
  lastConnectorId?: string;
  lastAccounts?: string[];
  lastChainId?: number;
  connected?: boolean;
}) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore errors
  }
}

function useWalletInternal(): UseWalletState {
  const { error: eip6963Error, providers } = useEip6963();
  const [_currentProvider, _setCurrentProvider] = useState<
    Eip1193ProviderWithEvent | undefined
  >(undefined);
  const [chainId, _setChainId] = useState<number | undefined>(undefined);
  const [accounts, _setAccounts] = useState<string[] | undefined>(undefined);
  const [signer, _setSigner] = useState<ethers.JsonRpcSigner | undefined>(
    undefined
  );

  const connectListenerRef = useRef<ConnectListenerFn | undefined>(undefined);
  const disconnectListenerRef = useRef<DisconnectListenerFn | undefined>(
    undefined
  );
  const chainChangedListenerRef = useRef<ChainChangedListenerFn | undefined>(
    undefined
  );
  const accountsChangedListenerRef = useRef<
    AccountsChangedListenerFn | undefined
  >(undefined);

  const walletProviderRef = useRef<Eip1193ProviderWithEvent | undefined>(
    undefined
  );

  const hasProvider = Boolean(_currentProvider);
  const hasAccounts = (accounts?.length ?? 0) > 0;
  const hasChain = typeof chainId === "number";

  const isConnected = hasProvider && hasAccounts && hasChain;

  const connect = useCallback(() => {
    if (!_currentProvider) {
      return;
    }

    if (accounts && accounts.length > 0) {
      return;
    }

    _currentProvider.request({ method: "eth_requestAccounts" });
  }, [_currentProvider, accounts]);

  // Load wallet state on mount
  useEffect(() => {
    const stored = loadWalletState();
    if (stored?.connected && stored?.lastConnectorId) {
      const providerDetail = providers.find(
        (p) => p.info.uuid === stored.lastConnectorId
      );
      if (providerDetail) {
        walletProviderRef.current = providerDetail.provider;
        _setCurrentProvider(providerDetail.provider);
      }
    }
  }, [providers]);

  useEffect(() => {
    let next: Eip1193ProviderWithEvent | undefined = undefined;
    
    // Try to find stored provider first
    const stored = loadWalletState();
    if (stored?.lastConnectorId) {
      const storedProvider = providers.find(
        (p) => p.info.uuid === stored.lastConnectorId
      );
      if (storedProvider) {
        next = storedProvider.provider;
      }
    }
    
    // Fallback to first provider (MetaMask)
    if (!next) {
      for (let i = 0; i < providers.length; ++i) {
        if (providers[i].info.name.toLowerCase().includes("metamask")) {
          next = providers[i].provider;
          break;
        }
      }
    }

    const prev = walletProviderRef.current;
    if (prev === next) {
      return;
    }

    if (prev) {
      if (connectListenerRef.current) {
        prev.off?.("connect", connectListenerRef.current);
        prev.removeListener?.("connect", connectListenerRef.current);
        connectListenerRef.current = undefined;
      }

      if (disconnectListenerRef.current) {
        prev.off?.("disconnect", disconnectListenerRef.current);
        prev.removeListener?.("disconnect", disconnectListenerRef.current);
        disconnectListenerRef.current = undefined;
      }

      if (chainChangedListenerRef.current) {
        prev.off?.("chainChanged", chainChangedListenerRef.current);
        prev.removeListener?.("chainChanged", chainChangedListenerRef.current);
        chainChangedListenerRef.current = undefined;
      }

      if (accountsChangedListenerRef.current) {
        prev.off?.("accountsChanged", accountsChangedListenerRef.current);
        prev.removeListener?.(
          "accountsChanged",
          accountsChangedListenerRef.current
        );
        accountsChangedListenerRef.current = undefined;
      }
    }

    _setCurrentProvider(undefined);
    _setChainId(undefined);
    _setAccounts(undefined);
    _setSigner(undefined);

    walletProviderRef.current = next;

    let nextConnectListener: ConnectListenerFn | undefined = undefined;
    let nextDisconnectListener: DisconnectListenerFn | undefined = undefined;
    let nextChainChangedListener: ChainChangedListenerFn | undefined =
      undefined;
    let nextAccountsChangedListener: AccountsChangedListenerFn | undefined =
      undefined;

    connectListenerRef.current = undefined;
    disconnectListenerRef.current = undefined;
    chainChangedListenerRef.current = undefined;
    accountsChangedListenerRef.current = undefined;

    if (next) {
      nextConnectListener = (connectInfo: ProviderConnectInfo) => {
        if (next !== walletProviderRef.current) {
          return;
        }
        const chainIdNum = Number.parseInt(connectInfo.chainId, 16);
        _setCurrentProvider(next);
        _setChainId(chainIdNum);
        saveWalletState({
          lastChainId: chainIdNum,
          connected: true,
        });
      };
      connectListenerRef.current = nextConnectListener;

      nextDisconnectListener = (error: ProviderRpcError) => {
        if (next !== walletProviderRef.current) {
          return;
        }
        _setCurrentProvider(undefined);
        _setChainId(undefined);
        _setAccounts(undefined);
        _setSigner(undefined);
        saveWalletState({ connected: false });
      };
      disconnectListenerRef.current = nextDisconnectListener;

      nextChainChangedListener = (chainId: string) => {
        if (next !== walletProviderRef.current) {
          return;
        }
        const chainIdNum = Number.parseInt(chainId, 16);
        _setCurrentProvider(next);
        _setChainId(chainIdNum);
        saveWalletState({
          lastChainId: chainIdNum,
        });
      };
      chainChangedListenerRef.current = nextChainChangedListener;

      nextAccountsChangedListener = (accounts: string[]) => {
        if (next !== walletProviderRef.current) {
          return;
        }
        _setCurrentProvider(next);
        _setAccounts(accounts);
        if (accounts.length > 0 && next) {
          const provider = new ethers.BrowserProvider(next);
          provider.getSigner().then((s) => {
            _setSigner(s);
          });
        } else {
          _setSigner(undefined);
        }
        saveWalletState({
          lastAccounts: accounts,
        });
      };
      accountsChangedListenerRef.current = nextAccountsChangedListener;

      if (next.on) {
        next.on("connect", nextConnectListener);
        next.on("disconnect", nextDisconnectListener);
        next.on("chainChanged", nextChainChangedListener);
        next.on("accountsChanged", nextAccountsChangedListener);
      } else {
        next.addListener?.("connect", nextConnectListener);
        next.addListener?.("disconnect", nextDisconnectListener);
        next.addListener?.("chainChanged", nextChainChangedListener);
        next.addListener?.("accountsChanged", nextAccountsChangedListener);
      }

      const updateChainId = async () => {
        if (next !== walletProviderRef.current) {
          return;
        }

        try {
          const [chainIdHex, accountsArray] = await Promise.all([
            next.request({ method: "eth_chainId" }),
            next.request({ method: "eth_accounts" }),
          ]);

          const chainIdNum = Number.parseInt(chainIdHex as string, 16);
          _setCurrentProvider(next);
          _setChainId(chainIdNum);
          _setAccounts(accountsArray as string[]);

          if ((accountsArray as string[]).length > 0) {
            const provider = new ethers.BrowserProvider(next);
            const s = await provider.getSigner();
            _setSigner(s);
          }

          const providerDetail = providers.find((p) => p.provider === next);
          saveWalletState({
            lastConnectorId: providerDetail?.info.uuid,
            lastAccounts: accountsArray as string[],
            lastChainId: chainIdNum,
            connected: (accountsArray as string[]).length > 0,
          });
        } catch {
          _setCurrentProvider(next);
          _setChainId(undefined);
          _setAccounts(undefined);
          _setSigner(undefined);
        }
      };

      updateChainId();
    }
  }, [providers]);

  useEffect(() => {
    return () => {
      const current = walletProviderRef.current;

      if (current) {
        const chainChangedListener = chainChangedListenerRef.current;
        const accountsChangedListener = accountsChangedListenerRef.current;
        const connectListener = connectListenerRef.current;
        const disconnectListener = disconnectListenerRef.current;

        if (connectListener) {
          current.off?.("connect", connectListener);
          current.removeListener?.("connect", connectListener);
        }
        if (disconnectListener) {
          current.off?.("disconnect", disconnectListener);
          current.removeListener?.("disconnect", disconnectListener);
        }
        if (chainChangedListener) {
          current.off?.("chainChanged", chainChangedListener);
          current.removeListener?.("chainChanged", chainChangedListener);
        }
        if (accountsChangedListener) {
          current.off?.("accountsChanged", accountsChangedListener);
          current.removeListener?.("accountsChanged", accountsChangedListener);
        }
      }

      chainChangedListenerRef.current = undefined;
      walletProviderRef.current = undefined;
    };
  }, []);

  return {
    provider: _currentProvider,
    chainId,
    accounts,
    isConnected,
    error: eip6963Error,
    connect,
    signer,
  };
}

interface WalletProviderProps {
  children: ReactNode;
}

const WalletContext = createContext<UseWalletState | undefined>(undefined);

export const WalletProvider: React.FC<WalletProviderProps> = ({
  children,
}) => {
  const { provider, chainId, accounts, isConnected, error, connect, signer } =
    useWalletInternal();
  return (
    <WalletContext.Provider
      value={{
        provider,
        chainId,
        accounts,
        isConnected,
        error,
        connect,
        signer,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

export function useWallet() {
  const context = useContext(WalletContext);
  if (context === undefined) {
    throw new Error("useWallet must be used within a WalletProvider");
  }
  return context;
}


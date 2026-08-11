import { useState, useCallback } from "react";
import { BrowserProvider, formatEther } from "ethers";
import { BASE_SEPOLIA } from "./chain";

export function useWallet() {
  const [address, setAddress] = useState(null);
  const [balance, setBalance] = useState(null);
  const [network, setNetwork] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);

  const connect = useCallback(async () => {
    setError(null);
    if (!window.ethereum) {
      setError("No wallet found. Install MetaMask or another browser wallet.");
      return;
    }
    setConnecting(true);
    try {
      const provider = new BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      const net = await provider.getNetwork();

      if (net.chainId !== 84532n) {
        try {
          await window.ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: BASE_SEPOLIA.chainIdHex }],
          });
        } catch (switchErr) {
          if (switchErr.code === 4902) {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [BASE_SEPOLIA],
            });
          }
        }
      }

      const finalProvider = new BrowserProvider(window.ethereum);
      const bal = await finalProvider.getBalance(accounts[0]);
      const finalNet = await finalProvider.getNetwork();

      setAddress(accounts[0]);
      setBalance(formatEther(bal));
      setNetwork(finalNet.name === "unknown" ? "Base Sepolia" : finalNet.name);
    } catch (e) {
      setError(e.message?.slice(0, 80) || "Connection failed.");
    } finally {
      setConnecting(false);
    }
  }, []);

  return { address, balance, network, connecting, error, connect };
}

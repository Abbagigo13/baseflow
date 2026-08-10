import { useState, useCallback } from "react";
import { BrowserProvider, formatEther, Contract, Interface, parseUnits, concat } from "ethers";
import { Attribution } from "ox/erc8021";

// Set this once you've registered on base.dev → Settings → Builder Code.
// Leave null to send transactions without attribution.
const BUILDER_CODE = null; // e.g. "bc_a1b2c3d4"

// Base Sepolia native USDC (Circle-issued, verify at developers.circle.com)
const USDC_ADDRESS = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
const USDC_DECIMALS = 6;
const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function transfer(address to, uint256 amount) external returns (bool)",
  "function balanceOf(address account) external view returns (uint256)",
];

// Set this once you deploy contracts/BaseFlowMarketplace.sol to Base Sepolia.
// Until then, payments go directly to the provider wallet (no escrow/tracking).
const MARKETPLACE_ADDRESS = null; // e.g. "0xYourDeployedContractAddress"
const MARKETPLACE_ABI = [
  "function payForService(uint256 serviceId) external returns (uint256)",
];

const BASE_SEPOLIA = {
  chainIdHex: "0x14a34",
  chainName: "Base Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://sepolia.base.org"],
  blockExplorerUrls: ["https://sepolia.basescan.org"],
};

const SERVICES = [
  { id: "01", name: "CSV Analyzer", provider: "Provider A", price: 0.10, wallet: "0x9fA1...2cB3", eta: "4.2s" },
  { id: "02", name: "CSV Intelligence", provider: "Provider B", price: 0.05, wallet: "0x71De...8aF0", eta: "2.8s", recommended: true },
  { id: "03", name: "Data Analyst API", provider: "Provider C", price: 0.08, wallet: "0x44Bc...19eD", eta: "3.5s" },
];

function useWallet() {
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

function ServiceRow({ service, selected, onSelect }) {
  return (
    <button
      onClick={() => onSelect(service)}
      className={`service-row ${selected?.id === service.id ? "selected" : ""}`}
    >
      <span className="service-id mono">{service.id}</span>
      <span className="service-name-col">
        <span className="service-name">{service.name}</span>
        <span className="service-provider mono">{service.provider}</span>
      </span>
      <span className="service-wallet mono col-hide-sm">{service.wallet}</span>
      <span className="service-eta mono col-hide-sm">{service.eta}</span>
      <span className="price-col">
        {service.recommended && <span className="badge-best">Best</span>}
        <span className="service-price mono">${service.price.toFixed(2)}</span>
      </span>
    </button>
  );
}

export default function App() {
  const { address, balance, network, connecting, error, connect } = useWallet();
  const [query, setQuery] = useState("Analyze this CSV and summarize the most important trends.");
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState(null);
  const [txHash, setTxHash] = useState(null);
  const [txError, setTxError] = useState(null);

  const recommended = SERVICES.find((s) => s.recommended);

  const runAgent = () => {
    setSelected(recommended);
    setStatus(null);
  };

  const approve = async () => {
    if (!address || !selected) return;
    setStatus("approving");
    setTxError(null);
    try {
      const provider = new BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const amount = parseUnits(selected.price.toString(), USDC_DECIMALS);

      // Build the ERC-8021 attribution suffix once, reused on every call below.
      const dataSuffix = BUILDER_CODE
        ? Attribution.toDataSuffix({ codes: [BUILDER_CODE] })
        : null;

      // Sends a contract call with the builder-code suffix appended to calldata,
      // per docs.base.org — this is the "manually append + sign" path for EOAs,
      // equivalent to what wallet_sendCalls' dataSuffix capability does for
      // smart wallets.
      const sendWithAttribution = async (to, abi, method, args) => {
        const iface = new Interface(abi);
        const callData = iface.encodeFunctionData(method, args);
        const data = dataSuffix ? concat([callData, dataSuffix]) : callData;
        return signer.sendTransaction({ to, data });
      };

      let tx;
      if (MARKETPLACE_ADDRESS) {
        // Escrow flow: approve marketplace, then call payForService
        const approveTx = await sendWithAttribution(USDC_ADDRESS, ERC20_ABI, "approve", [
          MARKETPLACE_ADDRESS,
          amount,
        ]);
        await approveTx.wait();

        tx = await sendWithAttribution(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, "payForService", [
          selected.serviceId ?? 1,
        ]);
      } else {
        // Demo flow: direct USDC transfer to the provider's demo wallet.
        // Note: `selected.wallet` is a truncated placeholder address for display —
        // replace with a real funded testnet address before trying this live.
        tx = await sendWithAttribution(USDC_ADDRESS, ERC20_ABI, "transfer", [
          selected.wallet,
          amount,
        ]);
      }

      setTxHash(tx.hash);
      await tx.wait();
      setStatus("settled");
    } catch (e) {
      setTxError(e.shortMessage || e.message?.slice(0, 100) || "Transaction failed");
      setStatus(null);
    }
  };

  return (
    <div className="page">
      <header className="header scan-line">
        <div className="header-inner">
          <div className="header-left">
            <div className="live-dot" />
            <span className="header-label mono">BaseFlow · testnet2</span>
          </div>
          {address ? (
            <div className="wallet-info">
              <div className="wallet-network mono">{network || "Base Sepolia"}</div>
              <div className="wallet-address mono">
                {address.slice(0, 6)}...{address.slice(-4)} · {Number(balance).toFixed(4)} ETH
              </div>
            </div>
          ) : (
            <button onClick={connect} disabled={connecting} className="btn-connect mono">
              {connecting ? "Connecting…" : "Connect wallet"}
            </button>
          )}
        </div>
      </header>

      {error && (
        <div className="error-banner">
          <div className="error-box mono">{error}</div>
        </div>
      )}

      <main className="main">
        <h1 className="hero-title">
          AI agents that discover,<br />compare, and pay for services.
        </h1>
        <p className="hero-sub">
          Describe what you need. An agent finds providers, compares price against latency,
          and settles payment in USDC on Base — no manual checkout.
        </p>

        <div className="field-block">
          <label className="field-label mono">Request</label>
          <div className="field-row">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="text-input"
            />
            <button onClick={runAgent} className="btn-find mono">
              Find services →
            </button>
          </div>
        </div>

        <div className="orderbook-section">
          <div className="orderbook-heading">
            <span className="orderbook-label mono">Matching providers</span>
            <span className="orderbook-count mono">3 live</span>
          </div>
          <div className="orderbook">
            <div className="orderbook-header mono">
              <span>#</span>
              <span>Service</span>
              <span className="col-hide-sm">Wallet</span>
              <span className="col-hide-sm">Latency</span>
              <span style={{ textAlign: "right" }}>Price</span>
            </div>
            {SERVICES.map((s) => (
              <ServiceRow key={s.id} service={s} selected={selected} onSelect={setSelected} />
            ))}
          </div>
        </div>

        {selected && (
          <div className="reco-card">
            <div className="reco-top">
              <div>
                <div className="reco-label mono">Agent recommendation</div>
                <div className="reco-name">{selected.name}</div>
                <div className="reco-detail mono">
                  {selected.provider} · lowest price, {selected.eta} response
                </div>
              </div>
              <div className="reco-price">
                <div className="reco-price-value mono">${selected.price.toFixed(2)}</div>
                <div className="reco-price-unit mono">USDC</div>
              </div>
            </div>

            <div className="reco-action">
              {txError && <div className="error-box mono" style={{ marginBottom: "0.5rem" }}>{txError}</div>}
              {status === "settled" ? (
                <div className="settled-box">
                  <span className="settled-row">
                    <span className="settled-dot" />
                    Payment settled on Base Sepolia · service executing
                  </span>
                  {txHash && (
                    <a
                      href={`https://sepolia.basescan.org/tx/${txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="tx-link"
                    >
                      View transaction ↗
                    </a>
                  )}
                </div>
              ) : (
                <button
                  onClick={approve}
                  disabled={!address || status === "approving"}
                  className="btn-approve mono"
                >
                  {status === "approving"
                    ? "Confirming on-chain…"
                    : address
                    ? "Approve payment"
                    : "Connect wallet to approve"}
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner mono">
          <span>Built for Base</span>
          <span>x402-ready · MVP demo</span>
        </div>
      </footer>
    </div>
  );
}

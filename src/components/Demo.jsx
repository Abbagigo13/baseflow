import { useState } from "react";
import { BrowserProvider, Interface, parseUnits, concat } from "ethers";
import { Attribution } from "ox/erc8021";
import {
  USDC_ADDRESS,
  USDC_DECIMALS,
  ERC20_ABI,
  MARKETPLACE_ADDRESS,
  MARKETPLACE_ABI,
  BUILDER_CODE,
  SERVICES,
} from "../lib/chain";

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

export default function Demo({ address }) {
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

      const dataSuffix = BUILDER_CODE
        ? Attribution.toDataSuffix({ codes: [BUILDER_CODE] })
        : null;

      const sendWithAttribution = async (to, abi, method, args) => {
        const iface = new Interface(abi);
        const callData = iface.encodeFunctionData(method, args);
        const data = dataSuffix ? concat([callData, dataSuffix]) : callData;
        return signer.sendTransaction({ to, data });
      };

      let tx;
      if (MARKETPLACE_ADDRESS) {
        const approveTx = await sendWithAttribution(USDC_ADDRESS, ERC20_ABI, "approve", [
          MARKETPLACE_ADDRESS,
          amount,
        ]);
        await approveTx.wait();

        tx = await sendWithAttribution(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, "payForService", [
          selected.serviceId ?? 1,
        ]);
      } else {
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
    <section id="demo" className="demo-section">
      <div className="demo-inner">
        <div className="section-heading">
          <span className="section-eyebrow mono">Live demo</span>
          <h2 className="section-title">Try it on Base Sepolia.</h2>
          <p className="section-sub">
            Connect a wallet, run the agent, and settle a real on-chain USDC payment.
          </p>
        </div>

        <div className="field-block">
          <label className="field-label mono">Request</label>
          <div className="field-row">
            <input value={query} onChange={(e) => setQuery(e.target.value)} className="text-input" />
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
              {txError && (
                <div className="error-box mono" style={{ marginBottom: "0.5rem" }}>
                  {txError}
                </div>
              )}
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
      </div>
    </section>
  );
}

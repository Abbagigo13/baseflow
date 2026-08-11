export default function Nav({ address, balance, network, connecting, error, connect }) {
  return (
    <>
      <nav className="nav">
        <div className="nav-inner">
          <a href="#top" className="nav-brand">
            <span className="nav-logo">◆</span>
            <span className="nav-name">BaseFlow</span>
          </a>
          <div className="nav-links">
            <a href="#how-it-works">How it works</a>
            <a href="#demo">Live demo</a>
            <a
              href="https://github.com/Abbagigo13/Baseflow"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </div>
          {address ? (
            <div className="wallet-info">
              <div className="wallet-network mono">{network || "Base Mainnet"}</div>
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
      </nav>
      {error && (
        <div className="error-banner">
          <div className="error-box mono">{error}</div>
        </div>
      )}
    </>
  );
}

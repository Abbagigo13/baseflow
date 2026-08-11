import { Bot, ArrowRight, Sparkles } from "lucide-react";

export default function Hero() {
  return (
    <section id="top" className="hero">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-grid" aria-hidden="true" />

      <div className="hero-inner">
        <div className="hero-eyebrow mono">
          <Sparkles size={13} strokeWidth={2} />
          <span>Base Builder Grant · Base Sepolia</span>
        </div>

        <h1 className="hero-title">
          AI agents that discover,
          <br />
          compare, and pay for services.
        </h1>

        <p className="hero-sub">
          BaseFlow is a marketplace where an agent takes a plain-language request,
          finds matching providers, ranks them by price and latency, and settles
          payment in USDC on Base — with no manual checkout in between.
        </p>

        <div className="hero-actions">
          <a href="#demo" className="btn-primary mono">
            Try the live demo <ArrowRight size={15} />
          </a>
          <a href="#how-it-works" className="btn-secondary mono">
            How it works
          </a>
        </div>

        <div className="hero-stats">
          <div className="hero-stat">
            <span className="hero-stat-value mono">USDC</span>
            <span className="hero-stat-label">Native settlement</span>
          </div>
          <div className="hero-stat-divider" />
          <div className="hero-stat">
            <span className="hero-stat-value mono">x402</span>
            <span className="hero-stat-label">Ready architecture</span>
          </div>
          <div className="hero-stat-divider" />
          <div className="hero-stat">
            <Bot size={16} strokeWidth={1.75} className="hero-stat-icon" />
            <span className="hero-stat-label">Agent-native by design</span>
          </div>
        </div>
      </div>
    </section>
  );
}

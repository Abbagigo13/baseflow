import { MessageSquare, ListChecks, Wallet } from "lucide-react";

const STEPS = [
  {
    icon: MessageSquare,
    title: "Describe the request",
    body: "Tell the agent what you need in plain language — no need to know which provider offers it or what it costs.",
  },
  {
    icon: ListChecks,
    title: "Agent compares providers",
    body: "BaseFlow scans registered services, ranks them by price and latency, and surfaces the best match.",
  },
  {
    icon: Wallet,
    title: "Payment settles on Base",
    body: "You approve once. USDC moves on-chain, tagged with a Builder Code, and the service executes immediately.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="how">
      <div className="how-inner">
        <div className="section-heading">
          <span className="section-eyebrow mono">How it works</span>
          <h2 className="section-title">From request to settlement, in three steps.</h2>
        </div>

        <div className="how-grid">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <div className="how-card" key={title}>
              <div className="how-card-top">
                <span className="how-index mono">0{i + 1}</span>
                <Icon size={20} strokeWidth={1.75} className="how-icon" />
              </div>
              <h3 className="how-card-title">{title}</h3>
              <p className="how-card-body">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

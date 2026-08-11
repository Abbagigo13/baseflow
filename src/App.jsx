import { useWallet } from "./lib/useWallet";
import Nav from "./components/Nav";
import Hero from "./components/Hero";
import HowItWorks from "./components/HowItWorks";
import Demo from "./components/Demo";
import Footer from "./components/Footer";

export default function App() {
  const wallet = useWallet();

  return (
    <div className="page">
      <Nav {...wallet} />
      <Hero />
      <HowItWorks />
      <Demo address={wallet.address} />
      <Footer />
    </div>
  );
}

// Base Sepolia native USDC (Circle-issued, verify at developers.circle.com)
export const USDC_ADDRESS = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
export const USDC_DECIMALS = 6;
export const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function transfer(address to, uint256 amount) external returns (bool)",
  "function balanceOf(address account) external view returns (uint256)",
];

// Set this once you deploy contracts/BaseFlowMarketplace.sol to Base Sepolia.
// Until then, payments go directly to the provider wallet (no escrow/tracking).
export const MARKETPLACE_ADDRESS = null; // e.g. "0xYourDeployedContractAddress"
export const MARKETPLACE_ABI = [
  "function payForService(uint256 serviceId) external returns (uint256)",
];

// Set this once you've registered on base.dev → Settings → Builder Code.
// Leave null to send transactions without attribution.
export const BUILDER_CODE = "bc_zqhtknkb";

export const BASE_SEPOLIA = {
  chainIdHex: "0x14a34",
  chainName: "Base Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://sepolia.base.org"],
  blockExplorerUrls: ["https://sepolia.basescan.org"],
};

export const SERVICES = [
  { id: "01", name: "CSV Analyzer", provider: "Provider A", price: 0.10, wallet: "0x9fA1...2cB3", eta: "4.2s" },
  {
    id: "02",
    name: "CSV Intelligence",
    provider: "Provider B",
    price: 0.05,
    // TEST MODE: recipient set to Abbagigo's own wallet so approving payment
    // just sends USDC to yourself for a safe end-to-end test.
    // Revert to a real provider wallet before using this for anything else.
    wallet: "0x6170873349c100A2C23f9C51383a6aA7b16Aa17C",
    eta: "2.8s",
    recommended: true,
  },
  { id: "03", name: "Data Analyst API", provider: "Provider C", price: 0.08, wallet: "0x44Bc...19eD", eta: "3.5s" },
];

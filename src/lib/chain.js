// Base Mainnet native USDC (Circle-issued)
export const USDC_ADDRESS =
  "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

export const USDC_DECIMALS = 6;

export const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function transfer(address to, uint256 amount) external returns (bool)",
  "function balanceOf(address account) external view returns (uint256)",
  "function allowance(address owner, address spender) external view returns (uint256)",
];

// BaseFlowMarketplaceV2 deployed on Base Mainnet
export const MARKETPLACE_ADDRESS =
  "0x876aD8752B6d90A0F2d45639e9E6cd3Fd0EBD7eF";

export const MARKETPLACE_ABI = [
  "function payForService(uint256 serviceId, uint256 maxPrice) external returns (uint256)",

  "function confirmDelivery(uint256 requestId) external",

  "function claimAfterTimeout(uint256 requestId) external",

  "function raiseDispute(uint256 requestId) external",

  "function resolveDispute(uint256 requestId, bool refundCustomer) external",

  "function withdrawEarnings() external",

  "function earnings(address provider) external view returns (uint256)",

  "function nextServiceId() external view returns (uint256)",

  "function getServiceCount() external view returns (uint256)",

  "function getServices(uint256 startId, uint256 endId) external view returns ((address provider,string name,uint256 price,bool active)[])",

  "function getService(uint256 serviceId) external view returns (address provider,string name,uint256 price,bool active)",

  "function getRequest(uint256 requestId) external view returns (uint256 serviceId,address customer,address provider,uint256 amount,uint64 createdAt,uint8 status)",

  "event PaymentEscrowed(uint256 indexed requestId,uint256 indexed serviceId,address indexed customer,address provider,uint256 amount)",

  "event DeliveryConfirmed(uint256 indexed requestId,address indexed provider,uint256 amount)",

  "event AutoReleased(uint256 indexed requestId,address indexed provider,uint256 amount)",

  "event DisputeRaised(uint256 indexed requestId,address indexed customer)",

  "event DisputeResolved(uint256 indexed requestId,bool refundedCustomer,uint256 amount)",

  "event EarningsWithdrawn(address indexed provider,uint256 amount)",

  "event ServiceRegistered(uint256 indexed serviceId,address indexed provider,string name,uint256 price)",

  "event ServiceUpdated(uint256 indexed serviceId,string name,uint256 price)",

  "event ServiceDeactivated(uint256 indexed serviceId)",
];
// Base Builder Code / ERC-8021 attribution
export const BUILDER_CODE = "bc_zqhtknkb";

// Base Mainnet
export const BASE_NETWORK = {
  chainIdHex: "0x2105",
  chainName: "Base",
  nativeCurrency: {
    name: "Ether",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: ["https://mainnet.base.org"],
  blockExplorerUrls: ["https://basescan.org"],
};

// Base Sepolia — kept for development/testing
export const BASE_SEPOLIA = {
  chainIdHex: "0x14a34",
  chainName: "Base Sepolia",
  nativeCurrency: {
    name: "Sepolia Ether",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: ["https://sepolia.base.org"],
  blockExplorerUrls: ["https://sepolia.basescan.org"],
};

// Frontend service catalogue.
//
// IMPORTANT:
// These IDs must correspond to actual on-chain service IDs.
// Service #1 is the service you registered on V2:
// "CSV Intelligence Test" — 10000 USDC base units = 0.01 USDC.
export const SERVICES = [
  {
    id: "1",
    name: "CSV Intelligence Test",
    provider: "Provider B",
    price: 0.01,
    wallet: "0x6170873349c100A2C23f9C51383a6aA7b16Aa17C",
    eta: "2.8s",
    recommended: true,
  },
];
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
}

/// @title BaseFlowMarketplace
/// @notice Minimal marketplace escrow for AI-agent service payments on Base.
///         MVP scope: explicit, user-approved USDC payments recorded on-chain.
///         Agent spending controls / x402 auto-retry are a planned extension, not in this version.
contract BaseFlowMarketplace {
    IERC20 public immutable usdc;
    address public owner;

    struct Provider {
        address wallet;
        bool active;
    }

    struct Service {
        uint256 id;
        address provider;
        string name;
        uint256 price; // in USDC base units (6 decimals)
        bool active;
    }

    struct Request {
        uint256 id;
        uint256 serviceId;
        address customer;
        uint256 amountPaid;
        uint256 timestamp;
        bool settled;
    }

    uint256 public nextServiceId = 1;
    uint256 public nextRequestId = 1;

    mapping(address => Provider) public providers;
    mapping(uint256 => Service) public services;
    mapping(uint256 => Request) public requests;
    mapping(address => uint256) public earnings; // provider => accumulated USDC

    event ProviderRegistered(address indexed provider);
    event ServiceRegistered(uint256 indexed serviceId, address indexed provider, string name, uint256 price);
    event ServiceDeactivated(uint256 indexed serviceId);
    event PaymentRecorded(uint256 indexed requestId, uint256 indexed serviceId, address indexed customer, uint256 amount);
    event EarningsWithdrawn(address indexed provider, uint256 amount);

    modifier onlyProvider() {
        require(providers[msg.sender].active, "not an active provider");
        _;
    }

    constructor(address usdcAddress) {
        usdc = IERC20(usdcAddress);
        owner = msg.sender;
    }

    function registerProvider() external {
        providers[msg.sender] = Provider({wallet: msg.sender, active: true});
        emit ProviderRegistered(msg.sender);
    }

    function registerService(string calldata name, uint256 price) external onlyProvider returns (uint256) {
        uint256 id = nextServiceId++;
        services[id] = Service({id: id, provider: msg.sender, name: name, price: price, active: true});
        emit ServiceRegistered(id, msg.sender, name, price);
        return id;
    }

    function deactivateService(uint256 serviceId) external {
        Service storage s = services[serviceId];
        require(s.provider == msg.sender, "not service owner");
        s.active = false;
        emit ServiceDeactivated(serviceId);
    }

    /// @notice Customer pays for a service. Requires prior usdc.approve(marketplace, price).
    function payForService(uint256 serviceId) external returns (uint256) {
        Service storage s = services[serviceId];
        require(s.active, "service inactive");

        bool ok = usdc.transferFrom(msg.sender, address(this), s.price);
        require(ok, "USDC transfer failed");

        earnings[s.provider] += s.price;

        uint256 reqId = nextRequestId++;
        requests[reqId] = Request({
            id: reqId,
            serviceId: serviceId,
            customer: msg.sender,
            amountPaid: s.price,
            timestamp: block.timestamp,
            settled: true
        });

        emit PaymentRecorded(reqId, serviceId, msg.sender, s.price);
        return reqId;
    }

    function withdrawEarnings() external {
        uint256 amount = earnings[msg.sender];
        require(amount > 0, "nothing to withdraw");
        earnings[msg.sender] = 0;
        bool ok = usdc.transfer(msg.sender, amount);
        require(ok, "withdraw failed");
        emit EarningsWithdrawn(msg.sender, amount);
    }

    function getService(uint256 serviceId) external view returns (Service memory) {
        return services[serviceId];
    }

    function getRequest(uint256 requestId) external view returns (Request memory) {
        return requests[requestId];
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title BaseFlowMarketplaceV2
 * @notice Escrow marketplace for AI-agent service payments on Base.
 *
 * Flow:
 * 1. Customer pays for an active service.
 * 2. USDC is held in escrow by this contract.
 * 3. Customer confirms delivery and funds become provider earnings.
 * 4. Customer may raise a dispute during the dispute window.
 * 5. After the auto-release window, the provider can claim the funds.
 * 6. The owner can resolve an active dispute by refunding the customer
 *    or releasing the funds to the provider.
 *
 * The owner is a centralized arbiter for disputes.
 */
contract BaseFlowMarketplaceV2 is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // Customer has this long to confirm delivery or raise a dispute.
    uint256 public constant DISPUTE_WINDOW = 2 days;

    // Provider can claim an unresolved request after this period.
    uint256 public constant AUTO_RELEASE_WINDOW = 3 days;

    IERC20 public immutable usdc;

    enum RequestStatus {
        Pending,
        Completed,
        Disputed,
        Refunded
    }

    struct Provider {
        address wallet;
        bool active;
    }

    struct Service {
        address provider;
        string name;
        uint256 price;
        bool active;
    }

    struct Request {
        uint256 serviceId;
        address customer;
        address provider;
        uint256 amount;
        uint64 createdAt;
        RequestStatus status;
    }

    uint256 public nextServiceId = 1;
    uint256 public nextRequestId = 1;

    mapping(address => Provider) public providers;
    mapping(uint256 => Service) public services;
    mapping(uint256 => Request) public requests;
    mapping(address => uint256) public earnings;

    event ProviderRegistered(address indexed provider);
    event ProviderDeactivated(address indexed provider);

    event ServiceRegistered(
        uint256 indexed serviceId,
        address indexed provider,
        string name,
        uint256 price
    );

    event ServiceUpdated(
        uint256 indexed serviceId,
        string name,
        uint256 price
    );

    event ServiceDeactivated(uint256 indexed serviceId);

    event PaymentEscrowed(
        uint256 indexed requestId,
        uint256 indexed serviceId,
        address indexed customer,
        address provider,
        uint256 amount
    );

    event DeliveryConfirmed(
        uint256 indexed requestId,
        address indexed provider,
        uint256 amount
    );

    event AutoReleased(
        uint256 indexed requestId,
        address indexed provider,
        uint256 amount
    );

    event DisputeRaised(
        uint256 indexed requestId,
        address indexed customer
    );

    event DisputeResolved(
        uint256 indexed requestId,
        bool refundedCustomer,
        uint256 amount
    );

    event EarningsWithdrawn(
        address indexed provider,
        uint256 amount
    );

    event ForeignTokenRescued(
        address indexed token,
        address indexed recipient,
        uint256 amount
    );

    modifier onlyProvider() {
        require(
            providers[msg.sender].active,
            "not an active provider"
        );
        _;
    }

    constructor(address usdcAddress) Ownable(msg.sender) {
        require(
            usdcAddress != address(0),
            "invalid USDC address"
        );

        usdc = IERC20(usdcAddress);
    }

    // =============================================================
    // Provider management
    // =============================================================

    /**
     * @notice Registers the caller as an active provider.
     */
    function registerProvider()
        external
        whenNotPaused
    {
        providers[msg.sender] = Provider({
            wallet: msg.sender,
            active: true
        });

        emit ProviderRegistered(msg.sender);
    }

    /**
     * @notice Deactivates the caller as a provider.
     *
     * Existing services remain stored but cannot receive new payments
     * because payForService requires an active provider.
     */
    function deactivateProvider()
        external
    {
        Provider storage provider = providers[msg.sender];

        require(
            provider.active,
            "provider not active"
        );

        provider.active = false;

        emit ProviderDeactivated(msg.sender);
    }

    // =============================================================
    // Service management
    // =============================================================

    /**
     * @notice Registers a new service.
     * @param name Human-readable service name.
     * @param price Service price in USDC base units (6 decimals).
     * @return serviceId Newly created service ID.
     */
    function registerService(
        string calldata name,
        uint256 price
    )
        external
        onlyProvider
        whenNotPaused
        returns (uint256 serviceId)
    {
        require(
            bytes(name).length > 0,
            "empty service name"
        );

        require(
            price > 0,
            "price must be greater than zero"
        );

        serviceId = nextServiceId++;

        services[serviceId] = Service({
            provider: msg.sender,
            name: name,
            price: price,
            active: true
        });

        emit ServiceRegistered(
            serviceId,
            msg.sender,
            name,
            price
        );
    }

    /**
     * @notice Updates an active service.
     * @param serviceId Service ID.
     * @param name New service name.
     * @param price New price in USDC base units.
     */
    function updateService(
        uint256 serviceId,
        string calldata name,
        uint256 price
    )
        external
        onlyProvider
        whenNotPaused
    {
        Service storage service = services[serviceId];

        require(
            service.provider == msg.sender,
            "not service owner"
        );

        require(
            service.active,
            "service inactive"
        );

        require(
            bytes(name).length > 0,
            "empty service name"
        );

        require(
            price > 0,
            "price must be greater than zero"
        );

        service.name = name;
        service.price = price;

        emit ServiceUpdated(
            serviceId,
            name,
            price
        );
    }

    /**
     * @notice Deactivates a service.
     * @param serviceId Service ID to deactivate.
     */
    function deactivateService(
        uint256 serviceId
    )
        external
    {
        Service storage service = services[serviceId];

        require(
            service.provider == msg.sender,
            "not service owner"
        );

        require(
            service.active,
            "service already inactive"
        );

        service.active = false;

        emit ServiceDeactivated(serviceId);
    }

    // =============================================================
    // Payment / escrow
    // =============================================================

    /**
     * @notice Pays for a service and places the USDC into escrow.
     *
     * @param serviceId Service being purchased.
     * @param maxPrice Maximum price the customer is willing to pay.
     * @return requestId Newly created request ID.
     */
    function payForService(
        uint256 serviceId,
        uint256 maxPrice
    )
        external
        whenNotPaused
        nonReentrant
        returns (uint256 requestId)
    {
        Service storage service = services[serviceId];

        require(
            service.provider != address(0),
            "service does not exist"
        );

        require(
            service.active,
            "service inactive"
        );

        require(
            providers[service.provider].active,
            "provider inactive"
        );

        require(
            service.price <= maxPrice,
            "price exceeds maximum expected"
        );

        uint256 amount = service.price;

        usdc.safeTransferFrom(
            msg.sender,
            address(this),
            amount
        );

        requestId = nextRequestId++;

        requests[requestId] = Request({
            serviceId: serviceId,
            customer: msg.sender,
            provider: service.provider,
            amount: amount,
            createdAt: uint64(block.timestamp),
            status: RequestStatus.Pending
        });

        emit PaymentEscrowed(
            requestId,
            serviceId,
            msg.sender,
            service.provider,
            amount
        );
    }

    // =============================================================
    // Delivery / settlement
    // =============================================================

    /**
     * @notice Customer confirms that the service was delivered.
     * @param requestId Request being completed.
     */
    function confirmDelivery(
        uint256 requestId
    )
        external
    {
        Request storage request = requests[requestId];

        require(
            request.customer == msg.sender,
            "not your request"
        );

        require(
            request.status == RequestStatus.Pending,
            "request not pending"
        );

        require(
            block.timestamp <=
                uint256(request.createdAt) + DISPUTE_WINDOW,
            "confirmation window closed"
        );

        request.status = RequestStatus.Completed;

        earnings[request.provider] += request.amount;

        emit DeliveryConfirmed(
            requestId,
            request.provider,
            request.amount
        );
    }

    /**
     * @notice Provider claims an unresolved request after the timeout.
     * @param requestId Request being auto-released.
     */
    function claimAfterTimeout(
        uint256 requestId
    )
        external
    {
        Request storage request = requests[requestId];

        require(
            request.provider == msg.sender,
            "not your request"
        );

        require(
            request.status == RequestStatus.Pending,
            "request not pending"
        );

        require(
            block.timestamp >=
                uint256(request.createdAt) + AUTO_RELEASE_WINDOW,
            "too early"
        );

        request.status = RequestStatus.Completed;

        earnings[request.provider] += request.amount;

        emit AutoReleased(
            requestId,
            request.provider,
            request.amount
        );
    }

    // =============================================================
    // Disputes
    // =============================================================

    /**
     * @notice Customer raises a dispute against a pending request.
     * @param requestId Request being disputed.
     */
    function raiseDispute(
        uint256 requestId
    )
        external
    {
        Request storage request = requests[requestId];

        require(
            request.customer == msg.sender,
            "not your request"
        );

        require(
            request.status == RequestStatus.Pending,
            "request not pending"
        );

        require(
            block.timestamp <=
                uint256(request.createdAt) + DISPUTE_WINDOW,
            "dispute window closed"
        );

        request.status = RequestStatus.Disputed;

        emit DisputeRaised(
            requestId,
            msg.sender
        );
    }

    /**
     * @notice Resolves a disputed request or a timed-out pending request.
     *
     * @param requestId Request to resolve.
     * @param refundCustomer Whether the customer should receive a refund.
     */
    function resolveDispute(
        uint256 requestId,
        bool refundCustomer
    )
        external
        onlyOwner
        nonReentrant
    {
        Request storage request = requests[requestId];

        bool isDisputed =
            request.status == RequestStatus.Disputed;

        bool isTimedOut =
            request.status == RequestStatus.Pending &&
            block.timestamp >=
                uint256(request.createdAt) + AUTO_RELEASE_WINDOW;

        require(
            isDisputed || isTimedOut,
            "cannot resolve request status"
        );

        uint256 amount = request.amount;

        if (refundCustomer) {
            request.status = RequestStatus.Refunded;

            usdc.safeTransfer(
                request.customer,
                amount
            );
        } else {
            request.status = RequestStatus.Completed;

            earnings[request.provider] += amount;
        }

        emit DisputeResolved(
            requestId,
            refundCustomer,
            amount
        );
    }

    // =============================================================
    // Provider earnings
    // =============================================================

    /**
     * @notice Withdraws accumulated provider earnings.
     */
    function withdrawEarnings()
        external
        nonReentrant
    {
        uint256 amount = earnings[msg.sender];

        require(
            amount > 0,
            "nothing to withdraw"
        );

        earnings[msg.sender] = 0;

        usdc.safeTransfer(
            msg.sender,
            amount
        );

        emit EarningsWithdrawn(
            msg.sender,
            amount
        );
    }

    // =============================================================
    // Emergency controls
    // =============================================================

    /**
     * @notice Pauses new provider/service/payment operations.
     */
    function pause()
        external
        onlyOwner
    {
        _pause();
    }

    /**
     * @notice Unpauses the marketplace.
     */
    function unpause()
        external
        onlyOwner
    {
        _unpause();
    }

    // =============================================================
    // Views
    // =============================================================

    /**
     * @notice Returns the number of registered services.
     */
    function getServiceCount()
        external
        view
        returns (uint256)
    {
        return nextServiceId - 1;
    }

    /**
     * @notice Returns a range of services for frontend pagination.
     * @param startId First service ID.
     * @param endId Last service ID.
     */
    function getServices(
        uint256 startId,
        uint256 endId
    )
        external
        view
        returns (Service[] memory result)
    {
        require(
            startId > 0,
            "invalid start"
        );

        require(
            endId >= startId,
            "invalid range"
        );

        uint256 totalServices =
            nextServiceId - 1;

        if (startId > totalServices) {
            return new Service[](0);
        }

        if (endId > totalServices) {
            endId = totalServices;
        }

        uint256 length =
            endId - startId + 1;

        result = new Service[](length);

        for (uint256 i = 0; i < length; i++) {
            result[i] =
                services[startId + i];
        }
    }

    /**
     * @notice Returns a single service.
     * @param serviceId Service ID.
     */
    function getService(
        uint256 serviceId
    )
        external
        view
        returns (Service memory)
    {
        return services[serviceId];
    }

    /**
     * @notice Returns a single payment request.
     * @param requestId Request ID.
     */
    function getRequest(
        uint256 requestId
    )
        external
        view
        returns (Request memory)
    {
        return requests[requestId];
    }

    // =============================================================
    // Token rescue
    // =============================================================

    /**
     * @notice Rescues ERC20 tokens accidentally sent to the contract.
     *
     * USDC can never be rescued through this function because USDC
     * represents customer escrow and provider earnings.
     *
     * @param token ERC20 token address.
     * @param recipient Address receiving the rescued tokens.
     * @param amount Amount to rescue.
     */
    function rescueForeignToken(
        address token,
        address recipient,
        uint256 amount
    )
        external
        onlyOwner
        nonReentrant
    {
        require(
            token != address(usdc),
            "cannot rescue USDC"
        );

        require(
            token != address(0),
            "invalid token"
        );

        require(
            recipient != address(0),
            "invalid recipient"
        );

        IERC20(token).safeTransfer(
            recipient,
            amount
        );

        emit ForeignTokenRescued(
            token,
            recipient,
            amount
        );
    }
}
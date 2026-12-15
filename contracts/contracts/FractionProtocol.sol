// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title FractionProtocol Suite (Base Sepolia Testnet MVP)
 * @notice Implements TestnetUSDC, FRACT Loyalty Points, Venue Loyalty Passes,
 *         Secondary Pass Orderbook (list & buy below 1 USDC), Date-Locked Bookings
 *         (1 USDC or 1 FRACT per night), and Admin Pro-Rata Pool Distribution.
 */

contract TestnetUSDC {
    string public constant name = "Testnet USDC";
    string public constant symbol = "USDC";
    uint8 public constant decimals = 6;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    uint256 public totalSupply;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function faucet(address to, uint256 amount) external {
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "INSUFFICIENT_USDC");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            require(allowed >= amount, "USDC_ALLOWANCE_LOW");
            allowance[from][msg.sender] = allowed - amount;
        }
        require(balanceOf[from] >= amount, "INSUFFICIENT_USDC");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}

contract FractionPoints {
    string public constant name = "Fraction Loyalty Points";
    string public constant symbol = "FRACT";
    uint8 public constant decimals = 18;

    address public admin;
    mapping(address => bool) public minters;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    uint256 public totalSupply;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    modifier onlyAdmin() {
        require(msg.sender == admin, "NOT_ADMIN");
        _;
    }

    modifier onlyMinter() {
        require(minters[msg.sender] || msg.sender == admin, "NOT_MINTER");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    function setMinter(address minter, bool allowed) external onlyAdmin {
        minters[minter] = allowed;
    }

    function mint(address to, uint256 amount) external onlyMinter {
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function burnFrom(address from, uint256 amount) external onlyMinter {
        require(balanceOf[from] >= amount, "INSUFFICIENT_FRACT");
        balanceOf[from] -= amount;
        totalSupply -= amount;
        emit Transfer(from, address(0), amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "INSUFFICIENT_FRACT");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            require(allowed >= amount, "FRACT_ALLOWANCE_LOW");
            allowance[from][msg.sender] = allowed - amount;
        }
        require(balanceOf[from] >= amount, "INSUFFICIENT_FRACT");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}

contract FractionProtocol {
    address public admin;
    mapping(address => bool) public admins;
    TestnetUSDC public immutable usdc;
    FractionPoints public immutable fract;

    // 1 USDC (6 decimals) or 1 FRACT (18 decimals) per pass & per night
    uint256 public constant UNIT_USDC = 1 * 1e6;
    uint256 public constant UNIT_FRACT = 1 * 1e18;

    struct Venue {
        bool active;
        uint16 distributionBps; // e.g. 2000 = 20%
        uint256 maxSupply;
        uint256 totalPasses;
        uint256 pendingPoolFract;
    }

    struct PassListing {
        address seller;
        uint256 venueId;
        uint256 qtyRemaining;
        uint256 pricePerPassUsdc; // e.g. 500000 = 0.50 USDC
        bool active;
    }

    uint256 public nextListingId = 1;
    mapping(uint256 => Venue) public venues;
    mapping(uint256 => mapping(address => uint256)) public passBalance;
    mapping(uint256 => address[]) private venueHolders;
    mapping(uint256 => mapping(address => bool)) private isVenueHolder;

    // Date-locked bookings: venueId => yyyymmdd => booked?
    mapping(uint256 => mapping(uint256 => bool)) public dateBooked;
    mapping(uint256 => PassListing) public listings;

    event VenueConfigured(uint256 indexed venueId, bool active, uint256 maxSupply, uint16 distributionBps);
    event PassPurchased(address indexed buyer, uint256 indexed venueId, uint256 qty, string payAsset);
    event PassListed(uint256 indexed listingId, address indexed seller, uint256 indexed venueId, uint256 qty, uint256 priceUsdc);
    event PassListingFilled(uint256 indexed listingId, address indexed buyer, uint256 qty, uint256 totalUsdc);
    event PassListingCancelled(uint256 indexed listingId);
    event BookingConfirmed(address indexed guest, uint256 indexed venueId, uint256 startDate, uint256 nights, string payAsset, uint256 poolAdded);
    event PoolDistributed(uint256 indexed venueId, uint256 totalFractDistributed, uint256 holderCount);

    modifier onlyAdmin() {
        require(msg.sender == admin || admins[msg.sender], "NOT_ADMIN");
        _;
    }

    function setAdmin(address account, bool allowed) external onlyAdmin {
        admins[account] = allowed;
    }

    constructor(address _usdc, address _fract) {
        admin = msg.sender;
        usdc = TestnetUSDC(_usdc);
        fract = FractionPoints(_fract);
    }

    function _trackHolder(uint256 venueId, address holder) internal {
        if (!isVenueHolder[venueId][holder]) {
            isVenueHolder[venueId][holder] = true;
            venueHolders[venueId].push(holder);
        }
    }

    function setVenue(
        uint256 venueId,
        bool active,
        uint256 maxSupply,
        uint16 distributionBps
    ) external onlyAdmin {
        require(distributionBps <= 10000, "BPS_TOO_HIGH");
        Venue storage v = venues[venueId];
        v.active = active;
        v.maxSupply = maxSupply;
        v.distributionBps = distributionBps;
        emit VenueConfigured(venueId, active, maxSupply, distributionBps);
    }

    // 1. Primary Loyalty Pass Purchase (1 USDC or 1 FRACT each)
    function buyPassWithUSDC(uint256 venueId, uint256 qty) external {
        Venue storage v = venues[venueId];
        require(v.active && qty > 0, "INVALID_VENUE_OR_QTY");
        require(v.totalPasses + qty <= v.maxSupply, "SUPPLY_FULL");

        require(usdc.transferFrom(msg.sender, address(this), UNIT_USDC * qty), "USDC_FAILED");
        v.totalPasses += qty;
        passBalance[venueId][msg.sender] += qty;
        _trackHolder(venueId, msg.sender);

        emit PassPurchased(msg.sender, venueId, qty, "USDC");
    }

    function buyPassWithFRACT(uint256 venueId, uint256 qty) external {
        Venue storage v = venues[venueId];
        require(v.active && qty > 0, "INVALID_VENUE_OR_QTY");
        require(v.totalPasses + qty <= v.maxSupply, "SUPPLY_FULL");

        fract.burnFrom(msg.sender, UNIT_FRACT * qty);
        v.totalPasses += qty;
        passBalance[venueId][msg.sender] += qty;
        _trackHolder(venueId, msg.sender);

        emit PassPurchased(msg.sender, venueId, qty, "FRACT");
    }

    // 2. Secondary Loyalty Pass Marketplace (list at any USDC price, e.g. < 1 USDC)
    function listPassForSale(uint256 venueId, uint256 qty, uint256 pricePerPassUsdc) external returns (uint256) {
        require(qty > 0 && pricePerPassUsdc > 0, "INVALID_LISTING");
        require(passBalance[venueId][msg.sender] >= qty, "INSUFFICIENT_PASSES");

        passBalance[venueId][msg.sender] -= qty;
        uint256 listingId = nextListingId++;
        listings[listingId] = PassListing({
            seller: msg.sender,
            venueId: venueId,
            qtyRemaining: qty,
            pricePerPassUsdc: pricePerPassUsdc,
            active: true
        });

        emit PassListed(listingId, msg.sender, venueId, qty, pricePerPassUsdc);
        return listingId;
    }

    function buyListedPass(uint256 listingId, uint256 qty) external {
        PassListing storage l = listings[listingId];
        require(l.active && qty > 0 && qty <= l.qtyRemaining, "INVALID_FILL");

        uint256 totalUsdc = l.pricePerPassUsdc * qty;
        require(usdc.transferFrom(msg.sender, l.seller, totalUsdc), "USDC_FAILED");

        l.qtyRemaining -= qty;
        if (l.qtyRemaining == 0) {
            l.active = false;
        }
        passBalance[l.venueId][msg.sender] += qty;
        _trackHolder(l.venueId, msg.sender);

        emit PassListingFilled(listingId, msg.sender, qty, totalUsdc);
    }

    function cancelListing(uint256 listingId) external {
        PassListing storage l = listings[listingId];
        require(l.active && l.seller == msg.sender, "NOT_SELLER");
        l.active = false;
        passBalance[l.venueId][msg.sender] += l.qtyRemaining;
        l.qtyRemaining = 0;
        emit PassListingCancelled(listingId);
    }

    // 3. Date-Locked Marketplace Booking (1 USDC or 1 FRACT per night)
    function bookVenue(
        uint256 venueId,
        uint256 startDateYyyymmdd,
        uint256 nights,
        bool payWithFract
    ) external {
        Venue storage v = venues[venueId];
        require(v.active && nights > 0 && nights <= 30, "INVALID_BOOKING");

        for (uint256 i = 0; i < nights; i++) {
            uint256 d = startDateYyyymmdd + i;
            require(!dateBooked[venueId][d], "DATE_ALREADY_BOOKED");
            dateBooked[venueId][d] = true;
        }

        if (payWithFract) {
            fract.burnFrom(msg.sender, UNIT_FRACT * nights);
        } else {
            require(usdc.transferFrom(msg.sender, address(this), UNIT_USDC * nights), "USDC_FAILED");
        }

        uint256 poolShare = ((UNIT_FRACT * nights) * v.distributionBps) / 10000;
        v.pendingPoolFract += poolShare;

        emit BookingConfirmed(
            msg.sender,
            venueId,
            startDateYyyymmdd,
            nights,
            payWithFract ? "FRACT" : "USDC",
            poolShare
        );
    }

    // 4. Admin Pro-Rata Distribution to Pass Holders
    function distributePool(uint256 venueId) external onlyAdmin {
        Venue storage v = venues[venueId];
        uint256 pool = v.pendingPoolFract;
        require(pool > 0 && v.totalPasses > 0, "NOTHING_TO_DISTRIBUTE");

        v.pendingPoolFract = 0;
        address[] storage holders = venueHolders[venueId];
        uint256 distributed = 0;

        for (uint256 i = 0; i < holders.length; i++) {
            address h = holders[i];
            uint256 bal = passBalance[venueId][h];
            if (bal > 0) {
                uint256 share = (pool * bal) / v.totalPasses;
                if (share > 0) {
                    fract.mint(h, share);
                    distributed += share;
                }
            }
        }

        emit PoolDistributed(venueId, distributed, holders.length);
    }
}

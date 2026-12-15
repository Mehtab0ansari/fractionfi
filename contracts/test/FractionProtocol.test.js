const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("FractionProtocol On-Chain MVP", function () {
  it("supports pass purchase (1 USDC), secondary listing (<1 USDC), date-locked booking (1 USDC/night), and admin pro-rata distribution", async function () {
    const [admin, alice, bob, guest] = await ethers.getSigners();

    const USDC = await ethers.getContractFactory("TestnetUSDC");
    const usdc = await USDC.deploy();

    const FRACT = await ethers.getContractFactory("FractionPoints");
    const fract = await FRACT.deploy();

    const Protocol = await ethers.getContractFactory("FractionProtocol");
    const protocol = await Protocol.deploy(await usdc.getAddress(), await fract.getAddress());

    await fract.setMinter(await protocol.getAddress(), true);
    await protocol.setVenue(1, true, 100, 2000); // 100 supply, 20% pool

    const tenUsdc = 10n * 1_000_000n;
    await usdc.faucet(alice.address, tenUsdc);
    await usdc.faucet(bob.address, tenUsdc);
    await usdc.faucet(guest.address, tenUsdc);

    // 1. Alice buys 2 passes at 1 USDC each (no free FRACT minted!)
    await usdc.connect(alice).approve(await protocol.getAddress(), 2n * 1_000_000n);
    await protocol.connect(alice).buyPassWithUSDC(1, 2);
    expect(await protocol.passBalance(1, alice.address)).to.equal(2n);
    expect(await fract.balanceOf(alice.address)).to.equal(0n);

    // 2. Alice lists 1 pass for 0.50 USDC (below 1 USDC); Bob buys it
    await protocol.connect(alice).listPassForSale(1, 1, 500_000n);
    await usdc.connect(bob).approve(await protocol.getAddress(), 500_000n);
    await protocol.connect(bob).buyListedPass(1, 1);
    expect(await protocol.passBalance(1, bob.address)).to.equal(1n);
    expect(await protocol.passBalance(1, alice.address)).to.equal(1n);

    // 3. Guest books Dec 20-21 (2 nights at 1 USDC/night = 2 USDC)
    await usdc.connect(guest).approve(await protocol.getAddress(), 2n * 1_000_000n);
    await protocol.connect(guest).bookVenue(1, 20261220, 2, false);

    // Double-booking Dec 20 must revert
    await usdc.connect(alice).approve(await protocol.getAddress(), 1_000_000n);
    await expect(
      protocol.connect(alice).bookVenue(1, 20261220, 1, false)
    ).to.be.revertedWith("DATE_ALREADY_BOOKED");

    // 4. Non-admin cannot distribute pool
    await expect(protocol.connect(alice).distributePool(1)).to.be.revertedWith("NOT_ADMIN");

    // 5. Admin distributes 20% of 2 FRACT (= 0.4 FRACT) pro-rata (Alice 1 pass = 0.2, Bob 1 pass = 0.2)
    await protocol.connect(admin).distributePool(1);
    expect(await fract.balanceOf(alice.address)).to.equal(ethers.parseEther("0.2"));
    expect(await fract.balanceOf(bob.address)).to.equal(ethers.parseEther("0.2"));
  });
});

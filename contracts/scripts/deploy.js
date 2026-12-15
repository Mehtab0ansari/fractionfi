const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const USDC = await ethers.getContractFactory("TestnetUSDC");
  const usdc = await USDC.deploy();
  await usdc.waitForDeployment();

  const FRACT = await ethers.getContractFactory("FractionPoints");
  const fract = await FRACT.deploy();
  await fract.waitForDeployment();

  const Protocol = await ethers.getContractFactory("FractionProtocol");
  const protocol = await Protocol.deploy(await usdc.getAddress(), await fract.getAddress());
  await protocol.waitForDeployment();

  await (await fract.setMinter(await protocol.getAddress(), true)).wait();

  const seeds = [
    [1, true, 500, 2000],
    [2, true, 400, 2500],
    [3, true, 1000, 1500],
    [4, true, 600, 2000],
    [5, true, 350, 2000],
    [6, false, 450, 1500],
  ];

  for (const [id, active, supply, bps] of seeds) {
    await (await protocol.setVenue(id, active, supply, bps)).wait();
  }

  console.log("NEXT_PUBLIC_USDC_ADDRESS=" + (await usdc.getAddress()));
  console.log("NEXT_PUBLIC_FRACT_ADDRESS=" + (await fract.getAddress()));
  console.log("NEXT_PUBLIC_PROTOCOL_ADDRESS=" + (await protocol.getAddress()));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

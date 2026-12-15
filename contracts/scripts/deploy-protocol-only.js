const { ethers } = require("hardhat");

async function main() {
  const USDC_ADDR = "0xE9cAb145F0589f7d0bF626198B6Bae5de2BF0425";
  const FRACT_ADDR = "0x46900d70e9eA0F396276207A251677bb6C32AF0C";
  const SMART_ACCOUNT = "0x0a24770458F9b3B4Cc253A250cfA20489472F379";

  const Protocol = await ethers.getContractFactory("FractionProtocol");
  const protocol = await Protocol.deploy(USDC_ADDR, FRACT_ADDR);
  await protocol.waitForDeployment();
  const protoAddr = await protocol.getAddress();

  const fract = await ethers.getContractAt("FractionPoints", FRACT_ADDR);
  await (await fract.setMinter(protoAddr, true)).wait();
  await (await protocol.setAdmin(SMART_ACCOUNT, true)).wait();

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

  console.log("NEW_PROTOCOL_ADDRESS=" + protoAddr);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

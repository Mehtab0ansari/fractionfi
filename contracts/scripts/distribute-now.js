const { ethers } = require("hardhat");

async function main() {
  const p = await ethers.getContractAt(
    "FractionProtocol",
    "0xEE823C65b82CA92837E76bcBAe67622E1a814830"
  );
  for (let id = 1; id <= 6; id++) {
    const v = await p.venues(id);
    if (v.pendingPoolFract > 0n && v.totalPasses > 0n) {
      const tx = await p.distributePool(id);
      await tx.wait();
      console.log(`Distributed venue ${id} pool! tx: ${tx.hash}`);
    } else {
      console.log(`Venue ${id}: pending=${v.pendingPoolFract}, passes=${v.totalPasses}`);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

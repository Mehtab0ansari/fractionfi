const { ethers } = require("hardhat");

async function main() {
  const f = await ethers.getContractAt(
    "FractionPoints",
    "0x46900d70e9eA0F396276207A251677bb6C32AF0C"
  );
  const tx = await f.setMinter("0x0a24770458F9b3B4Cc253A250cfA20489472F379", true);
  await tx.wait();
  console.log("Minter granted to 0x0a24770458F9b3B4Cc253A250cfA20489472F379!");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
